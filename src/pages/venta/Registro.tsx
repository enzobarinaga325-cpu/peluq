import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronLeft, ExternalLink, Share2 } from "lucide-react";
import { Boton, Campo, Cargando, ENLACE, Elegir, MensajeError, cx, estiloBoton } from "@/components/ui";
import { Marca } from "@/components/Marca";
import { Nombre } from "@/components/Nombre";
import { Poste } from "@/components/Poste";
import { mandarLink } from "@/lib/compartir";
import { cuentas } from "@/lib/cuentas";
import { NoSePudo, dato, mensajeDe } from "@/lib/datos";
import { enlaceDe, minutos, plata } from "@/lib/formato";
import { guardarBarbero } from "@/lib/fotos";
import { cargarConfig, type Config } from "@/lib/publico";
import { recordar } from "@/lib/recuerdo";
import { useSesion } from "@/lib/sesion";
import { supabase } from "@/lib/supabase";
import { celular } from "@/lib/telefono";
import { DIAS, SEMANA, ahora, fechaLarga, mayuscula, sumarDias } from "@/lib/tiempo";
import { FRANJA_DE_SIEMPRE, useFranja } from "@/lib/franja";
import { useTitulo } from "@/lib/useTitulo";
import { MARCA } from "@/lib/marca";
import type { Empezado } from "./Venta";
import { Telefono } from "./Telefono";

const DURACIONES = [20, 30, 40, 45, 50, 60, 75, 90, 120];
const PASOS = ["Tu peluquería", "Tu corte y tus días", "Tu cuenta"];
type Datos = { nombre: string; telefono: string; servicio: string; precio: string; minutos: number; dias: number[]; desde: string; hasta: string; mail: string };
const VACIO: Datos = { nombre: "", telefono: "", servicio: "Corte", precio: "", minutos: 45, dias: [2, 3, 4, 5, 6], desde: "09:00", hasta: "20:00", mail: "" };
/** Si se cierra o se recarga a mitad de camino, sigue donde estaba. La contraseña no se guarda. */
const BORRADOR = "alta";
const borrador = (): Partial<Datos> & { color?: string } => { try { return JSON.parse(sessionStorage.getItem(BORRADOR) ?? "{}"); } catch { return {}; } };
type Errores = Partial<Record<keyof Datos | "clave" | "envio", string>>;

