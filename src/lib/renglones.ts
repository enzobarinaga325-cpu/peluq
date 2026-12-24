/** Ancho de cada mayúscula de los títulos, en milésimas del tamaño de la letra. Medido en la propia letra (900, 75 %). */
const ANCHOS: Record<string, number> = {
  " ": 150, "0": 492, "1": 358, "2": 459, "3": 473, "4": 516, "5": 472, "6": 489, "7": 484, "8": 464, "9": 489,
  A: 497, B: 466, C: 481, D: 490, E: 380, F: 375, G: 503, H: 495, I: 245, J: 292, K: 499, L: 359, M: 646, N: 487, O: 494, P: 473, Q: 521, R: 477, S: 448, T: 391, U: 476, V: 467, W: 750, X: 489, Y: 497, Z: 434,
  "'": 185, "’": 211, "\"": 389, "&": 640, "+": 480, "-": 352, "–": 458, ".": 196, ",": 211, ":": 196, "/": 366, "!": 227, "¡": 227, "?": 445, "¿": 445, "(": 307, ")": 307, "#": 562, "*": 260, "·": 208, "@": 696, $: 458, "%": 722, "|": 224, "°": 378,
};
const sinTilde = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** Cuánto ocupa un texto en los títulos, en veces el tamaño de la letra. */
export function anchoTitulo(s: string) {
  let t = 0;
  for (const c of sinTilde(s.toUpperCase())) t += (ANCHOS[c] ?? (c > "\u024f" ? 1250 : 520)) - 12;
  return Math.max(t / 1000, 0.3);
}

export type Renglones = { lineas: string[]; ancho: number };
/**
 * Parte un nombre en los renglones que lo dejan más grande, sin medir nada en el teléfono: así no salta al cargar.
 * `lugar` y `alto` son el espacio disponible y `tope` el tamaño máximo, en la misma unidad.
 */
export function enRenglones(texto: string, { lugar, alto, tope }: { lugar: number; alto: number; tope: number }): Renglones {
  const palabras = texto.trim().split(/\s+/);
  let mejor: Renglones & { tam: number } = { lineas: [texto.trim()], ancho: anchoTitulo(texto.trim()), tam: 0 };
  for (let n = 1; n <= Math.min(4, palabras.length); n++) {
    const probar = (desde: number, faltan: number, antes: string[]) => {
      if (faltan === 1) {
        const lineas = [...antes, palabras.slice(desde).join(" ")], ancho = Math.max(...lineas.map(anchoTitulo));
        const tam = Math.min(tope, lugar / ancho, alto / (n * 0.86));
        if (tam > mejor.tam * 1.04 || (lineas.length === mejor.lineas.length && ancho < mejor.ancho)) mejor = { lineas, ancho, tam };
        return;
      }
      for (let i = desde + 1; i <= palabras.length - faltan + 1; i++) probar(i, faltan - 1, [...antes, palabras.slice(desde, i).join(" ")]);
    };
    probar(0, n, []);
  }
  return { lineas: mejor.lineas, ancho: mejor.ancho };
}
export const conTilde = (s: string) => /[\u0300-\u036f]/.test(s.toUpperCase().normalize("NFD").replace(/\u0327/g, ""));
export const cuelga = (s: string) => /[,;()¿¡ç@]/i.test(s);
