const digitos = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "");

/**
 * Un celular argentino escrito de cualquier forma, en sus 10 números (característica + número, sin 0 ni 15).
 * `vecino` es un teléfono de la misma ciudad, el del peluquero: si anotan solo el número local, se completa
 * con su característica (un número local de 6 cifras lleva una de 4; uno de 7, una de 3; uno de 8, el 11).
 * Devuelve null cuando no se puede saber cuál es.
 */
export function celular(texto: string | null | undefined, vecino?: string | null): string | null {
  let d = digitos(texto);
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("54") && d.length >= 12) d = d.slice(2);
  if (d.startsWith("9") && d.length === 11) d = d.slice(1);
  if (d.startsWith("0")) d = d.slice(1);
  if (d.length === 12) {
    const n = [4, 3, 2].find((k) => d.slice(k, k + 2) === "15");
    if (n) d = d.slice(0, n) + d.slice(n + 2);
  }
  if (d.startsWith("15") && d.length >= 8 && d.length <= 10) d = d.slice(2);
  if (d.length >= 6 && d.length <= 8) {
    const cerca = vecino ? celular(vecino) : null;
    d = cerca ? cerca.slice(0, 10 - d.length) + d : d;
  }
  return d.length === 10 && /^(11|[23])/.test(d) ? d : null;
}

const TRES = /^(220|221|223|230|236|237|249|260|261|263|264|266|280|291|294|297|298|299|336|341|342|343|345|348|351|353|358|362|364|370|376|379|380|381|383|385|387|388)/;

/** Para leerlo de un vistazo: "3382 41-5566". Si no se entiende, tal como lo escribieron. */
export function telefonoLindo(texto: string | null | undefined): string {
  const d = celular(texto);
  if (!d) return (texto ?? "").trim();
  const n = d.startsWith("11") ? 2 : TRES.test(d) ? 3 : 4;
  return `${d.slice(0, n)} ${d.slice(n, -4)}-${d.slice(-4)}`;
}

/** Dos números son el mismo teléfono si coinciden sus últimos 10, igual que en la base. */
export function mismoTelefono(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = digitos(a), y = digitos(b);
  return x.length >= 8 && y.length >= 8 && x.slice(-10) === y.slice(-10);
}

/** El chat de WhatsApp de un número. Sin mensaje, lo abre vacío. */
export const enlaceWhatsapp = (t: string | null | undefined, mensaje?: string) =>
  `https://wa.me/549${celular(t) ?? digitos(t)}${mensaje ? `?text=${encodeURIComponent(mensaje)}` : ""}`;
