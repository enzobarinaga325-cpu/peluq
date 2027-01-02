/** Ancho de cada mayúscula de los títulos, en milésimas del tamaño de la letra. Medido en la propia letra (900, 75 %). */
const ANCHOS: Record<string, number> = {
  " ": 150, "0": 492, "1": 358, "2": 459, "3": 473, "4": 516, "5": 472, "6": 489, "7": 484, "8": 464, "9": 489,
  A: 497, B: 466, C: 481, D: 490, E: 380, F: 375, G: 503, H: 495, I: 245, J: 292, K: 499, L: 359, M: 646, N: 487, O: 494, P: 473, Q: 521, R: 477, S: 448, T: 391, U: 476, V: 467, W: 750, X: 489, Y: 497, Z: 434,
  "'": 185, "’": 211, "\"": 389, "&": 640, "+": 480, "-": 352, "–": 458, ".": 196, ",": 211, ":": 196, "/": 366, "!": 227, "¡": 227, "?": 445, "¿": 445, "(": 307, ")": 307, "#": 562, "*": 260, "·": 208, "@": 696, $: 458, "%": 722, "|": 224, "°": 378,
};
/** Las letras de los otros diseños: ancho de cada signo, del espacio a la "~", en centésimas. Salen de letra/disenos. `junta`: cuánto se acercan entre sí. */
const OTRAS = {
  ancha: { junta: 1, mayus: true, anchos: "21 27 45 72 71 96 80 21 38 38 32 71 25 41 24 52 77 44 63 68 71 68 71 62 69 71 24 25 71 71 71 59 94 85 76 83 81 70 66 86 85 30 46 83 60 100 86 86 73 90 79 73 68 79 86 113 84 81 69 39 49 39 71 48 33 71 71 66 71 67 41 68 70 29 29 70 29 108 70 68 71 71 43 61 45 70 66 91 68 65 59 44 30 44 71" },
  media: { junta: 3.5, mayus: false, anchos: "21 28 46 69 67 87 77 22 37 37 31 60 23 42 22 46 62 44 58 60 65 61 64 59 61 64 22 23 60 60 60 57 89 75 71 77 75 64 63 82 80 31 43 74 58 92 79 80 68 84 73 67 64 74 77 103 79 74 64 39 44 39 60 48 30 65 65 58 65 59 39 63 64 29 29 63 29 98 64 61 65 65 42 54 42 64 59 83 64 59 54 43 30 43 60" },
  afiche: { junta: 0, mayus: true, anchos: "23 23 43 55 46 106 52 21 29 29 45 36 24 31 23 41 49 33 49 49 49 49 49 49 49 49 24 25 32 31 32 49 86 49 48 47 49 41 40 48 50 23 47 47 40 75 50 49 47 49 48 46 40 47 47 71 48 45 41 32 41 32 47 37 32 48 50 49 50 49 28 50 51 24 26 49 25 76 50 50 50 50 35 47 31 50 46 70 46 46 39 34 22 34 49" },
  revista: { junta: 2, mayus: false, anchos: "22 23 35 57 49 80 76 19 35 35 33 42 22 31 25 25 66 33 50 53 60 55 62 51 62 62 23 23 36 42 36 45 98 68 66 74 83 61 57 83 81 32 31 73 57 95 75 88 61 87 67 51 69 75 68 100 71 64 57 36 25 36 31 41 27 55 58 54 61 54 31 54 63 30 28 60 29 97 64 61 60 58 45 42 40 61 48 73 50 45 48 32 7 32 51" },
  clasica: { junta: 0, mayus: true, anchos: "21 40 55 66 67 90 85 29 50 50 52 59 30 40 30 43 68 47 62 63 66 63 66 61 68 66 30 30 59 59 59 62 114 86 82 81 86 78 73 86 92 47 65 86 73 115 92 85 79 87 86 76 83 87 87 131 90 84 77 46 43 46 59 62 0 68 72 58 73 60 47 67 76 43 39 72 42 110 77 65 73 71 53 57 46 75 69 103 62 69 61 51 44 51 59" },
};
export type Letra = "alta" | keyof typeof OTRAS;
const sinTilde = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** Cuánto ocupa un texto en los títulos, en veces el tamaño de la letra. */
export function anchoTitulo(s: string, letra: Letra = "alta") {
  let t = 0;
  if (letra !== "alta") {
    const { junta, mayus, anchos } = OTRAS[letra], a = anchos.split(" ").map(Number);
    for (const c of sinTilde(mayus ? s.toUpperCase() : s)) t += (a[c.charCodeAt(0) - 32] ?? (c > "\u024f" ? 125 : 70)) - junta;
    return Math.max(t / 100, 0.3);
  }
  for (const c of sinTilde(s.toUpperCase())) t += (ANCHOS[c] ?? (c > "\u024f" ? 1250 : 520)) - 12;
  return Math.max(t / 1000, 0.3);
}

export type Renglones = { lineas: string[]; ancho: number };
/**
 * Parte un nombre en los renglones que lo dejan más grande, sin medir nada en el teléfono: así no salta al cargar.
 * `lugar` y `alto` son el espacio disponible y `tope` el tamaño máximo, en la misma unidad.
 */
export function enRenglones(texto: string, { lugar, alto, tope, letra = "alta" }: { lugar: number; alto: number; tope: number; letra?: Letra }): Renglones {
  const palabras = texto.trim().split(/\s+/);
  let mejor: Renglones & { tam: number } = { lineas: [texto.trim()], ancho: anchoTitulo(texto.trim(), letra), tam: 0 };
  for (let n = 1; n <= Math.min(4, palabras.length); n++) {
    const probar = (desde: number, faltan: number, antes: string[]) => {
      if (faltan === 1) {
        const lineas = [...antes, palabras.slice(desde).join(" ")], ancho = Math.max(...lineas.map((l) => anchoTitulo(l, letra)));
        const tam = Math.min(tope, lugar / ancho, alto / (n * (letra === "alta" ? 0.86 : 1)));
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
