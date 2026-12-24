import { FunctionsHttpError } from "@supabase/supabase-js";
import { NoSePudo } from "./datos";
import { supabase } from "./supabase";

/** Le pide algo al servidor (supabase/functions). Si no se pudo, el error ya viene escrito para la persona. */
async function pedirle<T>(funcion: string, cuerpo: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(funcion, { body: cuerpo });
  if (!error) return data as T;
  if (!(error instanceof FunctionsHttpError)) throw new NoSePudo("No hay conexión. Cuando tengas señal, probá de nuevo.", "red");
  const r = (await (error.context as Response).json().catch(() => null)) as { error?: string; codigo?: string } | null;
  throw new NoSePudo(r?.error ?? "No se pudo. Probá de nuevo en un rato.", r?.codigo ?? "servidor");
}

/** Crear cuentas y cambiar contraseñas ajenas. */
export const cuentas = <T>(cuerpo: { accion: "alta" | "crear" | "clave" } & Record<string, unknown>) => pedirle<T>("cuentas", cuerpo);

type Accion =
  | { accion: "empezar" | "baja" | "estado" | "desconectar" | "muestra" | "todos" }
  | { accion: "revisar"; recien?: string }
  | { accion: "conectar"; clave: string }
  | { accion: "administrar"; employee_id: string; que: "gratis" | "cobrar" | "pausar" | "activar" | "pago" | "dias" };
/** La suscripción mensual con Mercado Pago. */
export const suscripcion = <T = unknown>(cuerpo: Accion) => pedirle<T>("suscripcion", cuerpo);
