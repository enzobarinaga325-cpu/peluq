import { createContext, useContext, useState } from "react";
import { avisar } from "@/components/Avisos";
import { mensajeDe, type Base } from "@/lib/datos";
import type { Appointment, RecurringAppointment, Service } from "@/lib/types";

/** Las ventanas que se abren arriba de cualquier pantalla. Van en el historial: "atrás" las cierra. */
export type Ventana =
  | { tipo: "turno"; turno: Appointment }
  | { tipo: "anotar"; fecha?: string; hora?: number; nombre?: string; telefono?: string; bloquear?: boolean }
  | { tipo: "cambiar"; turno: Appointment }
  | { tipo: "cerrar"; fecha: string; varios?: boolean }
  | { tipo: "horario"; fecha: string }
  | { tipo: "avisar"; fecha: string }
  | { tipo: "cliente"; clave: string }
  | { tipo: "fijo"; fijo?: RecurringAppointment }
  | { tipo: "servicio"; servicio?: Service };

export type EnPanel = {
  id: string; base: Base; hoy: string; min: number;
  /** Quien administra Zenka mirando el panel de un peluquero. */
  soporte: boolean;
  abrir: (v: Ventana) => void; cerrar: () => void;
};
export const Contexto = createContext<EnPanel | null>(null);
export const usePanel = () => useContext(Contexto)!;

/** Guardar algo: evita el doble toque y siempre avisa si falló. */
export function useAccion() {
  const [ocupado, setOcupado] = useState(false);
  async function hacer(f: () => Promise<void>, alFallar: (mensaje: string) => void = (m) => avisar(m, { mal: true })) {
    if (ocupado) return;
    setOcupado(true);
    try { await f(); } catch (e) { alFallar(mensajeDe(e)); }
    setOcupado(false);
  }
  return { ocupado, hacer };
}
