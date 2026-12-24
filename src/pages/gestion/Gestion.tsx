import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { ChevronRight, Copy, ExternalLink, KeyRound, LayoutDashboard, LogOut, MessageCircle, Plus, Share2, type LucideIcon } from "lucide-react";
import { Avatar, Boton, Campo, Cargando, Falla, Hoja, MensajeError, cx, estiloBoton } from "@/components/ui";
import { Avisos, avisar } from "@/components/Avisos";
import { CambiarClave } from "@/components/CambiarClave";
import { Marca } from "@/components/Marca";
import { copiar, mandarLink } from "@/lib/compartir";
import { cuentas } from "@/lib/cuentas";
import { cambio, consultas, dato, falta, mensajeDe, usePerfil } from "@/lib/datos";
import { cuantos, plano } from "@/lib/formato";
import { reconectar, salir, useSesion } from "@/lib/sesion";
import { mirar } from "@/lib/soporte";
import { supabase } from "@/lib/supabase";
import { celular, enlaceWhatsapp, telefonoLindo } from "@/lib/telefono";
import { ahora, diasEntre, fechaLarga, haceCuanto, sumarDias } from "@/lib/tiempo";
import { useFranja } from "@/lib/franja";
import { useTitulo } from "@/lib/useTitulo";
import { MARCA } from "@/lib/marca";
import type { Barbero, Plan } from "@/lib/types";

/** Quien administra Zenka: qué peluqueros hay y cómo va el plan de cada uno. Nunca mezcla sus agendas. */
export function Gestion() {
  useTitulo(`${MARCA}: tus peluqueros`);
  useFranja();
  return <QueryClientProvider client={consultas}><Puerta /></QueryClientProvider>;
}

function Puerta() {
  const sesion = useSesion();
  const perfil = usePerfil(sesion.cual === "adentro" ? sesion.uid : null);
  if (sesion.cual === "afuera") return <Navigate to="/ingresar" replace state={{ volver: "/gestion" }} />;
  if (sesion.cual === "sin-señal") return <Falla titulo="No hay conexión" probar={reconectar}>Tu cuenta sigue abierta. Apenas vuelva la señal, entrás.</Falla>;
  if (sesion.cual === "cargando" || perfil.isPending) return <Cargando />;
  if (perfil.isError) return <Falla titulo="No hay conexión" probar={() => perfil.refetch()}>Fijate si tenés señal.</Falla>;
  if (perfil.data?.role !== "owner") return <Navigate to="/panel" replace />;
  return <Lista mail={sesion.cual === "adentro" ? sesion.mail : ""} />;
}

type Uso = { employee_id: string; mail: string | null; entro: string | null; turnos_30: number; web_30: number; por_venir: number; ultimo: string | null };
type Fila = { b: Barbero; plan: Plan | null; uso: Uso | null };
const useLista = () => useQuery({
  queryKey: ["gestion"], refetchInterval: 5 * 60_000,
  queryFn: async () => {
    const sinEso = <T,>(p: Promise<T[]>) => p.catch((e) => { if (falta(e)) return null; throw e; });
    const [barberos, planes, usos, config] = await Promise.all([
      dato<Barbero[]>(supabase.from("employees").select("*").order("created_at", { ascending: false })),
      sinEso(dato<Plan[]>(supabase.from("plans").select("*"))),
      sinEso(dato<Uso[]>(supabase.rpc("resumen_gestion"))),
      sinEso(dato<{ key: string; value: string }[]>(supabase.from("app_config").select("key, value"))),
    ]);
    return { conPlanes: planes !== null, config, filas: barberos.map((b): Fila => ({ b, plan: planes?.find((p) => p.employee_id === b.id) ?? null, uso: usos?.find((u) => u.employee_id === b.id) ?? null })) };
  },
});
const refrescar = () => consultas.invalidateQueries({ queryKey: ["gestion"] });

