import type { BusySlot, Schedule, ScheduleException } from "./types";
import { aMin, diaSemana } from "./tiempo";

export type Tramo = { de: number; a: number };

/** Junta los tramos que se tocan o se pisan, para que cada hueco quede entre sus dos bordes reales. */
export function unir(tramos: Tramo[]): Tramo[] {
  const r: Tramo[] = [];
  for (const t of [...tramos].sort((x, y) => x.de - y.de)) {
    const u = r[r.length - 1];
    if (u && t.de <= u.a) u.a = Math.max(u.a, t.a);
    else if (t.a > t.de) r.push({ ...t });
  }
  return r;
}

/** Los tramos en que se atiende un día: el horario especial de esa fecha, o los de la semana (pueden ser dos: mañana y tarde). */
export function tramosDelDia(fecha: string, horarios: Schedule[], excepciones: ScheduleException[]): Tramo[] {
  const e = excepciones.find((x) => x.date === fecha);
  if (e?.is_closed) return [];
  if (e?.start_time && e.end_time) return unir([{ de: aMin(e.start_time), a: aMin(e.end_time) }]);
  const dia = diaSemana(fecha);
  return unir(horarios.filter((h) => h.day_of_week === dia && h.active).map((h) => ({ de: aMin(h.start_time), a: aMin(h.end_time) })));
}

/** Lo que queda sin ocupar dentro de los tramos de atención. */
export function huecos(tramos: Tramo[], ocupados: Tramo[]): Tramo[] {
  const lleno = unir(ocupados);
  const r: Tramo[] = [];
  for (const t of tramos) {
    let desde = t.de;
    for (const o of lleno) {
      if (o.a <= desde) continue;
      if (o.de >= t.a) break;
      if (o.de > desde) r.push({ de: desde, a: o.de });
      desde = Math.max(desde, o.a);
    }
    if (desde < t.a) r.push({ de: desde, a: t.a });
  }
  return r;
}

/**
 * Horarios de inicio posibles. El paso es la duración del servicio, contando siempre desde el borde
 * de cada hueco: si un turno termina 13:00, el siguiente se ofrece 13:00 y no queda tiempo perdido.
 * `desde` son los minutos actuales cuando el día es hoy: lo que ya pasó no se ofrece.
 */
export function horariosLibres(tramos: Tramo[], ocupados: Tramo[], duracion: number, desde = -1): number[] {
  const r: number[] = [];
  if (duracion <= 0) return r;
  for (const h of huecos(tramos, ocupados)) for (let t = h.de; t + duracion <= h.a; t += duracion) if (t > desde) r.push(t);
  return r;
}

export const ocupadosDe = (fecha: string, ocupados: Pick<BusySlot, "date" | "start_time" | "end_time">[]): Tramo[] =>
  ocupados.filter((o) => o.date === fecha).map((o) => ({ de: aMin(o.start_time), a: aMin(o.end_time) }));
