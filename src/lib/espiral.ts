/** Las franjas del poste vistas de frente: cada una sube más rápido en el medio y se aplasta contra los bordes. */
export function espiral(w: number, h: number) {
  const paso = w * 1.55, r = w / 2;
  const y = (x: number) => -(paso / Math.PI) * Math.asin(Math.max(-1, Math.min(1, (x - r) / r))) * 0.62;
  const tira = (y0: number) => {
    const p: string[] = [];
    for (let i = 0; i <= 14; i++) p.push(`${((i / 14) * w).toFixed(2)} ${(y0 + y((i / 14) * w)).toFixed(2)}`);
    for (let i = 14; i >= 0; i--) p.push(`${((i / 14) * w).toFixed(2)} ${(y0 + paso * 0.25 + y((i / 14) * w)).toFixed(2)}`);
    return `M${p.join("L")}Z`;
  };
  let negras = "", color = "";
  for (let k = -2; k * paso < h + paso; k++) { negras += tira(k * paso); color += tira((k + 0.5) * paso); }
  return { paso, negras, color };
}
/** La luz sobre el vidrio del poste y sobre sus tapas de metal, de izquierda a derecha. */
export const VIDRIO: [number, string][] = [[0, "rgb(0 0 0 / .62)"], [0.2, "rgb(0 0 0 / .12)"], [0.3, "rgb(255 255 255 / .5)"], [0.38, "rgb(255 255 255 / 0)"], [0.68, "rgb(0 0 0 / .08)"], [1, "rgb(0 0 0 / .72)"]];
export const METAL: [number, string][] = [[0, "#4b4d50"], [0.22, "#d9dcdf"], [0.34, "#fff"], [0.5, "#8b8e92"], [0.72, "#d0d3d6"], [1, "#3a3b3e"]];
