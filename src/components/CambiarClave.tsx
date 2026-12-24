import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";
import { avisar } from "./Avisos";
import { Boton, Campo } from "./ui";

/** Cambia la contraseña de quien está adentro. */
export function CambiarClave() {
  const [abierto, setAbierto] = useState(false), [clave, setClave] = useState(""), [error, setError] = useState<string | null>(null), [ocupado, setOcupado] = useState(false);
  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (ocupado) return;
    if (clave.length < 8) return setError("Tiene que tener 8 letras o números, o más.");
    setOcupado(true); setError(null);
    const { error } = await supabase.auth.updateUser({ password: clave });
    setOcupado(false);
    if (error) return setError(error.code === "same_password" ? "Esa es la que ya tenés." : error.code === "weak_password" ? "Es muy fácil de adivinar. Probá con otra." : error.code === "reauthentication_needed" ? "Salí, volvé a entrar y probá de nuevo." : error.status ? "No se pudo cambiar. Probá de nuevo en un rato." : "No hay conexión. Fijate si tenés señal.");
    setClave(""); setAbierto(false);
    avisar("Cambiaste la contraseña.");
  }
  if (!abierto) return <Boton v="gris" onClick={() => setAbierto(true)}>Cambiar la contraseña</Boton>;
  return (
    <form onSubmit={guardar} noValidate className="space-y-3">
      <Campo etiqueta="Contraseña nueva" type="text" name="new-password" autoComplete="new-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} ayuda="Anotala en algún lado. 8 letras o números, o más." error={error} value={clave} onChange={(e) => { setClave(e.target.value); setError(null); }} />
      <div className="grid grid-cols-2 gap-2.5"><Boton v="gris" onClick={() => { setAbierto(false); setClave(""); setError(null); }}>Volver</Boton><Boton type="submit" ocupado={ocupado}>{ocupado ? "Guardando" : "Guardar"}</Boton></div>
    </form>
  );
}
