/** Lo que se guarda en este aparato. En modo privado o con las cookies bloqueadas puede fallar: nunca rompe la app. */
export function recordar(clave: string, valor: unknown): boolean {
  try { localStorage.setItem(clave, JSON.stringify(valor)); return true; } catch { return false; }
}
export function recuerdo<T>(clave: string): T | null {
  try { const v = localStorage.getItem(clave); return v ? (JSON.parse(v) as T) : null; } catch { return null; }
}
export function olvidar(clave: string) {
  try { localStorage.removeItem(clave); } catch { /* nada */ }
}
