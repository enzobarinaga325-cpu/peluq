const pesos = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
export const plata = (n: number | string | null | undefined) => `$${pesos.format(Math.round(Number(n) || 0))}`;
export const cuantos = (n: number, uno: string, varios: string) => `${pesos.format(n)} ${n === 1 ? uno : varios}`;
export const minutos = (n: number) => (n < 60 ? `${n} min` : n % 60 ? `${Math.floor(n / 60)} h ${n % 60} min` : `${n / 60} h`);
/** Sin acentos ni mayúsculas, para comparar y buscar nombres. */
export const plano = (s: string | null | undefined) => (s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/\s+/g, " ");
export const enlaceDe = (nombre: string) => plano(nombre).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");
/** Las dos primeras letras que importan: "Barbería del Sur" es BS. */
export function iniciales(nombre: string) {
  const todas = nombre.trim().split(/\s+/), buenas = todas.filter((p) => !/^(de|del|la|las|los|el|lo|y|e|&)$/i.test(p));
  return (buenas.length ? buenas : todas).slice(0, 2).map((p) => p[0] ?? "").join("").toUpperCase();
}
