import { useSyncExternalStore } from "react";
import { CLAVE_SESION, supabase } from "./supabase";

/**
 * Quién está adentro. OJO: dentro de onAuthStateChange no se puede esperar ninguna consulta a la base.
 * La versión anterior lo hacía y, si la sesión tenía más de una hora, la app se quedaba esperándose a sí
 * misma: la ruedita giraba para siempre hasta recargar.
 */
type Estado = { cual: "cargando" | "sin-señal" | "afuera" } | { cual: "adentro"; uid: string; mail: string };
let estado: Estado = { cual: "cargando" };
const oyentes = new Set<() => void>();
function poner(nuevo: Estado) {
  if (nuevo.cual === estado.cual && (nuevo.cual !== "adentro" || (estado.cual === "adentro" && nuevo.uid === estado.uid && nuevo.mail === estado.mail))) return;
  estado = nuevo;
  oyentes.forEach((f) => f());
}
const guardada = () => { try { return localStorage.getItem(CLAVE_SESION) !== null; } catch { return false; } };

supabase.auth.onAuthStateChange((evento, s) => {
  if (s) poner({ cual: "adentro", uid: s.user.id, mail: s.user.email ?? "" });
  // Sin señal al abrir, la sesión sigue guardada en el teléfono: no hay que volver a pedir la contraseña.
  else if (evento === "INITIAL_SESSION" && guardada()) poner({ cual: "sin-señal" });
  else poner({ cual: "afuera" });
});

let probando = false;
export async function reconectar() {
  if (probando) return;
  probando = true;
  const { data } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
  probando = false;
  if (data.session) poner({ cual: "adentro", uid: data.session.user.id, mail: data.session.user.email ?? "" });
  else if (!guardada()) poner({ cual: "afuera" });
}
const siHaceFalta = () => { if (estado.cual === "sin-señal" && !document.hidden) reconectar(); };
window.addEventListener("online", siHaceFalta);
document.addEventListener("visibilitychange", siHaceFalta);

export const useSesion = () => useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f); }, () => estado);
/** Cierra la sesión solo en este aparato. */
export const salir = () => supabase.auth.signOut({ scope: "local" });

/** En una pestaña privada, el iPhone borra la sesión al cerrarla. No es exacto, así que solo se usa para dar un consejo. */
export async function pareceModoPrivado(): Promise<boolean> {
  try { localStorage.setItem("prueba", "1"); localStorage.removeItem("prueba"); } catch { return true; }
  if (!/iPhone|iPad|Macintosh/.test(navigator.userAgent) || /Chrome|CriOS|FxiOS/.test(navigator.userAgent)) return false;
  try { await navigator.storage?.getDirectory?.(); return false; } catch { return true; }
}
