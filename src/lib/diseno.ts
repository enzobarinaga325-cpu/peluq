import { createContext, useLayoutEffect } from "react";
import { colorDe, tonoDe } from "./franja";
import type { Letra } from "./renglones";
import type { Barbero } from "./types";

/** El aspecto de la página de cada peluquero. Lo elige en Ajustes, Diseño. El panel y la venta van siempre en negro. */
export type Diseno = "negro" | "revista" | "clasico" | "estudio" | "afiche" | "sastre";
type Ficha = { nombre: string; dice: string; /** Dónde se nota el color que eligió. */ color: string; letra: Letra; /** La foto sale en blanco y negro. */ gris?: true };
export const DISENOS: Record<Diseno, Ficha> = {
  negro: { nombre: "Negro", dice: "Con el poste y la foto en blanco y negro", color: "En el poste.", letra: "alta", gris: true },
  revista: { nombre: "Revista", dice: "Tu foto de tapa, con tu nombre arriba", color: "En el botón y en la hora elegida.", letra: "revista" },
  clasico: { nombre: "Clásico", dice: "Como un cartel de barbería antigua", color: "En el cartel y en los botones.", letra: "clasica", gris: true },
  estudio: { nombre: "Estudio", dice: "Gris claro, ordenado y sin vueltas", color: "En la franja al lado de la foto y en el botón.", letra: "media", gris: true },
  afiche: { nombre: "Afiche", dice: "Todo de tu color, con letra gigante", color: "En toda la página.", letra: "afiche", gris: true },
  sastre: { nombre: "Sastre", dice: "Oscuro, con tu foto grande en colores", color: "En el botón y en la hora elegida.", letra: "ancha" },
};
export const DISENO_DE_SIEMPRE: Diseno = "negro";
export const esDiseno = (d: unknown): d is Diseno => typeof d === "string" && Object.hasOwn(DISENOS, d);
export const disenoDe = (b: Pick<Barbero, "diseno"> | null | undefined): Diseno => (esDiseno(b?.diseno) ? b.diseno : DISENO_DE_SIEMPRE);

type Rgb = [number, number, number];
const aRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
const mezclar = (a: string, b: string, cuanto: number) => { const x = aRgb(a), y = aRgb(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * cuanto).toString(16).padStart(2, "0")).join("")}`; };
const luz = (h: string) => { const [r, g, b] = aRgb(h).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** Cuánto se distingue un color sobre otro. Para leer hace falta 4,5. */
export const contraste = (a: string, b: string) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const NEGRO = "#0a0a0a", TINTA = "#161412", HUESO = "#f4f1ea";
/** Hueso o tinta, el que se lea encima. */
const encimaDe = (h: string) => (contraste(HUESO, h) >= 4.5 ? HUESO : TINTA);

/** Los colores de un diseño que dependen del que eligió el peluquero. El resto está en index.css. */
export function variables(d: Diseno, b: Pick<Barbero, "color"> | null | undefined): Record<string, string> {
  const v: Record<string, string> = { "--franja": colorDe(b) }, tono = tonoDe(b), encima = encimaDe(tono);
  if (d === "negro") return v;
  Object.assign(v, { "--tono": tono, "--en-tono": encima, "--boton": tono, "--en-boton": encima });
  // Sobre lo oscuro, un tono muy apagado no se ve: el botón va en hueso.
  if (d === "sastre" && contraste(tono, "#1c1a18") < 1.9) Object.assign(v, { "--boton": HUESO, "--en-boton": TINTA });
  if (d === "afiche") {
    const contra = encima === HUESO ? NEGRO : "#ffffff";
    Object.assign(v, { "--fondo": tono, "--tinta": encima, "--suave": encima, "--mal": encima, "--panel": mezclar(tono, contra, 0.2), "--campo": mezclar(tono, contra, 0.2), "--realce": mezclar(tono, contra, 0.34), "--linea": mezclar(tono, encima, 0.4), "--borde": encima, "--boton": encima, "--en-boton": encima === HUESO ? mezclar(tono, NEGRO, 0.15) : HUESO, "--sombra": encima === HUESO ? mezclar(tono, NEGRO, 0.55) : mezclar(TINTA, tono, 0.12), "--papel": encima === HUESO ? mezclar(HUESO, tono, 0.12) : mezclar(tono, "#ffffff", 0.12) });
  }
  return v;
}

/** La letra de los títulos de donde se está, para que los nombres enormes sepan cuánto ocupan. */
export const LetraDeTitulos = createContext<Letra>("alta");

/** Viste toda la pantalla con el diseño del peluquero, y la deja en negro al salir. */
export function useDiseno(b: Pick<Barbero, "diseno" | "color"> | null | undefined): Diseno {
  const d = disenoDe(b), color = b?.color ?? null;
  useLayoutEffect(() => {
    const h = document.documentElement, v = variables(d, { color }), barra = document.querySelector('meta[name="theme-color"]');
    if (d !== "negro") h.dataset.diseno = d;
    for (const k in v) h.style.setProperty(k, v[k]);
    barra?.setAttribute("content", getComputedStyle(h).getPropertyValue("--fondo").trim());
    return () => { delete h.dataset.diseno; for (const k in v) if (k !== "--franja") h.style.removeProperty(k); barra?.setAttribute("content", NEGRO); };
  }, [d, color]);
  return d;
}
