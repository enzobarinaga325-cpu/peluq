import { createClient } from "@supabase/supabase-js";

const URL = import.meta.env.VITE_SUPABASE_URL;
const CLAVE = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!URL || !CLAVE) throw new Error("Faltan las variables de entorno de Supabase (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY)");

/** Solo para el panel. La página del cliente usa lib/publico.ts, que es mucho más liviana. */
export const supabase = createClient(URL, CLAVE);
/** Dónde guarda la biblioteca la sesión en este aparato. */
export const CLAVE_SESION = `sb-${new globalThis.URL(URL).hostname.split(".")[0]}-auth-token`;