export function Registro() {
  useTitulo(`Crear mi página en ${MARCA}`);
  const sesion = useSesion();
  const viene = useLocation().state as Partial<Empezado> | null;
  const [guardado] = useState(borrador);
  const color = viene?.color ?? guardado.color ?? FRANJA_DE_SIEMPRE;
  useFranja({ color });
  const [d, setD] = useState<Datos>({ ...VACIO, ...guardado, ...(viene?.nombre ? { nombre: viene.nombre } : {}) });
  const [paso, setPaso] = useState(0), [clave, setClave] = useState(""), [ver, setVer] = useState(false), [web, setWeb] = useState("");
  const [errores, setErrores] = useState<Errores>({}), [ocupado, setOcupado] = useState(false), [listo, setListo] = useState<string | null>(null);
  const [config, setConfig] = useState<Config | null>(null);
  useEffect(() => { cargarConfig().then(setConfig); }, []);
  const titulo = useRef<HTMLHeadingElement>(null), forma = useRef<HTMLFormElement>(null);
  useEffect(() => { try { sessionStorage.setItem(BORRADOR, JSON.stringify({ ...d, color })); } catch { /* nada */ } }, [d, color]);
  const poner = <K extends keyof Datos>(k: K, v: Datos[K]) => { setD((x) => ({ ...x, [k]: v })); setErrores({}); };
  const ir = (n: number) => { setPaso(n); setErrores({}); window.scrollTo(0, 0); requestAnimationFrame(() => titulo.current?.focus({ preventScroll: true })); };

  if (listo) return <Hecho slug={listo} nombre={d.nombre} />;
  if (sesion.cual === "cargando") return <Cargando />;
  if (sesion.cual === "adentro" && !ocupado) {
    return (
      <main className="mx-auto max-w-[30rem] px-6 pt-5 max-[350px]:px-4">
        <Marca /><h1 className="titulo mt-10 text-[3.25rem]">Ya tenés una cuenta abierta</h1><p className="mt-4 text-suave [overflow-wrap:anywhere]">Entraste como {sesion.mail}. Para crear otra página, primero salí desde Ajustes, Mi cuenta.</p>
        <Link to="/panel" className={cx(estiloBoton(), "mt-7 w-full")}>Ir a mi panel</Link>
      </main>
    );
  }

  const tel = celular(d.telefono), precio = Number(d.precio.replace(/\D/g, "")) || 0;
  const revisar = (): Errores => {
    if (paso === 0) return { nombre: d.nombre.trim().length < 2 ? "Poné el nombre." : undefined, telefono: tel ? undefined : d.telefono.trim() ? "Ese número no está completo. Ponelo con característica, sin 0 ni 15." : "Poné tu WhatsApp, así tus clientes te pueden escribir." };
    if (paso === 1) return { servicio: d.servicio.trim() ? undefined : "¿Cómo se llama? Por ejemplo, Corte.", precio: precio ? undefined : "Poné cuánto sale.", dias: d.dias.length ? undefined : "Elegí al menos un día.", desde: d.desde && d.hasta && d.desde < d.hasta ? undefined : "La hora de cierre tiene que ser después de la de apertura." };
    return { mail: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.mail.trim()) ? undefined : "Ese mail no parece completo.", clave: clave.length < 8 ? "Tiene que tener 8 letras o números, o más." : undefined };
  };

  async function seguir(e: FormEvent) {
    e.preventDefault();
    if (ocupado) return;
    const mal = revisar();
    setErrores(mal);
    if (Object.values(mal).some(Boolean)) return requestAnimationFrame(() => forma.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    if (paso < 2) return ir(paso + 1);
    setOcupado(true);
    const mail = d.mail.trim().toLowerCase();
    try {
      try { await cuentas({ accion: "alta", nombre: d.nombre, telefono: tel, servicio: d.servicio, precio, minutos: d.minutos, dias: d.dias, desde: d.desde, hasta: d.hasta, mail, clave, web }); }
      // Puede que la cuenta se haya creado en un intento que se cortó: si la contraseña es la misma, entra igual.
      catch (x) { if (!(x instanceof NoSePudo) || x.codigo !== "mail_usado") throw x; if ((await supabase.auth.signInWithPassword({ email: mail, password: clave })).error) throw x; }
      const { data, error } = await supabase.auth.signInWithPassword({ email: mail, password: clave });
      recordar("mail", mail);
      if (error || !data.user) throw new NoSePudo("Tu página ya está creada, pero no pudimos entrar. Entrá con tu mail y tu contraseña.", "entrar");
      const [mia] = await dato(supabase.from("employees").select("id, slug").order("created_at").limit(1));
      if (color !== FRANJA_DE_SIEMPRE) await guardarBarbero(mia.id, { color }).catch(() => {});
      sessionStorage.removeItem(BORRADOR);
      window.scrollTo(0, 0);
      setListo(mia.slug);
    } catch (x) {
      const codigo = x instanceof NoSePudo ? x.codigo : "";
      if (codigo === "nombre" || codigo === "telefono") setPaso(0); else if (["servicio", "dias", "horario"].includes(codigo)) setPaso(1);
      setErrores({ [codigo === "mail_usado" ? "mail" : codigo === "horario" ? "desde" : codigo in { ...VACIO, clave: 1 } ? codigo : "envio"]: mensajeDe(x) });
    }
    setOcupado(false);
  }

  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-2">
      <div className="relative hidden items-center justify-center bg-panel lg:flex"><Telefono nombre={d.nombre.trim() || "Tu peluquería"} servicio={d.servicio} precio={precio || undefined} minutos={d.minutos} className="sticky top-8" /></div>
      <main className="mx-auto w-full max-w-[30rem] px-6 pb-12 pt-5 max-[350px]:px-4 lg:self-center">
        <div className="flex items-center justify-between"><Link to="/peluqueros" className="inline-flex min-h-12 items-center"><Marca /></Link><Link to="/ingresar" className="-mr-3 inline-flex min-h-12 items-center px-3 font-semibold underline-offset-[6px] hover:underline">Ya tengo cuenta</Link></div>
        <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-realce" aria-hidden="true"><div className="franjas h-full rounded-full transition-[width] duration-500" style={{ width: `${((paso + 1) / PASOS.length) * 100}%` }} /></div>
        <p className="mt-7 text-suave">Paso {paso + 1} de 3</p>
        <h1 ref={titulo} tabIndex={-1} className="titulo mt-1.5 text-[min(3.25rem,13.3vw)] outline-none">{PASOS[paso]}</h1>

        <form ref={forma} onSubmit={seguir} noValidate key={paso} className="mt-6 animate-aparecer space-y-2.5">
          {paso === 0 && (
            <>
              <Campo etiqueta="Nombre" name="organization" autoComplete="organization" autoCapitalize="words" maxLength={60} enterKeyHint="next" value={d.nombre} error={errores.nombre} ayuda={enlaceDe(d.nombre).length > 2 ? <>Tu página va a ser <span className="text-tinta [overflow-wrap:anywhere]">{location.host}/{enlaceDe(d.nombre)}</span></> : "Como te conocen tus clientes."} onChange={(e) => poner("nombre", e.target.value)} />
              <Campo etiqueta="Tu WhatsApp" name="tel" type="tel" inputMode="tel" autoComplete="tel" maxLength={25} enterKeyHint="done" value={d.telefono} error={errores.telefono} ayuda="Para que tus clientes te puedan escribir." onChange={(e) => poner("telefono", e.target.value)} />
            </>
          )}
          {paso === 1 && (
            <>
              <Campo etiqueta="Lo que más hacés" autoCapitalize="sentences" maxLength={60} autoComplete="off" value={d.servicio} error={errores.servicio} ayuda="Los demás servicios los agregás después." onChange={(e) => poner("servicio", e.target.value)} />
              <div className="grid grid-cols-2 items-start gap-2.5 pt-1">
                <Campo etiqueta="Precio" inputMode="numeric" autoComplete="off" placeholder="$" value={d.precio} error={errores.precio} onChange={(e) => { const n = e.target.value.replace(/\D/g, "").slice(0, 8); poner("precio", n ? `$${Number(n).toLocaleString("es-AR")}` : ""); }} />
                <Elegir etiqueta="Cuánto tarda" value={d.minutos} onChange={(e) => poner("minutos", Number(e.target.value))}>{DURACIONES.map((n) => <option key={n} value={n}>{minutos(n)}</option>)}</Elegir>
              </div>
              <fieldset className="py-3">
                <legend className="text-suave">Qué días atendés</legend>
                <div className="mt-2.5 grid grid-cols-7 gap-1.5">
                  {SEMANA.map((n) => { const on = d.dias.includes(n); return <button key={n} type="button" role="checkbox" aria-checked={on} aria-label={DIAS[n]} onClick={() => poner("dias", on ? d.dias.filter((x) => x !== n) : [...d.dias, n].sort())} className={cx("min-h-14 rounded-campo text-[15px] transition-colors", on ? "bg-tinta font-bold text-fondo" : "bg-panel font-semibold text-suave")}>{mayuscula(DIAS[n]).slice(0, 3)}</button>; })}
                </div>
                {errores.dias && <p role="alert" className="mt-2 text-[15px] font-semibold text-mal">{errores.dias}</p>}
              </fieldset>
              <div>
                <div className="grid grid-cols-2 gap-2.5"><Campo grande etiqueta="Abrís" type="time" step={300} value={d.desde} aria-label="Hora en que abrís" onChange={(e) => poner("desde", e.target.value)} /><Campo grande etiqueta="Cerrás" type="time" step={300} value={d.hasta} aria-label="Hora en que cerrás" onChange={(e) => poner("hasta", e.target.value)} /></div>
                <p className={cx("mt-2 text-[15px]", errores.desde ? "font-semibold text-mal" : "text-suave")}>{errores.desde ?? "Si cortás al mediodía o un día es distinto, lo ajustás después."}</p>
              </div>
            </>
          )}
          {paso === 2 && (
            <>
              <Campo etiqueta="Tu mail" name="email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" value={d.mail} error={errores.mail} onChange={(e) => poner("mail", e.target.value)} />
              <Campo etiqueta="Una contraseña" name="new-password" type={ver ? "text" : "password"} autoComplete="new-password" autoCapitalize="none" maxLength={72} value={clave} error={errores.clave} ayuda="8 letras o números, o más. Con esto entrás a tu panel." onChange={(e) => { setClave(e.target.value); setErrores({}); }} despues={<button type="button" onClick={() => setVer(!ver)} className={cx(ENLACE, "min-h-11 px-1")}>{ver ? "Ocultar" : "Ver"}</button>} />
              <input type="text" name="web" tabIndex={-1} autoComplete="off" aria-hidden="true" value={web} onChange={(e) => setWeb(e.target.value)} className="absolute -left-[999rem] size-px opacity-0" />
              {errores.mail?.includes("ya tiene") && <Link to="/ingresar" className={estiloBoton("texto")}>Entrar con ese mail</Link>}
            </>
          )}
          <MensajeError>{errores.envio}</MensajeError>
          <div className="flex gap-2.5 pt-3">
            {paso > 0 && <Boton v="gris" className="px-5" aria-label="Volver al paso anterior" disabled={ocupado} onClick={() => ir(paso - 1)}><ChevronLeft className="size-6" aria-hidden="true" /></Boton>}
            <Boton type="submit" className="flex-1" ocupado={ocupado}>{paso < 2 ? "Seguir" : ocupado ? "Creando tu página" : "Crear mi página"}</Boton>
          </div>
          {paso === 2 && <p className="pt-1.5 text-suave">Un mes gratis, sin tarjeta. {config?.precio ? `Después son ${plata(config.precio)} por mes, solo si querés seguir.` : "No se cobra nada solo."}</p>}
        </form>
      </main>
    </div>
  );
}

