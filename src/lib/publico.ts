import type { Barbero, BusySlot, Schedule, ScheduleException, Service } from "./types";
import { ahora, sumarDias } from "./tiempo";

/**
 * Lo que usa la página del cliente. Habla con la base sin la biblioteca de Supabase: así carga mucho más
 * rápido con mala señal, y nunca depende de si en ese teléfono hay una cuenta abierta.
 */
const BASE = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/`;
const CLAVE = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

export const DIAS_ADELANTE = 60;

export class SinConexion extends Error {}
export class ErrorBase extends Error {
  codigo: string;
  constructor(mensaje: string, codigo: string) { super(mensaje); this.codigo = codigo; }
}

async function pedir<T>(ruta: string, cuerpo?: unknown, repetible = cuerpo === undefined): Promise<T> {
  // Lo que se puede repetir sin problema se intenta dos veces.
  for (let intento = repetible ? 1 : 0; ; intento--) {
    let r: Response;
    try {
      r = await fetch(BASE + ruta, {
        method: cuerpo === undefined ? "GET" : "POST",
        headers: { apikey: CLAVE, ...(cuerpo === undefined ? {} : { "content-type": "application/json", prefer: "return=minimal" }) },
        body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      if (intento > 0) continue;
      throw new SinConexion("Sin conexión");
    }
    const texto = await r.text().catch(() => "");
    if (r.ok) return (texto ? JSON.parse(texto) : null) as T;
    if (r.status >= 500 && intento > 0) continue;
    let e: { message?: string; code?: string } = {};
    try { e = JSON.parse(texto); } catch { /* no era JSON */ }
    throw new ErrorBase(e.message ?? `Error ${r.status}`, e.code ?? String(r.status));
  }
}

export type DatosPagina = {
  barbero: Barbero;
  servicios: Service[];
  horarios: Schedule[];
  excepciones: ScheduleException[];
  ocupados: BusySlot[];
};

export async function ocupadosDesdeHoy(id: string): Promise<BusySlot[]> {
  const { hoy } = ahora();
  const todo: BusySlot[] = [];
  for (let desde = 0; ; desde += 1000) {
    const parte = await pedir<BusySlot[]>(
      `busy_slots?select=date,start_time,end_time&employee_id=eq.${id}&date=gte.${hoy}&date=lte.${sumarDias(hoy, DIAS_ADELANTE)}&order=date,start_time&limit=1000&offset=${desde}`,
    );
    todo.push(...parte);
    if (parte.length < 1000) return todo;
  }
}

/** La página de un peluquero. Si cambió su link, devuelve el nuevo; si no existe, null. */
export async function cargarPagina(slug: string): Promise<DatosPagina | { mudado: string } | null> {
  const { hoy } = ahora();
  const s = encodeURIComponent(slug.toLowerCase());
  const [fila] = await pedir<(Barbero & { services: Service[]; schedules: Schedule[]; schedule_exceptions: ScheduleException[] })[]>(
    `employees?slug=eq.${s}&active=is.true&select=*,services(*),schedules(*),schedule_exceptions(*)&schedule_exceptions.date=gte.${hoy}`,
  );
  if (!fila) {
    const viejo = await pedir<{ employees: { slug: string } | null }[]>(`old_slugs?slug=eq.${s}&select=employees(slug)`).catch(() => []);
    return viejo[0]?.employees ? { mudado: viejo[0].employees.slug } : null;
  }
  const { services, schedules, schedule_exceptions, ...barbero } = fila;
  return {
    barbero,
    servicios: services.filter((x) => x.active).map((x) => ({ ...x, price: Number(x.price) })).sort((a, b) => a.created_at.localeCompare(b.created_at)),
    horarios: schedules,
    excepciones: schedule_exceptions,
    ocupados: await ocupadosDesdeHoy(barbero.id),
  };
}

/** `cobra`: hay una cuenta de Mercado Pago conectada y los peluqueros ya se pueden suscribir. */
export type Config = { precio: number | null; whatsapp: string | null; instagram: string | null; cobra: boolean };
/** El precio y el contacto de Zenka, que se cargan desde la administración. Sin cargar, no se inventa nada. */
export async function cargarConfig(): Promise<Config> {
  const filas = await pedir<{ key: string; value: string | number }[]>("app_config?select=key,value").catch(() => []);
  const de = (k: string) => String(filas.find((f) => f.key === k)?.value ?? "").trim() || null;
  return { precio: Number(de("precio_mensual")) || null, whatsapp: de("contacto_whatsapp"), instagram: de("contacto_instagram")?.replace(/^@/, "") ?? null, cobra: de("mercado_pago") === "si" };
}

/** Quien tiene la página más vieja: en la dirección original de la app, el inicio lleva directo a la suya. */
export async function primerPagina(): Promise<string | null> {
  const [b] = await pedir<{ slug: string }[]>("employees?active=is.true&select=slug&order=created_at&limit=1");
  return b?.slug ?? null;
}

export type NuevaReserva = {
  id: string; employee_id: string; service_id: string; client_name: string; client_phone: string;
  date: string; start_time: string; end_time: string; price: number;
};
/** Lleva su propio número (ver id.ts): si el primer intento llegó y se cortó la respuesta, el segundo no lo repite. */
export async function reservar(r: NuevaReserva): Promise<void> {
  try { await pedir<null>("appointments", r, true); } catch (e) {
    if (!(e instanceof ErrorBase) || e.codigo !== "23505") throw e;
  }
}

export type MiTurno = { id: string; date: string; start_time: string; service_name: string; employee_name: string; is_fixed: boolean };
/** Los turnos que vienen de un teléfono, solo los de este peluquero. */
export async function misTurnos(barbero: Barbero, telefono: string): Promise<MiTurno[]> {
  try {
    return await pedir<MiTurno[]>("rpc/my_appointments", { p_employee: barbero.id, p_phone: telefono });
  } catch (e) {
    if (!(e instanceof ErrorBase) || e.codigo !== "PGRST202") throw e;
    return (await pedir<MiTurno[]>("rpc/list_my_appointments", { p_phone: telefono })).filter((t) => t.employee_name === barbero.name);
  }
}
export const cancelarTurno = (id: string, telefono: string) => pedir<boolean>("rpc/cancel_my_appointment", { p_id: id, p_phone: telefono });
