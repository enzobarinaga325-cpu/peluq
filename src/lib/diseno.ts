import { createContext, useLayoutEffect } from "react";
import { colorDe } from "./franja";
import type { Letra } from "./renglones";
import type { Barbero } from "./types";

/** El aspecto de la página de cada peluquero. Lo elige en Ajustes, Diseño. El panel y la venta van siempre en negro. */
export type Diseno = "negro" | "neon" | "vidrio" | "claro" | "afiche" | "salon";
type Ficha = { nombre: string; dice: string; /** Dónde se nota el color que eligió. */ color: string; /** La foto que va si no puso la suya. */ foto: string; letra: Letra; /** La foto sale en blanco y negro. */ gris?: true };
export const DISENOS: Record<Diseno, Ficha> = {
  negro: { nombre: "Negro", dice: "Con el poste y la foto en blanco y negro", color: "En el poste.", foto: "/portada.webp", letra: "alta", gris: true },
  neon: { nombre: "Neón", dice: "De noche, con tu color prendido", color: "En la luz de la foto y de los botones.", foto: "/portada.webp", letra: "ancha", gris: true },
  vidrio: { nombre: "Vidrio", dice: "Tu foto atrás de toda la página", color: "En el botón y en la hora elegida.", foto: "/portada-vidrio.webp", letra: "media" },
  claro: { nombre: "Claro", dice: "Blanco, con tu foto en colores", color: "En los botones y en la hora elegida.", foto: "/portada-clara.webp", letra: "clara" },
  afiche: { nombre: "Afiche", dice: "Todo de tu color, con letra gigante", color: "En toda la página.", foto: "/portada.webp", letra: "afiche", gris: true },
  salon: { nombre: "Salón", dice: "Suave y elegante, todo al centro", color: "En el fondo, apenas, y en los botones.", foto: "/portada-salon.webp", letra: "salon" },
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
/** `desde`, llevado hacia `hasta` lo justo para que se lea sobre ese fondo. */
const legible = (desde: string, hasta: string, fondo: string) => { for (let i = 0; i < 20; i++) { const c = mezclar(desde, hasta, i / 20); if (contraste(c, fondo) >= 4.5) return c; } return hasta; };
const NEGRO = "#0a0a0a", BLANCO = "#ffffff";
/** Blanco o negro, el que se lea encima. Si los dos se leen, blanco. */
const encimaDe = (h: string) => (contraste(BLANCO, h) >= 4.4 ? BLANCO : NEGRO);

/** Los colores de un diseño que dependen del que eligió el peluquero. El resto está en index.css. */
export function variables(d: Diseno, color: string): Record<string, string> {
  const v: Record<string, string> = { "--franja": color };
  if (d === "vidrio") return { ...v, "--boton": color, "--en-boton": encimaDe(color) };
  if (d === "claro") return { ...v, "--boton": legible(color, NEGRO, BLANCO), "--en-boton": BLANCO };
  if (d === "salon") {
    const fondo = mezclar(BLANCO, color, 0.085), tinta = mezclar(NEGRO, color, 0.2);
    return { ...v, "--fondo": fondo, "--tinta": tinta, "--suave": legible(mezclar(tinta, fondo, 0.42), tinta, fondo), "--realce": mezclar(BLANCO, color, 0.17), "--linea": mezclar(BLANCO, color, 0.26), "--borde": legible(color, NEGRO, fondo), "--boton": legible(color, NEGRO, fondo), "--en-boton": BLANCO };
  }
  if (d === "afiche") {
    const tinta = encimaDe(color), contra = tinta === BLANCO ? NEGRO : BLANCO;
    return { ...v, "--fondo": color, "--tinta": tinta, "--suave": tinta, "--mal": tinta, "--panel": mezclar(color, contra, 0.16), "--campo": mezclar(color, contra, 0.16), "--realce": mezclar(color, contra, 0.26), "--linea": mezclar(color, tinta, 0.45), "--borde": tinta };
  }
  return v;
}

/** La letra de los títulos de donde se está, para que los nombres enormes sepan cuánto ocupan. */
export const LetraDeTitulos = createContext<Letra>("alta");

/** Viste toda la pantalla con el diseño del peluquero, y la deja en negro al salir. */
export function useDiseno(b: Pick<Barbero, "diseno" | "color"> | null | undefined): Diseno {
  const d = disenoDe(b), color = colorDe(b);
  useLayoutEffect(() => {
    const h = document.documentElement, v = variables(d, color), barra = document.querySelector('meta[name="theme-color"]');
    if (d !== "negro") h.dataset.diseno = d;
    for (const k in v) h.style.setProperty(k, v[k]);
    barra?.setAttribute("content", getComputedStyle(h).getPropertyValue("--fondo").trim());
    return () => { delete h.dataset.diseno; for (const k in v) if (k !== "--franja") h.style.removeProperty(k); barra?.setAttribute("content", NEGRO); };
  }, [d, color]);
  return d;
}
