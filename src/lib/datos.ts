import { QueryClient, useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { cargarConfig, type Config } from "./publico";
import { ahora, sumarDias } from "./tiempo";
import type { Appointment, Barbero, Cobro, Plan, RecurringAppointment, Schedule, ScheduleException, Service } from "./types";

export const consultas = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, retry: 1, networkMode: "always", refetchOnWindowFocus: true }, mutations: { networkMode: "always" } },
});

/** Un error que se le puede mostrar tal cual al peluquero. */
export class NoSePudo extends Error {
  codigo: string;
  constructor(mensaje: string, codigo = "") { super(mensaje); this.codigo = codigo; }
}
type Respuesta<T> = PromiseLike<{ data: T | null; error: { message: string; code?: string } | null }>;
/** Espera una respuesta de la base. Si falló, avisa en castellano en vez de seguir como si nada. */
export async function dato<T>(pedido: Respuesta<T>): Promise<T> {
  const { data, error } = await pedido;
  if (!error) return data as T;
  if (error.code === "23P01") throw new NoSePudo("Ese horario se pisa con otro turno.", error.code);
  if (error.code === "P0001") throw new NoSePudo(error.message, error.code);
  if (!error.code || /fetch|network|load failed/i.test(error.message)) throw new NoSePudo("No hay conexión. Cuando tengas señal, probá de nuevo.", "red");
  throw new NoSePudo("No se pudo. Probá de nuevo en un rato.", error.code);
}
export const mensajeDe = (e: unknown) => (e instanceof NoSePudo ? e.message : "No se pudo. Probá de nuevo en un rato.");
/** La base todavía no tiene la migración que trae esa tabla o función. */
const falta = (e: unknown) => e instanceof NoSePudo && /^(42P01|42703|PGRST20[0-9])$/.test(e.codigo);

/** La base corta cada respuesta en 1.000 filas: se piden todas las tandas. */
async function todas<T>(pedir: (de: number, a: number) => Respuesta<T[]>): Promise<T[]> {
  const r: T[] = [];
  for (let de = 0; ; de += 1000) {
    const tanda = await dato(pedir(de, de + 999));
    r.push(...tanda);
    if (tanda.length < 1000) return r;
  }
}

export type Perfil = { role: "owner" | "staff"; employee_id: string | null };
export const usePerfil = (uid: string | null) => useQuery({
  queryKey: ["perfil", uid], enabled: uid !== null, staleTime: Infinity,
  queryFn: () => dato<Perfil | null>(supabase.from("staff_profiles").select("role, employee_id").eq("user_id", uid!).maybeSingle()),
});

export type Base = { barbero: Barbero; servicios: Service[]; horarios: Schedule[]; excepciones: ScheduleException[]; fijos: RecurringAppointment[]; plan: Plan | null; cobros: Cobro[]; config: Config };
/** Lo del pago nunca frena la agenda: si no llega, o tarda, se abre igual. */
const sinFrenar = <T,>(pedido: Promise<T>, siNo: T) => Promise.race([pedido.catch(() => siNo), new Promise<T>((ok) => setTimeout(() => ok(siNo), 4000))]);
/** Todo lo de un peluquero menos los turnos. Se pide siempre por su id: nunca se mezcla con otro. */
export const useBase = (id: string | null) => useQuery({
  queryKey: ["base", id], enabled: id !== null, staleTime: 60_000,
  queryFn: async (): Promise<Base | null> => {
    const [barbero, servicios, horarios, excepciones, fijos, plan, cobros, config] = await Promise.all([
      dato<Barbero | null>(supabase.from("employees").select("*").eq("id", id!).maybeSingle()),
      dato<Service[]>(supabase.from("services").select("*").eq("employee_id", id!).order("created_at")),
      dato<Schedule[]>(supabase.from("schedules").select("*").eq("employee_id", id!).order("start_time")),
      dato<ScheduleException[]>(supabase.from("schedule_exceptions").select("*").eq("employee_id", id!).gte("date", sumarDias(ahora().hoy, -60)).order("date")),
      dato<RecurringAppointment[]>(supabase.from("recurring_appointments").select("*").eq("employee_id", id!).eq("active", true).order("start_time")),
      dato<Plan | null>(supabase.from("plans").select("*").eq("employee_id", id!).maybeSingle()).catch((e) => { if (falta(e)) return null; throw e; }),
      sinFrenar(dato<Cobro[]>(supabase.from("subscriptions").select("id, employee_id, status, amount, card_link, next_charge, last_charge, failing, created_at").eq("employee_id", id!).order("created_at", { ascending: false })), []),
      sinFrenar(cargarConfig(), { precio: null, whatsapp: null, instagram: null, cobra: false }),
    ]);
    return barbero && { barbero, servicios: servicios.map((s) => ({ ...s, price: Number(s.price) })), horarios, excepciones, fijos, plan, cobros, config };
  },
});

const traerTurnos = (id: string, desde: string, hasta: string) =>
  todas<Appointment>((de, a) => supabase.from("appointments").select("*").eq("employee_id", id).gte("date", desde).lte("date", hasta).order("date").order("start_time").order("id").range(de, a));

/** De ayer a cuatro meses: con esto se puede pasar de día en día sin esperar. Se actualiza solo cada minuto. */
const ADELANTE = 120;
export const useProximos = (id: string, hoy: string) => useQuery({
  queryKey: ["turnos", id, "proximos", hoy], refetchInterval: 60_000,
  queryFn: () => traerTurnos(id, sumarDias(hoy, -1), sumarDias(hoy, ADELANTE)),
});
/** Los turnos de un día cualquiera. */
export function useDia(id: string, fecha: string, hoy: string) {
  const lejos = fecha < sumarDias(hoy, -1) || fecha > sumarDias(hoy, ADELANTE);
  const proximos = useProximos(id, hoy);
  const suelto = useQuery({ queryKey: ["turnos", id, "dia", fecha], enabled: lejos, queryFn: () => traerTurnos(id, fecha, fecha) });
  const q = lejos ? suelto : proximos;
  return { turnos: q.data?.filter((t) => t.date === fecha), falla: q.isError, probar: q.refetch };
}

/** Todos los turnos, desde el primero: para los clientes y los números. */
export const useHistoria = (id: string) => useQuery({
  queryKey: ["turnos", id, "historia"], staleTime: 5 * 60_000,
  queryFn: () => todas<Appointment>((de, a) => supabase.from("appointments").select("*").eq("employee_id", id).order("date").order("start_time").order("id").range(de, a)),
});

/** Guarda un cambio y comprueba que de verdad haya tocado algo: la base no avisa cuando no encontró la fila. */
export async function cambio(pedido: Respuesta<unknown[]>, siNo = "No se guardó: puede que ya lo hayas cambiado desde otro aparato.") {
  if (!(await dato(pedido)).length) throw new NoSePudo(siNo);
}

/** Después de guardar: que todas las pantallas vuelvan a mirar. */
export const refrescarTurnos = (id: string) => consultas.invalidateQueries({ queryKey: ["turnos", id] });
export const refrescarBase = (id: string) => consultas.invalidateQueries({ queryKey: ["base", id] });

export { falta };
