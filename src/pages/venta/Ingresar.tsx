import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { Boton, Campo, Cargando, ENLACE, MensajeError, Portada, cx } from "@/components/ui";
import { Marca } from "@/components/Marca";
import { cargarConfig, type Config } from "@/lib/publico";
import { enlaceWhatsapp } from "@/lib/telefono";
import { pareceModoPrivado, reconectar, useSesion } from "@/lib/sesion";
import { supabase } from "@/lib/supabase";
import { recordar, recuerdo } from "@/lib/recuerdo";
import { useFranja } from "@/lib/franja";
import { useTitulo } from "@/lib/useTitulo";
import { MARCA } from "@/lib/marca";

const MAIL = "mail";
/** La entrada de cada peluquero a su panel. */
export function Ingresar() {
  const sesion = useSesion();
  const volver = (useLocation().state as { volver?: string } | null)?.volver ?? "/panel";
  const [mail, setMail] = useState(() => recuerdo<string>(MAIL) ?? ""), [clave, setClave] = useState(""), [ver, setVer] = useState(false);
  const [error, setError] = useState<string | null>(null), [entrando, setEntrando] = useState(false), [privado, setPrivado] = useState(false), [olvido, setOlvido] = useState(false);
  useFranja();
  useTitulo(`Entrar a ${MARCA}`);
  useEffect(() => { pareceModoPrivado().then(setPrivado); reconectar(); }, []);
  if (sesion.cual === "adentro") return <Navigate to={volver} replace />;
  if (sesion.cual === "cargando") return <Cargando />;

  async function entrar(e: FormEvent) {
    e.preventDefault();
    if (entrando) return;
    if (!mail.trim() || !clave) return setError("Poné tu mail y tu contraseña.");
    setEntrando(true); setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: mail.trim().toLowerCase(), password: clave });
    if (!error) return recordar(MAIL, mail.trim());
    setEntrando(false);
    setError(error.code === "invalid_credentials" ? "El mail o la contraseña no coinciden." : error.code === "over_request_rate_limit" ? "Probaste muchas veces. Esperá unos minutos." : error.status ? "No se pudo entrar. Probá de nuevo en un rato." : "No hay conexión. Fijate si tenés señal.");
  }
  return (
    <main className="lg:grid lg:min-h-dvh lg:grid-cols-2">
      <div className="relative flex min-h-[46svh] flex-col px-6 pt-5 max-[350px]:px-4 lg:sticky lg:top-0 lg:h-dvh lg:p-10">
        <Portada fundido="64%" /><span className="absolute inset-y-0 right-0 w-44 bg-linear-to-r from-transparent to-fondo max-lg:hidden" />
        <Link to="/peluqueros" className="relative inline-flex min-h-12 items-center self-start"><Marca className="lg:text-[2.6rem]" /></Link>
        <h1 className="titulo relative mt-auto animate-aparecer pt-32 text-[min(4.8rem,19vw)] leading-[0.9] lg:text-[min(8rem,9vw)]">Entrá a <br />tu panel</h1>
      </div>
      <div className="mx-auto w-full max-w-[30rem] animate-aparecer px-6 pb-12 pt-7 [animation-delay:0.1s] max-[350px]:px-4 lg:self-center">
        <form onSubmit={entrar} noValidate className="space-y-2.5">
          <Campo etiqueta="Mail" type="email" name="email" inputMode="email" autoComplete="username" autoCapitalize="none" value={mail} onChange={(e) => { setMail(e.target.value); setError(null); }} />
          <Campo etiqueta="Contraseña" type={ver ? "text" : "password"} name="password" autoComplete="current-password" autoCapitalize="none" value={clave} onChange={(e) => { setClave(e.target.value); setError(null); }} despues={<button type="button" onClick={() => setVer(!ver)} className={cx(ENLACE, "min-h-11 px-1")}>{ver ? "Ocultar" : "Ver"}</button>} />
          <MensajeError>{error}</MensajeError>
          <Boton type="submit" className="!mt-4 w-full" ocupado={entrando}>{entrando ? "Entrando" : "Entrar"}</Boton>
        </form>
        {privado && <p className="mt-6 rounded-canto bg-panel p-5 font-semibold text-ojo">Parece que estás en una pestaña privada: al cerrarla te va a pedir la contraseña otra vez. Abrí esta página en una pestaña común.</p>}
        <div className="mt-6">
          <button type="button" onClick={() => setOlvido(!olvido)} aria-expanded={olvido} className={cx(ENLACE, "min-h-12")}>Me olvidé la contraseña</button>
          {olvido && <Olvido />}
          <p className="flex flex-wrap items-center gap-x-2.5 text-suave">¿Todavía no tenés tu página? <Link to="/registro" className={cx(ENLACE, "inline-flex min-h-12 items-center text-tinta")}>Creala gratis</Link></p>
        </div>
      </div>
    </main>
  );
}

/** La contraseña nueva la pone quien administra Zenka: se muestra a dónde pedirla, si está cargado. */
function Olvido() {
  const [config, setConfig] = useState<Config | null>(null);
  useEffect(() => { cargarConfig().then(setConfig); }, []);
  if (!config) return <p className="pb-2 text-suave">Un segundo.</p>;
  const a = config.whatsapp ? enlaceWhatsapp(config.whatsapp, `Hola, me olvidé la contraseña de ${MARCA}.`) : config.instagram ? `https://instagram.com/${config.instagram}` : null;
  return <p className="pb-2">{a ? <><a href={a} target="_blank" rel="noreferrer" className={ENLACE}>Escribinos</a> y te ponemos una nueva.</> : "Pedile una nueva a quien te armó la cuenta."}</p>;
}
