/** Fechas como "2026-12-26" y horas en minutos desde la medianoche, siempre con el reloj de Argentina. */
const ZONA = "America/Argentina/Buenos_Aires";
const reloj = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
/** "todos los sábados" */
export const DIAS_PLURAL = ["domingos", "lunes", "martes", "miércoles", "jueves", "viernes", "sábados"];
export const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
/** Lunes primero, como en un almanaque. */
export const SEMANA = [1, 2, 3, 4, 5, 6, 0];

export function ahora(d = new Date()): { hoy: string; min: number } {
  const p: Record<string, string> = {};
  for (const x of reloj.formatToParts(d)) p[x.type] = x.value;
  return { hoy: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
}

const partes = (f: string) => f.split("-").map(Number) as [number, number, number];
const utc = (f: string) => { const [a, m, d] = partes(f); return Date.UTC(a, m - 1, d); };

export const sumarDias = (f: string, n: number) => new Date(utc(f) + n * 86_400_000).toISOString().slice(0, 10);
export const diasEntre = (a: string, b: string) => Math.round((utc(b) - utc(a)) / 86_400_000);
export const diaSemana = (f: string) => new Date(utc(f)).getUTCDay();
export const numeroDia = (f: string) => partes(f)[2];
export const mesDe = (f: string) => partes(f)[1] - 1;

/** La fecha de una dirección, si está bien escrita. */
export const fechaValida = (s: string | null) => (s && /^20\d\d-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) ? s : null);

export const aMin = (h: string) => { const [a, b] = h.split(":"); return Number(a) * 60 + Number(b); };
const dos = (n: number) => String(n).padStart(2, "0");
/** Para guardar: "09:05". */
export const aHora = (m: number) => `${dos(Math.floor(m / 60))}:${dos(m % 60)}`;
/** Para mostrar: "9:05". */
export const hora = (h: string | number) => { const m = typeof h === "number" ? h : aMin(h); return `${Math.floor(m / 60)}:${dos(m % 60)}`; };

/** "sábado 26 de diciembre" */
export const fechaLarga = (f: string) => `${DIAS[diaSemana(f)]} ${numeroDia(f)} de ${MESES[mesDe(f)]}`;
/** "26 de diciembre" */
export const fechaCorta = (f: string) => `${numeroDia(f)} de ${MESES[mesDe(f)]}`;
/** "hoy", "mañana" o "sábado 26" (con el mes cuando no es el actual). */
export function nombreDia(f: string, hoy: string): string {
  const n = diasEntre(hoy, f);
  if (n === 0) return "hoy";
  if (n === 1) return "mañana";
  return `${DIAS[diaSemana(f)]} ${numeroDia(f)}${mesDe(f) !== mesDe(hoy) ? ` de ${MESES[mesDe(f)]}` : ""}`;
}
/** Hace cuánto: "ayer", "hace 3 semanas". */
export function haceCuanto(f: string, hoy: string): string {
  const n = diasEntre(f, hoy);
  if (n <= 0) return "hoy";
  if (n === 1) return "ayer";
  if (n < 14) return `hace ${n} días`;
  if (n < 60) return `hace ${Math.round(n / 7)} semanas`;
  return `hace ${Math.round(n / 30)} meses`;
}
export const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "viernes 25 de diciembre" o "del domingo 27 al lunes 28 de diciembre". */
export const rango = (de: string, a: string) => (de === a ? fechaLarga(de) : `del ${de.slice(0, 7) === a.slice(0, 7) ? `${DIAS[diaSemana(de)]} ${numeroDia(de)}` : fechaLarga(de)} al ${fechaLarga(a)}`);
