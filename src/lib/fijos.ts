import { cambio, consultas, dato, NoSePudo, refrescarBase, refrescarTurnos, type Base } from "./datos";
import { supabase } from "./supabase";
import { ahora, aHora, aMin, diaSemana, nombreDia, sumarDias } from "./tiempo";
import { nuevoId } from "./id";
import { DIAS_ADELANTE } from "./publico";
import { vigente } from "./agenda";
import type { Appointment, RecurringAppointment } from "./types";

/**
 * Deja anotados los turnos de los clientes fijos hasta donde un cliente puede reservar, para que nadie les
 * saque el lugar. Se puede repetir sin problema: no toca los que ya están (ni los cancelados de un día puntual),
 * no anota en días cerrados y si el horario ya lo tiene otro, lo saltea.
 */
export async function anotarFijos({ barbero, fijos, servicios, excepciones }: Base, hoy: string, min: number): Promise<{ anotados: number; ocupados: string[] }> {
  const r = { anotados: 0, ocupados: [] as string[] };
  if (!fijos.length) return r;
  const cerrados = new Set(excepciones.filter((e) => e.is_closed).map((e) => e.date));
  const hechos = new Set((await dato(supabase.from("appointments").select("recurring_id, date").eq("employee_id", barbero.id).gte("date", hoy).not("recurring_id", "is", null))).map((t) => `${t.recurring_id} ${t.date}`));
  const faltan: { date: string; [k: string]: unknown }[] = [];
  for (const f of fijos) {
    const s = servicios.find((x) => x.id === f.service_id);
    for (let i = 0; i <= DIAS_ADELANTE; i++) {
      const fecha = sumarDias(hoy, i);
      if (diaSemana(fecha) !== f.day_of_week || cerrados.has(fecha) || hechos.has(`${f.id} ${fecha}`) || (i === 0 && aMin(f.start_time) < min)) continue;
      faltan.push({ id: nuevoId(), employee_id: barbero.id, service_id: f.service_id, recurring_id: f.id, client_name: f.client_name, client_phone: f.client_phone, date: fecha, start_time: f.start_time, end_time: aHora(aMin(f.start_time) + (s?.duration_minutes ?? 30)), price: s?.price ?? 0 });
    }
  }
  // De a uno: si un horario está ocupado, los demás se anotan igual.
  for (const t of faltan) {
    try { await dato(supabase.from("appointments").insert(t)); r.anotados++; } catch (e) {
      if (!(e instanceof NoSePudo) || !/^23(P01|505)$/.test(e.codigo)) throw e;
      r.ocupados.push(t.date);
    }
  }
  return r;
}

/**
 * Cambia un turno fijo y acomoda los que ya estaban anotados. Nunca borra ninguno: si un día el horario nuevo está
 * ocupado, cerrado o ya pasó, ese turno queda como estaba y se devuelve su fecha para avisarlo.
 */
export async function cambiarFijo(base: Base, fijo: RecurringAppointment, regla: Pick<RecurringAppointment, "service_id" | "client_name" | "client_phone" | "day_of_week" | "start_time">, porVenir: Appointment[]): Promise<string[]> {
  await cambio(supabase.from("recurring_appointments").update(regla).eq("id", fijo.id).select("id"));
  const { hoy, min } = ahora(), s = base.servicios.find((x) => x.id === regla.service_id), inicio = aMin(regla.start_time);
  const lunesPrimero = (d: number) => (d + 6) % 7;
  const quedaron: string[] = [];
  for (const t of porVenir.filter((x) => x.recurring_id === fijo.id && vigente(x))) {
    // Al día nuevo de esa misma semana. Se calcula desde el turno, así repetirlo después de un corte no lo corre dos veces.
    const date = sumarDias(t.date, lunesPrimero(regla.day_of_week) - lunesPrimero(diaSemana(t.date)));
    if (date < hoy || (date === hoy && inicio < min) || base.excepciones.some((e) => e.is_closed && e.date === date && date !== t.date)) { quedaron.push(t.date); continue; }
    try {
      await cambio(supabase.from("appointments").update({ service_id: regla.service_id, client_name: regla.client_name, client_phone: regla.client_phone, date, start_time: aHora(inicio), end_time: aHora(inicio + (s?.duration_minutes ?? 30)), price: s?.price ?? t.price }).eq("id", t.id).neq("status", "cancelado").select("id"));
    } catch (e) {
      // Sin código: lo acaban de cancelar, así que no hay nada que correr.
      if (!(e instanceof NoSePudo) || (e.codigo && e.codigo !== "23P01")) throw e;
      if (e.codigo) quedaron.push(t.date);
    }
  }
  return quedaron;
}
/** "Menos el viernes 25 y mañana, que ya estaba ocupado." */
export const listaDeDias = (fechas: string[], hoy: string) => {
  const n = [...new Set(fechas)].slice(0, 4).map((f) => { const x = nombreDia(f, hoy); return x === "hoy" || x === "mañana" ? x : `el ${x}`; });
  return n.length > 1 ? `${n.slice(0, -1).join(", ")} y ${n.at(-1)}` : n[0] ?? "";
};

/** Después de cambiar horarios, días cerrados o clientes fijos: vuelve a leer todo y anota lo que haga falta. */
export async function ponerAlDia(id: string) {
  await refrescarBase(id);
  const base = consultas.getQueryData<Base>(["base", id]);
  const { hoy, min } = ahora();
  const r = base ? await anotarFijos(base, hoy, min) : { anotados: 0, ocupados: [] };
  await refrescarTurnos(id);
  return r;
}