type Estado = "prueba" | "vencida" | "al-dia" | "pausa";
const estadoDe = ({ plan }: Fila, hoy: string): Estado => (plan?.status === "suspended" ? "pausa" : plan?.status === "trial" ? (plan.trial_ends_at && plan.trial_ends_at.slice(0, 10) < hoy ? "vencida" : "prueba") : "al-dia");
function textoPlan(f: Fila, hoy: string): string {
  const e = estadoDe(f, hoy);
  if (e === "al-dia") return "Al día";
  if (e === "pausa") return "En pausa";
  const n = f.plan?.trial_ends_at ? diasEntre(hoy, f.plan.trial_ends_at.slice(0, 10)) : null;
  if (e === "vencida") return `Se le terminó la prueba ${haceCuanto(f.plan!.trial_ends_at!.slice(0, 10), hoy)}`;
  return n === null ? "En prueba" : n === 0 ? "Hoy termina la prueba" : n === 1 ? "Le queda 1 día de prueba" : `Le quedan ${n} días de prueba`;
}
const FILTROS: [Estado | "todos", string][] = [["todos", "Todos"], ["vencida", "Prueba terminada"], ["prueba", "En prueba"], ["al-dia", "Al día"], ["pausa", "En pausa"]];
const fechaDe = (iso: string) => ahora(new Date(iso)).hoy;

