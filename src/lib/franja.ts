import { useLayoutEffect } from "react";
import type { Barbero } from "./types";

/** El color de las franjas del poste: lo elige cada peluquero y es el único color de la app. En la base va en la columna `color`. */
export const FRANJAS: Record<string, { nombre: string; color: string }> = {
  rojo: { nombre: "Rojo", color: "#e5202b" },
  azul: { nombre: "Azul", color: "#1f6bff" },
  amarillo: { nombre: "Amarillo", color: "#f2b705" },
  verde: { nombre: "Verde", color: "#12b76a" },
  violeta: { nombre: "Violeta", color: "#8b46ff" },
  naranja: { nombre: "Naranja", color: "#ff6a13" },
};
export const FRANJA_DE_SIEMPRE = "rojo";
export const colorDe = (b: Pick<Barbero, "color"> | null | undefined) => (FRANJAS[b?.color ?? ""] ?? FRANJAS[FRANJA_DE_SIEMPRE]).color;

/** Pinta las franjas de toda la pantalla con el color del peluquero. */
export function useFranja(b?: Pick<Barbero, "color"> | null) {
  const color = colorDe(b);
  useLayoutEffect(() => document.documentElement.style.setProperty("--franja", color), [color]);
}
