import { useLayoutEffect } from "react";
import type { Barbero } from "./types";

/** El color de cada peluquero. `color` es el de las franjas del poste; `tono`, el de pintura que visten los otros diseños. En la base va en la columna `color`. */
export const FRANJAS: Record<string, { nombre: string; color: string; tono: string }> = {
  rojo: { nombre: "Rojo", color: "#e5202b", tono: "#a11d1f" },
  azul: { nombre: "Azul", color: "#2c5fb3", tono: "#1e3a5f" },
  amarillo: { nombre: "Mostaza", color: "#dba32a", tono: "#d3a03a" },
  verde: { nombre: "Verde", color: "#2e7d55", tono: "#23483a" },
  violeta: { nombre: "Ciruela", color: "#74508f", tono: "#4a3049" },
  naranja: { nombre: "Ladrillo", color: "#cc5a30", tono: "#b04e2c" },
  rosa: { nombre: "Rosa viejo", color: "#c97f88", tono: "#cf9c9c" },
  celeste: { nombre: "Celeste", color: "#7fa9c2", tono: "#9db7c4" },
  turquesa: { nombre: "Petróleo", color: "#2c7f83", tono: "#1f4f55" },
  bordo: { nombre: "Bordó", color: "#8a2338", tono: "#5c1826" },
  cuero: { nombre: "Cuero", color: "#a0592f", tono: "#7b4728" },
  grafito: { nombre: "Grafito", color: "#5b6068", tono: "#34373b" },
};
export const FRANJA_DE_SIEMPRE = "rojo";
type ConColor = Pick<Barbero, "color"> | null | undefined;
const suya = (b: ConColor) => FRANJAS[b?.color ?? ""] ?? FRANJAS[FRANJA_DE_SIEMPRE];
export const colorDe = (b: ConColor) => suya(b).color;
export const tonoDe = (b: ConColor) => suya(b).tono;

/** Pinta las franjas de toda la pantalla con el color del peluquero. */
export function useFranja(b?: Pick<Barbero, "color"> | null) {
  const color = colorDe(b);
  useLayoutEffect(() => document.documentElement.style.setProperty("--franja", color), [color]);
}