function Lista({ mail }: { mail: string }) {
  const { data, isError, refetch } = useLista();
  const { hoy } = ahora();
  const [filtro, setFiltro] = useState<Estado | "todos">("todos"), [buscar, setBuscar] = useState(""), [abierto, setAbierto] = useState<string | null>(null), [nuevo, setNuevo] = useState(false);
  const cuantosHay = useMemo(() => { const c: Partial<Record<Estado, number>> = {}; for (const f of data?.filas ?? []) { const e = estadoDe(f, hoy); c[e] = (c[e] ?? 0) + 1; } return c; }, [data, hoy]);
  if (!data) return isError ? <Falla titulo="No hay conexión" probar={() => refetch()}>No pudimos traer la lista.</Falla> : <Cargando />;
  const filas = data.filas.filter((f) => (filtro === "todos" || estadoDe(f, hoy) === filtro) && plano(`${f.b.name} ${f.b.slug} ${f.uso?.mail ?? ""}`).includes(plano(buscar)));
  const fila = data.filas.find((f) => f.b.id === abierto) ?? null;
  return (
    <div className="mx-auto max-w-3xl px-6 pb-16 max-[350px]:px-4 lg:px-8">
      <header className="flex items-center justify-between pt-5"><Marca /><button type="button" onClick={salir} className="-mr-3 inline-flex min-h-12 items-center gap-2.5 px-3 font-semibold underline-offset-[6px] hover:underline"><LogOut className="size-5.5" aria-hidden="true" /> Salir</button></header>
      <main>
        <div className="mt-9 flex flex-wrap items-end justify-between gap-5">
          <div className="min-w-0"><h1 className="titulo text-[min(3.25rem,13.3vw)] lg:text-[4rem]">Tus peluqueros</h1><p className="mt-2 text-suave [overflow-wrap:anywhere]">{mail}</p></div>
          {data.conPlanes && <Boton className="w-full sm:w-auto" onClick={() => setNuevo(true)}><Plus className="size-6" strokeWidth={2.6} aria-hidden="true" /> Agregar uno</Boton>}
        </div>
        {!data.conPlanes && <p className="mt-6 rounded-canto bg-panel p-5 font-semibold text-ojo">Falta correr la mejora de la base (supabase_zenka.sql). Hasta entonces no se ven los planes ni se pueden agregar peluqueros.</p>}
        {data.filas.length > 8 && <Campo className="mt-6" etiqueta="Buscar" type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} />}
        {data.conPlanes && data.filas.length > 1 && (
          <div role="group" aria-label="Mostrar" className="-mx-6 mt-6 flex gap-2 overflow-x-auto px-6 [scrollbar-width:none] max-[350px]:-mx-4 max-[350px]:px-4">
            {FILTROS.filter(([k]) => k === "todos" || cuantosHay[k]).map(([k, texto]) => <button key={k} type="button" aria-pressed={k === filtro} onClick={() => setFiltro(k)} className={cx("min-h-12 shrink-0 rounded-campo px-4.5 font-semibold transition-colors", k === filtro ? "bg-tinta text-fondo" : "bg-panel hover:bg-realce")}>{texto} <span>{k === "todos" ? data.filas.length : cuantosHay[k]}</span></button>)}
          </div>
        )}
        <ul className="lista mt-3">
          {filas.map((f) => {
            const e = estadoDe(f, hoy), entro = f.uso?.entro ? haceCuanto(fechaDe(f.uso.entro), hoy) : null;
            return (
              <li key={f.b.id}><button type="button" onClick={() => setAbierto(f.b.id)} className="group flex w-full items-center gap-4 py-4.5 text-left">
                <Avatar nombre={f.b.name} url={f.b.logo_url} className="size-14" />
                <span className="min-w-0 flex-1 leading-snug"><span className="titulo mb-1 block text-[1.6rem] [overflow-wrap:anywhere]">{f.b.name}</span>
                  {data.conPlanes && <span className={cx("block font-semibold", e === "vencida" ? "text-ojo" : e === "pausa" ? "text-mal" : e === "al-dia" ? "text-bien" : "")}>{textoPlan(f, hoy)}</span>}
                  {f.uso && <span className="block text-[15px] text-suave">{f.uso.turnos_30 ? `${cuantos(Number(f.uso.turnos_30), "turno", "turnos")} en 30 días` : "Todavía sin turnos"}{entro ? `. Entró ${entro}` : ". Nunca entró"}</span>}</span>
                <ChevronRight className="size-5.5 shrink-0 text-suave group-hover:text-tinta" aria-hidden="true" />
              </button></li>
            );
          })}
          {!filas.length && <li className="py-6 text-suave">{data.filas.length ? "Ninguno con eso." : "Todavía no hay peluqueros. Agregá el primero o pasale el link de Zenka."}</li>}
        </ul>
        {data.config && <Contacto key={JSON.stringify(data.config)} config={data.config} />}
        <section className="mt-14"><h2 className="titulo text-[2.1rem]">Para conseguir más</h2><p className="mt-1.5 text-suave">Este es el link donde un peluquero ve cómo funciona y se arma su página solo.</p><Enlace url={`${location.origin}/peluqueros`} titulo={`${MARCA}: turnos para peluquerías`} /></section>
        <section className="mt-14 grid gap-4"><h2 className="titulo text-[2.1rem]">Tu cuenta</h2><CambiarClave /></section>
      </main>
      <Hoja abierta={!!fila} cerrar={() => setAbierto(null)} titulo={fila?.b.name ?? ""}>{fila && <Uno key={fila.b.id} f={fila} hoy={hoy} />}</Hoja>
      <Hoja abierta={nuevo} cerrar={() => setNuevo(false)} titulo="Agregar un peluquero"><Nuevo /></Hoja>
      <Avisos />
    </div>
  );
}

