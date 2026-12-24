import { encode } from "uqr";
import { METAL, VIDRIO, espiral } from "./espiral";
import { fotoDe } from "./foto";
import { colorDe } from "./franja";
import { conTilde, cuelga, enRenglones } from "./renglones";
import type { Barbero } from "./types";

const ANCHO = 1240, ALTO = 1754; // media hoja (A5) con buena definición
const BORDE = 96, POSTE = 108, QR = 820;

async function traer(url: string | null): Promise<{ img: HTMLImageElement; giro: number } | null> {
  const f = fotoDe(url);
  if (!f) return null;
  const img = Object.assign(new Image(), { crossOrigin: "anonymous", src: f.src });
  try { await img.decode(); return { img, giro: f.giro }; } catch { return null; }
}

function poste(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  const { negras, color: tiras } = espiral(w, h);
  const luz = (lista: [number, string][], desde: number, ancho: number) => { const l = g.createLinearGradient(desde, 0, desde + ancho, 0); lista.forEach(([d, c]) => l.addColorStop(d, c)); return l; };
  g.save(); g.translate(x, y);
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#0b0b0b"; g.fill(new Path2D(negras));
  g.fillStyle = color; g.fill(new Path2D(tiras));
  g.fillStyle = luz(VIDRIO, 0, w); g.fillRect(0, 0, w, h);
  g.restore();
  g.fillStyle = luz(METAL, -0.1 * w, 1.2 * w);
  for (const [base, sube] of [[0, -1], [h, 1]]) {
    g.beginPath(); g.roundRect(-0.1 * w, base + (sube < 0 ? -0.12 : -0.1) * w, 1.2 * w, 0.22 * w, 0.07 * w); g.fill();
    g.beginPath(); g.moveTo(0.06 * w, base + sube * 0.12 * w); g.bezierCurveTo(0.1 * w, base + sube * 0.42 * w, 0.9 * w, base + sube * 0.42 * w, 0.94 * w, base + sube * 0.12 * w); g.closePath(); g.fill();
  }
  g.restore();
}

/** Dibuja el cartel para el local: el nombre bien grande, el poste de punta a punta y el código QR. */
export async function dibujarCartel(b: Barbero, blanco: boolean): Promise<Blob> {
  const [logo] = await Promise.all([traer(b.logo_url), document.fonts.load('200px "Zenka Alta"', `${b.name}ÁÉÍÓÚÑ`), document.fonts.load('600 46px "Zenka"', "áéíóúñ")]);
  const c = Object.assign(document.createElement("canvas"), { width: ANCHO, height: ALTO }), g = c.getContext("2d")!;
  const fondo = blanco ? "#fff" : "#0a0a0a", tinta = blanco ? "#0a0a0a" : "#fff", suave = blanco ? "#5c5c5c" : "#a6a6a6";
  const lugar = ANCHO - BORDE * 2 - POSTE - 76;
  const texto = (s: string, x: number, y: number, letra: string, color: string, tamaño: number, maximo: number) => {
    g.fillStyle = color;
    do { g.font = letra.replace("#", String(tamaño)); tamaño -= 2; } while (g.measureText(s).width > maximo && tamaño > 20);
    g.fillText(s, x, y);
  };
  g.fillStyle = fondo; g.fillRect(0, 0, ANCHO, ALTO);
  poste(g, ANCHO - BORDE - POSTE - 0.1 * POSTE, BORDE + 0.42 * POSTE, POSTE, ALTO - BORDE * 2 - 0.84 * POSTE, colorDe(b));

  // Abajo: el logo y la dirección. Arriba de eso, el código en un cuadro siempre blanco, que lo lee cualquier cámara.
  const pie = ALTO - BORDE, x = logo ? BORDE + 156 : BORDE;
  if (logo) {
    const { img, giro } = logo, r = 62, k = (r * 2) / Math.min(img.naturalWidth, img.naturalHeight);
    g.save(); g.beginPath(); g.arc(BORDE + r, pie - r, r, 0, Math.PI * 2); g.clip();
    g.translate(BORDE + r, pie - r); g.rotate((giro * Math.PI) / 180);
    g.drawImage(img, (-img.naturalWidth * k) / 2, (-img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
    g.restore();
  }
  texto("Apuntá con la cámara", x, pie - 78, '600 #px "Zenka"', suave, 42, lugar - x + BORDE);
  texto(`${location.host}/${b.slug}`, x, pie - 14, '700 #px "Zenka"', tinta, 50, lugar - x + BORDE);
  const y = pie - 172 - QR;
  g.fillStyle = "#fff"; g.beginPath(); g.roundRect(BORDE, y, QR, QR, 44); g.fill();
  if (blanco) { g.strokeStyle = tinta; g.lineWidth = 8; g.beginPath(); g.roundRect(BORDE + 4, y + 4, QR - 8, QR - 8, 40); g.stroke(); }
  const { data, size } = encode(`${location.origin}/${b.slug}`, { ecc: "M", border: 0 });
  const punto = Math.floor((QR - 132) / size), corre = Math.round((QR - punto * size) / 2);
  g.fillStyle = "#0a0a0a";
  data.forEach((fila, j) => fila.forEach((on, i) => { if (on) g.fillRect(BORDE + corre + i * punto, y + corre + j * punto, punto, punto); }));

  texto("Sacá tu turno desde el celular", BORDE, y - 46, '600 #px "Zenka"', suave, 50, lugar);
  // El nombre, con la misma cuenta que usa la página para partirlo en renglones.
  const alto = y - 46 - 88 - BORDE, { lineas, ancho } = enRenglones(b.name, { lugar, alto, tope: 330 });
  const tam = Math.floor(Math.min(330, (lugar * 0.984) / ancho, alto / (lineas.length * 0.86)));
  let base = BORDE + tam * (0.734 + (conTilde(lineas[0]) ? 0.16 : 0));
  g.fillStyle = tinta; g.font = `${tam}px "Zenka Alta"`;
  if ("letterSpacing" in g) g.letterSpacing = `${(-0.012 * tam).toFixed(2)}px`;
  lineas.forEach((l, i) => { if (i) base += tam * (0.84 + (conTilde(l) ? 0.16 : 0) + (cuelga(lineas[i - 1]) ? 0.13 : 0)); g.fillText(l.toUpperCase(), BORDE - tam * 0.02, base); });
  return new Promise((listo, fallo) => c.toBlob((z) => (z ? listo(z) : fallo(new Error("No se pudo dibujar"))), "image/png"));
}