/** La página ya existe: que la vea y la mande. */
function Hecho({ slug, nombre }: { slug: string; nombre: string }) {
  const [copiado, setCopiado] = useState(false);
  const url = `${location.origin}/${slug}`;
  return (
    <>
      <div className="franjas h-2.5" aria-hidden="true" />
      <main className="mx-auto max-w-[30rem] animate-aparecer px-6 pb-12 pt-11 max-[350px]:px-4">
        <h1 className="titulo text-[min(5rem,20vw)] leading-none">Tu página ya está</h1>
        <div className="blanca mt-8 flex items-end gap-4 rounded-[18px] p-5">
          <span className="min-w-0 flex-1"><Nombre como="p" texto={nombre} tope={64} alto={130} lugar={240} /><span className="mt-3 block font-semibold [overflow-wrap:anywhere]">{location.host}/{slug}</span></span>
          <Poste ancho={22} alto={84} gira />
        </div>
        <p className="mt-5 text-lg text-[#c9c9c9]">Mandales el link a tus clientes o ponelo en tu Instagram. Ya pueden sacar turno.</p>
        <div className="mt-6 space-y-2.5">
          <Boton className="w-full" onClick={async () => setCopiado((await mandarLink(url, `Sacá turno con ${nombre}`)) === "copiado")}><Share2 className="size-6" aria-hidden="true" /> {copiado ? "Link copiado" : "Mandar mi link"}</Boton>
          <a href={`/${slug}`} target="_blank" rel="noreferrer" className={cx(estiloBoton("gris"), "w-full")}><ExternalLink className="size-5.5" aria-hidden="true" /> Verla como un cliente</a>
          <Link to="/panel" className={cx(estiloBoton("gris"), "w-full")}>Entrar a mi panel</Link>
        </div>
        <p className="mt-6 text-suave">En Ajustes podés poner tu foto, tu logo y bajarte el cartel para el espejo. Tenés todo gratis hasta el {fechaLarga(sumarDias(ahora().hoy, 30))}.</p>
      </main>
    </>
  );
}
