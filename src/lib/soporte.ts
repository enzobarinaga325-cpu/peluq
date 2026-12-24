/** Quien administra Zenka puede abrir el panel de un peluquero para ayudarlo. Queda solo en esa pestaña. */
const CLAVE = "mirando";
export function mirando(): { id: string; nombre: string } | null {
  try { return JSON.parse(sessionStorage.getItem(CLAVE) ?? "null"); } catch { return null; }
}
export const mirar = (b: { id: string; nombre: string }) => sessionStorage.setItem(CLAVE, JSON.stringify(b));
export const dejarDeMirar = () => sessionStorage.removeItem(CLAVE);
