import { esBloqueo, terminado, vigente } from "./agenda";
import { ahora, hora } from "./tiempo";
import { telefonoLindo } from "./telefono";
import type { Appointment, Service } from "./types";

/** Todos los turnos en una planilla que abre Excel: la copia que se guarda cada peluquero. */
export function planilla(turnos: Appointment[], servicios: Service[], nombre: string): File {
  const { hoy, min } = ahora();
  const celda = (v: string | number | null | undefined) => {
    const s = String(v ?? "").replace(/\s+/g, " ").trim();
    // Un nombre que empieza con = o + lo tomaría como una cuenta.
    const t = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return /[";]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const servicio = (id: string | null) => servicios.find((s) => s.id === id)?.name;
  const filas = turnos.map((t) => [
    t.date.split("-").reverse().join("/"), hora(t.start_time), hora(t.end_time), t.client_name, telefonoLindo(t.client_phone), servicio(t.service_id), t.price === null ? "" : Math.round(Number(t.price)),
    !vigente(t) ? "Cancelado" : esBloqueo(t) ? "Bloqueado" : terminado(t, hoy, min) ? "Hecho" : "Por venir",
  ]);
  const texto = [["Fecha", "Hora", "Hasta", "Cliente", "Celular", "Servicio", "Precio", "Estado"], ...filas].map((f) => f.map(celda).join(";")).join("\r\n");
  return new File(["\ufeff", texto], `turnos-${nombre}-${hoy}.csv`, { type: "text/csv" });
}
