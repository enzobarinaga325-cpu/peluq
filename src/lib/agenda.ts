import type { Appointment, RecurringAppointment } from "./types";
import { aMin, diaSemana, sumarDias } from "./tiempo";
import { celular } from "./telefono";
import { plano } from "./formato";

export const vigente = (t: Appointment) => t.status !== "cancelado";

/** Un rato bloqueado ocupa la hora como un turno, pero no es un cliente. También cuentan los que se anotaban a mano. */
const PROPIOS = new Set(["yo", "comida", "almuerzo", "descanso", "bloqueado", "ocupado", "cerrado", "nadie", "no"]);
export const BLOQUEO = "Bloqueado";
export const esBloqueo = (t: Pick<Appointment, "client_name">) => { const n = plano(t.client_name); return n.startsWith("bloqueado") || PROPIOS.has(n); };
export const motivoDe = (t: Pick<Appointment, "client_name">) => t.client_name.replace(/^bloqueado:?\s*/i, "").trim();

export const terminado = (t: Appointment, hoy: string, min: number) => t.date < hoy || (t.date === hoy && aMin(t.end_time) <= min);

export type Cliente = {
  clave: string; nombre: string; telefono: string | null;
  /** Todos sus turnos, del más viejo al más nuevo. */
  turnos: Appointment[];
  visitas: number; ultima: string | null; proximo: Appointment | null; cancelados: number; fijo: RecurringAppointment | null;
};

/**
 * Arma la lista de clientes con los turnos de siempre. Se juntan por celular; los anotados solo con el nombre
 * se suman al que se llama igual, si hay uno solo.
 */
export function clientesDe(turnos: Appointment[], fijos: RecurringAppointment[], hoy: string, min: number, vecino: string | null): Cliente[] {
  const grupos = new Map<string, Appointment[]>(), porNombre = new Map<string, Set<string>>(), sueltos: Appointment[] = [];
  const sumar = (clave: string, t: Appointment) => { const g = grupos.get(clave); if (g) g.push(t); else grupos.set(clave, [t]); };
  for (const t of turnos) {
    if (esBloqueo(t) || !t.client_name.trim()) continue;
    const tel = celular(t.client_phone, vecino);
    if (!tel) { sueltos.push(t); continue; }
    sumar(tel, t);
    const n = plano(t.client_name);
    if (!porNombre.has(n)) porNombre.set(n, new Set());
    porNombre.get(n)!.add(tel);
  }
  for (const t of sueltos) {
    const n = plano(t.client_name), tels = porNombre.get(n);
    sumar(tels?.size === 1 ? [...tels][0] : `~${n}`, t);
  }
  const lista: Cliente[] = [];
  for (const [clave, g] of grupos) {
    g.sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time));
    const vivos = g.filter(vigente), hechos = vivos.filter((t) => terminado(t, hoy, min));
    const nombre = [...g].sort((a, b) => a.created_at.localeCompare(b.created_at)).at(-1)!.client_name.trim();
    const telefono = clave.startsWith("~") ? null : clave;
    lista.push({
      clave, nombre, telefono, turnos: g, visitas: hechos.length, ultima: hechos.at(-1)?.date ?? null,
      proximo: vivos.find((t) => !terminado(t, hoy, min)) ?? null, cancelados: g.length - vivos.length,
      fijo: fijos.find((f) => (telefono ? celular(f.client_phone, vecino) === telefono : plano(f.client_name) === plano(nombre))) ?? null,
    });
  }
  return lista;
}

export type Mes = { clave: string; dias: { fecha: string; turnos: number; plata: number }[]; turnos: number; plata: number; cancelados: number; quedan: number; plataQueda: number };
/** Lo que se hizo en un mes ("2026-12"). Los turnos que todavía no llegaron se cuentan aparte. */
export function mes(turnos: Appointment[], clave: string, hoy: string, min: number): Mes {
  const r: Mes = { clave, dias: [], turnos: 0, plata: 0, cancelados: 0, quedan: 0, plataQueda: 0 };
  for (let f = `${clave}-01`; f.startsWith(clave); f = sumarDias(f, 1)) r.dias.push({ fecha: f, turnos: 0, plata: 0 });
  for (const t of turnos) {
    if (!t.date.startsWith(clave) || esBloqueo(t)) continue;
    const precio = Number(t.price) || 0;
    if (!vigente(t)) r.cancelados++;
    else if (!terminado(t, hoy, min)) { r.quedan++; r.plataQueda += precio; }
    else { const d = r.dias[Number(t.date.slice(8)) - 1]; d.turnos++; d.plata += precio; r.turnos++; r.plata += precio; }
  }
  return r;
}
export const mesVecino = (clave: string, n: number) => { const [a, m] = clave.split("-").map(Number); const x = a * 12 + m - 1 + n; return `${Math.floor(x / 12)}-${String((x % 12) + 1).padStart(2, "0")}`; };

/** Cuántos turnos tuvo cada día de la semana y cada hora, en los últimos `dias`. */
export function costumbres(turnos: Appointment[], hoy: string, min: number, dias = 90) {
  const desde = sumarDias(hoy, -dias), porDia = Array<number>(7).fill(0), porHora = Array<number>(24).fill(0);
  const abiertos = Array.from({ length: 7 }, () => new Set<string>());
  for (const t of turnos) {
    if (t.date < desde || !vigente(t) || esBloqueo(t) || !terminado(t, hoy, min)) continue;
    const d = diaSemana(t.date);
    porDia[d]++; abiertos[d].add(t.date); porHora[Math.floor(aMin(t.start_time) / 60)]++;
  }
  return { promedio: porDia.map((n, d) => (abiertos[d].size ? n / abiertos[d].size : 0)), porHora };
}
