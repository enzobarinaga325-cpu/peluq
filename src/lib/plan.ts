import { diasEntre, fechaCorta, sumarDias } from "./tiempo";
import type { Cobro, Plan } from "./types";

/** Días que la página sigue abierta después de que se termina lo gratis o lo pago. La base usa el mismo número (pausar_impagos). */
const MARGEN = 7;

/**
 * Cómo está un peluquero con su pago.
 *   gratis     no paga nunca
 *   prueba     está en el mes gratis y todavía no se suscribió
 *   suscripto  se cobra solo todos los meses (puede estar todavía en el mes gratis)
 *   falla      está suscripto, pero no se pudo cobrar
 *   pago       tiene días pagos y ninguna suscripción: canceló, o pagó de otra forma
 *   vencido    se le terminó, y corren los días de margen
 *   pausa      los clientes no pueden sacar turno
 */
export type Como = "gratis" | "prueba" | "suscripto" | "falla" | "pago" | "vencido" | "pausa";
export type Estado = {
  como: Como;
  /** El último día gratis o pago, y cuántos quedan. */
  hasta: string | null; quedan: number;
  /** Lo último que tuvo fue el mes gratis, no un mes pago. */
  eraGratis: boolean;
  /** El último día con la página abierta si no hace nada. */
  tope: string | null;
  cobro: Cobro | null;
};

export function estadoDe(plan: Plan, cobros: Cobro[], hoy: string): Estado {
  const cobro = cobros.find((c) => c.status === "authorized") ?? null;
  const gratis = plan.trial_ends_at?.slice(0, 10) ?? "", pago = plan.paid_until?.slice(0, 10) ?? "";
  const hasta = (gratis > pago ? gratis : pago) || null, quedan = hasta ? diasEntre(hoy, hasta) : 0, eraGratis = gratis >= pago;
  const como: Como = plan.status === "suspended" ? "pausa" : plan.free_forever ? "gratis" : cobro ? (cobro.failing ? "falla" : "suscripto") : !hasta ? "gratis" : quedan < 0 ? "vencido" : eraGratis ? "prueba" : "pago";
  return { como, hasta, quedan, eraGratis, tope: hasta && sumarDias(hasta, MARGEN), cobro };
}

/** Lo mismo, dicho en pocas palabras para el peluquero. */
export function comoEsta({ como, hasta, quedan, eraGratis }: Estado): string {
  if (como === "gratis") return "Tu plan está al día";
  if (como === "suscripto") return "Tu suscripción está al día";
  if (como === "falla") return "No se pudo cobrar tu mes";
  if (como === "pausa") return "Tu página está en pausa";
  if (como === "pago") return `Tenés pago hasta el ${fechaCorta(hasta!)}`;
  if (como === "vencido") return eraGratis ? "Se terminó tu mes gratis" : "Se terminó el mes que tenías pago";
  return quedan > 1 ? `Te quedan ${quedan} días gratis` : quedan === 1 ? "Mañana termina tu mes gratis" : "Hoy termina tu mes gratis";
}