function Enlace({ url, titulo }: { url: string; titulo: string }) {
  return <button type="button" onClick={async () => { if ((await mandarLink(url, titulo)) === "copiado") avisar("Link copiado."); }} className="mt-4 flex min-h-16 w-full items-center gap-3 rounded-canto bg-campo px-4.5 text-left font-semibold transition-colors hover:bg-realce"><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{url.replace(/^https?:\/\//, "")}</span><Share2 className="size-6 shrink-0" aria-hidden="true" /></button>;
}

const RENGLON = "flex min-h-15 w-full items-center gap-4 text-left font-semibold underline-offset-4 hover:underline disabled:opacity-45";
const Renglon = ({ icono: Icono, hacer, children }: { icono: LucideIcon; hacer: () => void; children: ReactNode }) => <button type="button" onClick={hacer} className={RENGLON}><Icono className="size-6 shrink-0" aria-hidden="true" /> {children}</button>;

function Uno({ f, hoy }: { f: Fila; hoy: string }) {
  const { b, plan, uso } = f;
  const nav = useNavigate();
  const [ocupado, setOcupado] = useState(false), [pausar, setPausar] = useState(false), [clave, setClave] = useState<string | null>(null);
  const estado = estadoDe(f, hoy), tel = celular(b.phone);
  const guardar = async (datos: Partial<Plan>, texto: string) => {
    setOcupado(true);
    try { await cambio(supabase.from("plans").upsert({ employee_id: b.id, ...datos }).select("employee_id")); await refrescar(); avisar(texto); setPausar(false); } catch (e) { avisar(mensajeDe(e), { mal: true }); }
    setOcupado(false);
  };
  // Se suman desde hoy si la prueba ya se terminó, o desde donde terminaba si todavía corre.
  const hasta = plan?.trial_ends_at?.slice(0, 10), masDias = sumarDias(hasta && hasta > hoy ? hasta : hoy, 15);
  const nuevaClave = async () => {
    const letras = "abcdefghjkmnpqrstuvwxyz23456789", azar = Array.from(crypto.getRandomValues(new Uint32Array(10)), (n) => letras[n % letras.length]).join("");
    setOcupado(true);
    try { await cuentas({ accion: "clave", employee_id: b.id, clave: azar }); setClave(azar); } catch (e) { avisar(mensajeDe(e), { mal: true }); }
    setOcupado(false);
  };
  return (
    <div className="space-y-6">
      <div className="text-suave">
        {plan && <p className={cx("text-lg font-semibold", estado === "vencida" ? "text-ojo" : estado === "pausa" ? "text-mal" : estado === "al-dia" ? "text-bien" : "text-tinta")}>{textoPlan(f, hoy)}</p>}
        <p>Se anotó el {fechaLarga(fechaDe(b.created_at))}.</p>
        {uso && (Number(uso.turnos_30) || Number(uso.por_venir) ? <p>{cuantos(Number(uso.turnos_30), "turno", "turnos")} en los últimos 30 días, {Number(uso.web_30)} por la página. {Number(uso.por_venir)} por venir.</p> : <p>Todavía sin turnos.</p>)}
        {uso?.mail && <p className="[overflow-wrap:anywhere]">{uso.mail}</p>}
      </div>
      {plan && (pausar ? (
        <div className="space-y-4"><p className="font-semibold">Los clientes no van a poder sacar turno por la página. Su agenda y sus turnos quedan guardados, y puede seguir entrando a su panel.</p><div className="grid grid-cols-2 gap-2.5"><Boton v="gris" onClick={() => setPausar(false)}>Volver</Boton><Boton v="peligro" ocupado={ocupado} onClick={() => guardar({ status: "suspended" }, `Pausaste la página de ${b.name}.`)}>Pausar</Boton></div></div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {estado !== "al-dia" && <Boton ocupado={ocupado} onClick={() => guardar({ status: "active", trial_ends_at: null }, `${b.name} quedó al día.`)}>Ya me pagó</Boton>}
          {estado !== "al-dia" && <Boton v="gris" ocupado={ocupado} onClick={() => guardar({ status: "trial", trial_ends_at: masDias }, `Tiene hasta el ${fechaLarga(masDias)}.`)}>Darle 15 días más</Boton>}
          {estado !== "pausa" && <Boton v="gris" className="sm:col-span-2" onClick={() => setPausar(true)}>Pausar su página</Boton>}
        </div>
      ))}
      {clave && <Entrada mail={uso?.mail ?? ""} clave={clave} nombre={b.name} tel={tel} />}
      <div className="lista">
        <a href={`/${b.slug}`} target="_blank" rel="noreferrer" className={RENGLON}><ExternalLink className="size-6 shrink-0" aria-hidden="true" /> Ver su página</a>
        <Renglon icono={LayoutDashboard} hacer={() => { mirar({ id: b.id, nombre: b.name }); nav("/panel"); }}>Abrir su panel para darle una mano</Renglon>
        {tel && <a href={enlaceWhatsapp(tel)} target="_blank" rel="noreferrer" className={RENGLON}><MessageCircle className="size-6 shrink-0" aria-hidden="true" /> Escribirle ({telefonoLindo(tel)})</a>}
        {plan && <button type="button" disabled={ocupado} onClick={nuevaClave} className={RENGLON}><KeyRound className="size-6 shrink-0" aria-hidden="true" /> Se olvidó la contraseña: darle otra</button>}
      </div>
    </div>
  );
}

/** Los datos para entrar, listos para mandárselos. Se muestran una sola vez. */
function Entrada({ mail, clave, nombre, tel }: { mail: string; clave: string; nombre: string; tel: string | null }) {
  const texto = `${nombre}, para entrar a tu panel: ${location.origin}/ingresar\nMail: ${mail}\nContraseña: ${clave}\nDespués la cambiás en Ajustes, Mi cuenta.`;
  return (
    <div className="blanca rounded-[18px] p-5">
      <p className="leading-snug text-suave">Contraseña nueva. Pasásela ahora, que no se vuelve a mostrar.</p>
      <p className="mt-2 text-[1.7rem] font-bold tracking-wide">{clave}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {tel && <a href={enlaceWhatsapp(tel, texto)} target="_blank" rel="noreferrer" className={estiloBoton("lleno", true)}><MessageCircle className="size-5.5" aria-hidden="true" /> Mandársela</a>}
        <Boton v="gris" chico onClick={async () => { if (await copiar(texto)) avisar("Copiado."); }}><Copy className="size-5.5" aria-hidden="true" /> Copiar</Boton>
      </div>
    </div>
  );
}

function Nuevo() {
  const [d, setD] = useState({ nombre: "", telefono: "", mail: "", precio: "" }), [error, setError] = useState<string | null>(null), [ocupado, setOcupado] = useState(false);
  const [hecho, setHecho] = useState<{ slug: string; clave: string } | null>(null);
  const poner = (k: keyof typeof d) => (e: { target: { value: string } }) => { setD({ ...d, [k]: e.target.value }); setError(null); };
  const tel = celular(d.telefono);
  async function crear(e: FormEvent) {
    e.preventDefault();
    const falta = d.nombre.trim().length < 2 ? "Falta el nombre." : d.telefono.trim() && !tel ? "Ese WhatsApp no está completo." : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.mail.trim()) ? "Falta el mail. Con eso entra a su panel." : null;
    setError(falta);
    if (falta || ocupado) return;
    setOcupado(true);
    const letras = "abcdefghjkmnpqrstuvwxyz23456789", clave = Array.from(crypto.getRandomValues(new Uint32Array(10)), (n) => letras[n % letras.length]).join("");
    try { const r = await cuentas<{ slug: string }>({ accion: "crear", nombre: d.nombre, telefono: tel ?? "", mail: d.mail, clave, servicio: "Corte", precio: Number(d.precio.replace(/\D/g, "")) || 0, minutos: 45 }); setHecho({ slug: r.slug, clave }); await refrescar(); } catch (x) { setError(mensajeDe(x)); }
    setOcupado(false);
  }
  if (hecho) return <div className="space-y-5"><p className="text-lg">Listo, {d.nombre.trim()} ya tiene su página y 30 días de prueba.</p><Enlace url={`${location.origin}/${hecho.slug}`} titulo={d.nombre} /><Entrada mail={d.mail.trim().toLowerCase()} clave={hecho.clave} nombre={d.nombre.trim()} tel={tel} /><p className="text-suave">Que revise en Ajustes sus servicios y horarios: arrancan de martes a sábado, de 9 a 20.</p></div>;
  return (
    <form onSubmit={crear} noValidate className="space-y-2.5">
      <Campo etiqueta="Nombre de la peluquería" autoCapitalize="words" autoComplete="off" maxLength={60} value={d.nombre} onChange={poner("nombre")} />
      <Campo etiqueta="Su WhatsApp" type="tel" inputMode="tel" autoComplete="off" maxLength={25} value={d.telefono} onChange={poner("telefono")} />
      <Campo etiqueta="Su mail" type="email" inputMode="email" autoCapitalize="none" autoComplete="off" value={d.mail} onChange={poner("mail")} />
      <Campo etiqueta="Cuánto cobra el corte" inputMode="numeric" autoComplete="off" placeholder="Si no sabés, dejalo vacío" value={d.precio} onChange={(e) => { const n = e.target.value.replace(/\D/g, "").slice(0, 8); setD({ ...d, precio: n ? `$${Number(n).toLocaleString("es-AR")}` : "" }); }} />
      <MensajeError>{error}</MensajeError>
      <Boton type="submit" className="!mt-5 w-full" ocupado={ocupado}>{ocupado ? "Creando" : "Crear su página"}</Boton>
    </form>
  );
}

/** Lo que muestra la página de venta: precio y a dónde escribir. */
function Contacto({ config }: { config: { key: string; value: string }[] }) {
  const de = (k: string) => config.find((c) => c.key === k)?.value ?? "";
  const antes = { precio_mensual: de("precio_mensual") ? `$${Number(de("precio_mensual")).toLocaleString("es-AR")}` : "", contacto_whatsapp: de("contacto_whatsapp") ? telefonoLindo(de("contacto_whatsapp")) : "", contacto_instagram: de("contacto_instagram") };
  const [d, setD] = useState(antes), [error, setError] = useState<string | null>(null), [ocupado, setOcupado] = useState(false);
  const distinto = (Object.keys(d) as (keyof typeof d)[]).some((k) => d[k] !== antes[k]);
  async function guardar(e: FormEvent) {
    e.preventDefault();
    const tel = d.contacto_whatsapp.trim() ? celular(d.contacto_whatsapp) : "", insta = d.contacto_instagram.trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "").replace(/^@/, "").split(/[/?]/)[0];
    if (tel === null) return setError("Ese WhatsApp no está completo.");
    setOcupado(true); setError(null);
    try { await dato(supabase.from("app_config").upsert([{ key: "precio_mensual", value: d.precio_mensual.replace(/\D/g, "") }, { key: "contacto_whatsapp", value: tel }, { key: "contacto_instagram", value: insta }])); await refrescar(); avisar("Guardado. Ya se ve en la página de venta."); } catch (x) { setError(mensajeDe(x)); }
    setOcupado(false);
  }
  return (
    <section className="mt-14">
      <h2 className="titulo text-[2.1rem]">Precio y contacto</h2>
      <p className="mt-1.5 text-suave">Es lo que ve un peluquero en la página de venta. Lo que dejes vacío no aparece.</p>
      <form onSubmit={guardar} noValidate className="mt-4 space-y-2.5">
        <Campo etiqueta="Precio por mes" inputMode="numeric" autoComplete="off" placeholder="$" value={d.precio_mensual} onChange={(e) => { const n = e.target.value.replace(/\D/g, "").slice(0, 8); setD({ ...d, precio_mensual: n ? `$${Number(n).toLocaleString("es-AR")}` : "" }); }} />
        <Campo etiqueta="WhatsApp" type="tel" inputMode="tel" autoComplete="off" value={d.contacto_whatsapp} onChange={(e) => setD({ ...d, contacto_whatsapp: e.target.value })} />
        <Campo etiqueta="Instagram" autoCapitalize="none" autoComplete="off" placeholder="tu.usuario" value={d.contacto_instagram} onChange={(e) => setD({ ...d, contacto_instagram: e.target.value })} />
        <MensajeError>{error}</MensajeError>
        <Boton type="submit" className="!mt-5 w-full" disabled={!distinto} ocupado={ocupado}>{ocupado ? "Guardando" : "Guardar"}</Boton>
      </form>
    </section>
  );
}
