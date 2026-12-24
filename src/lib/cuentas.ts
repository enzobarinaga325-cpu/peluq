import { FunctionsHttpError } from "@supabase/supabase-js";
import { NoSePudo } from "./datos";
import { supabase } from "./supabase";

/** Lo que necesita al servidor: crear cuentas y cambiar contraseñas ajenas (supabase/functions/cuentas). */
export async function cuentas<T>(cuerpo: { accion: "alta" | "crear" | "clave" } & Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("cuentas", { body: cuerpo });
  if (!error) return data as T;
  if (!(error instanceof FunctionsHttpError)) throw new NoSePudo("No hay conexión. Cuando tengas señal, probá de nuevo.", "red");
  const r = (await (error.context as Response).json().catch(() => null)) as { error?: string; codigo?: string } | null;
  throw new NoSePudo(r?.error ?? "No se pudo. Probá de nuevo en un rato.", r?.codigo ?? "servidor");
}
