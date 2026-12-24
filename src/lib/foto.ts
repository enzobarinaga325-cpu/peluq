/** La que se ve cuando el peluquero todavía no puso la suya. */
export const PORTADA_DE_SIEMPRE = "/portada.webp#luz=1";

/**
 * Una foto lleva al final de la dirección cómo hay que mostrarla: "#giro=90" si quedó de costado
 * y "luz" con cuánto hay que oscurecerla para que se lean las letras blancas encima (lo calcula lib/fotos.ts al subirla).
 */
export function fotoDe(url: string | null | undefined): { src: string; giro: number; luz: number } | null {
  if (!url) return null;
  const [src, datos] = url.split("#");
  const d = new URLSearchParams(datos);
  return { src, giro: Number(d.get("giro")) || 0, luz: Number(d.get("luz")) || 0.72 };
}

/** La misma foto, girada un cuarto de vuelta más. */
export function girada(url: string): string {
  const [src, datos] = url.split("#");
  const d = new URLSearchParams(datos), giro = (fotoDe(url)!.giro + 90) % 360;
  if (giro) d.set("giro", String(giro)); else d.delete("giro");
  return d.size ? `${src}#${d}` : src;
}
