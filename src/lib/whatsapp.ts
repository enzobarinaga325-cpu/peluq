import { DIAS, diaSemana } from "./tiempo";

/** El recordatorio que ya usaba el peluquero, con el mismo texto de siempre. */
export function mensajeRecordatorio(o: { cliente: string; barbero: string; servicio: string; fecha: string; hora: string }): string {
  const [a, m, d] = o.fecha.split("-").map(Number);
  return (
    `Hola ${o.cliente}! Te escribimos para recordarte tu turno de ${o.servicio} ` +
    `con ${o.barbero} el ${DIAS[diaSemana(o.fecha)]} ${d}/${m}/${a} a las ${o.hora.slice(0, 5)} hs. ` +
    `Cualquier cosa avisanos. ¡Te esperamos!`
  );
}
