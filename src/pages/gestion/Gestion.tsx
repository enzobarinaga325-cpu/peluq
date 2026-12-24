import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { ChevronRight, CirclePause, Copy, CreditCard, ExternalLink, Gift, KeyRound, LayoutDashboard, LogOut, MessageCircle, Plus, Share2, type LucideIcon } from "lucide-react";
import { Avatar, Boton, Campo, Cargando, Falla, Hoja, MensajeError, cx, estiloBoton } from "@/components/ui";
import { Avisos, avisar } from "@/components/Avisos";
import { CambiarClave } from "@/components/CambiarClave";
import { Marca } from "@/components/Marca";
import { copiar, mandarLink } from "@/lib/compartir";
import { cuentas, suscripcion } from "@/lib/cuentas";
import { consultas, dato, falta, mensajeDe, usePerfil } from "@/lib/datos";
import { cuantos, plano, plata } from "@/lib/formato";
import { estadoDe, type Como, type Estado } from "@/lib/plan";
import { reconectar, salir, useSesion } from "@/lib/sesion";
import { mirar } from "@/lib/soporte";
import { supabase } from "@/lib/supabase";
import { celular, enlaceWhatsapp, telefonoLindo } from "@/lib/telefono";
import { ahora, fechaCorta, fechaLarga, haceCuanto } from "@/lib/tiempo";
import { useFranja } from "@/lib/franja";
import { useTitulo } from "@/lib/useTitulo";
import { MARCA } from "@/lib/marca";
import type { Barbero, Cobro, Plan } from "@/lib/types";
import { MercadoPago, problemaDe, useCobro } from "./MercadoPago";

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
type Fila = { b: Barbero; plan: Plan | null; uso: Uso | null; estado: Estado | null };
const useLista = () => useQuery({
  queryKey: ["gestion"], refetchInterval: 5 * 60_000,
  queryFn: async () => {
    const sinEso = <T,>(p: Promise<T[]>) => p.catch((e) => { if (falta(e)) return null; throw e; });
    const [barberos, planes, usos, config, cobros] = await Promise.all([
      dato<Barbero[]>(supabase.from("employees").select("*").order("created_at", { ascending: false })),
      sinEso(dato<Plan[]>(supabase.from("plans").select("*"))),
      sinEso(dato<Uso[]>(supabase.rpc("resumen_gestion"))),
      sinEso(dato<{ key: string; value: string }[]>(supabase.from("app_config").select("key, value"))),
      sinEso(dato<Cobro[]>(supabase.from("subscriptions").select("id, employee_id, status, amount, card_link, next_charge, last_charge, failing, created_at").order("created_at", { ascending: false }))),
    ]);
    const { hoy } = ahora();
    return {
      conPlanes: planes !== null, conCobros: cobros !== null, config, cobra: config?.find((c) => c.key === "mercado_pago")?.value === "si",
      filas: barberos.map((b): Fila => { const plan = planes?.find((p) => p.employee_id === b.id) ?? null; return { b, plan, uso: usos?.find((u) => u.employee_id === b.id) ?? null, estado: plan && estadoDe(plan, cobros?.filter((c) => c.employee_id === b.id) ?? [], hoy) }; }),
    };
  },
});
const refrescar = () => consultas.invalidateQueries({ queryKey: ["gestion"] });
/** Al abrir, le pregunta a Mercado Pago cómo van todos. Con una vez cada tanto alcanza: además lo hace solo todas las mañanas. */
let revisado = 0;
async function revisar() {
  if (Date.now() - revisado < 10 * 60_000) return;
  revisado = Date.now();
  try { await suscripcion({ accion: "todos" }); await refrescar(); } catch { /* se ve lo último que se supo */ }
}

/** Los grupos de la lista: lo que hay que mirar primero, primero. */
type Grupo = "debe" | "prueba" | "paga" | "gratis" | "pausa";
const GRUPO: Record<Como, Grupo> = { vencido: "debe", falla: "debe", prueba: "prueba", suscripto: "paga", pago: "paga", gratis: "gratis", pausa: "pausa" };
const COLOR: Record<Grupo, string> = { debe: "text-ojo", prueba: "text-tinta", paga: "text-bien", gratis: "text-bien", pausa: "text-mal" };
const FILTROS: [Grupo | "todos", string][] = [["todos", "Todos"], ["debe", "Sin pagar"], ["prueba", "Mes gratis"], ["paga", "Pagan"], ["gratis", "No pagan nunca"], ["pausa", "En pausa"]];
/** Cómo va su pago, dicho para quien administra. */
function textoDe({ como, cobro, hasta, quedan, eraGratis }: Estado, plan: Plan, hoy: string): string {
  if (como === "gratis") return "No paga nunca";
  if (como === "suscripto") return cobro!.next_charge && cobro!.next_charge >= hoy ? `Paga el ${fechaCorta(cobro!.next_charge)}` : "Paga todos los meses";
  if (como === "falla") return "No se le pudo cobrar";
  if (como === "pausa") return plan.pause_reason === "unpaid" ? "En pausa porque no pagó" : "En pausa";
  if (como === "pago") return `Pagó hasta el ${fechaCorta(hasta!)}`;
  if (como === "vencido") return `Se le terminó el mes${eraGratis ? " gratis" : ""} ${haceCuanto(hasta!, hoy)}`;
  return quedan === 0 ? "Hoy termina su mes gratis" : quedan === 1 ? "Le queda 1 día gratis" : `Le quedan ${quedan} días gratis`;
}
const fechaDe = (iso: string) => ahora(new Date(iso)).hoy;

function Lista({ mail }: { mail: string }) {
  const { data, isError, refetch } = useLista();
  const { hoy } = ahora();
  const [filtro, setFiltro] = useState<Grupo | "todos">("todos"), [buscar, setBuscar] = useState(""), [abierto, setAbierto] = useState<string | null>(null), [nuevo, setNuevo] = useState(false);
  const cuantosHay = useMemo(() => { const c: Partial<Record<Grupo, number>> = {}; for (const { estado: e } of data?.filas ?? []) if (e) c[GRUPO[e.como]] = (c[GRUPO[e.como]] ?? 0) + 1; return c; }, [data]);
  const cobra = data?.cobra ?? false, problema = problemaDe(useCobro(cobra).data);
  useEffect(() => { if (cobra) revisar(); }, [cobra]);
  if (!data) return isError ? <Falla titulo="No hay conexión" probar={() => refetch()}>No pudimos traer la lista.</Falla> : <Cargando />;
  const filas = data.filas.filter((f) => (filtro === "todos" || (f.estado && GRUPO[f.estado.como] === filtro)) && plano(`${f.b.name} ${f.b.slug} ${f.uso?.mail ?? ""}`).includes(plano(buscar)));
  const fila = data.filas.find((f) => f.b.id === abierto) ?? null, suscriptos = data.filas.flatMap((f) => (f.estado?.como === "suscripto" ? [Number(f.estado.cobro!.amount)] : []));
  return (
    <div className="mx-auto max-w-3xl px-6 pb-16 max-[350px]:px-4 lg:px-8">
      <header className="flex items-center justify-between pt-5"><Marca /><button type="button" onClick={salir} className="-mr-3 inline-flex min-h-12 items-center gap-2.5 px-3 font-semibold underline-offset-[6px] hover:underline"><LogOut className="size-5.5" aria-hidden="true" /> Salir</button></header>
      <main>
        <div className="mt-9 flex flex-wrap items-end justify-between gap-5">
          <div className="min-w-0"><h1 className="titulo text-[min(3.25rem,13.3vw)] lg:text-[4rem]">Tus peluqueros</h1><p className="mt-2 text-suave [overflow-wrap:anywhere]">{suscriptos.length ? `${cuantos(suscriptos.length, "paga", "pagan")}, ${plata(suscriptos.reduce((a, n) => a + n, 0))} por mes` : mail}</p></div>
          {data.conPlanes && <Boton className="w-full sm:w-auto" onClick={() => setNuevo(true)}><Plus className="size-6" strokeWidth={2.6} aria-hidden="true" /> Agregar uno</Boton>}
        </div>
        {!data.conPlanes && <p className="mt-6 rounded-canto bg-panel p-5 font-semibold text-ojo">Falta correr la mejora de la base (supabase_zenka.sql). Hasta entonces no se ven los planes ni se pueden agregar peluqueros.</p>}
        {problema && <a href="#mercado-pago" className="mt-6 block rounded-canto bg-ojo p-5 font-semibold text-fondo">{problema}</a>}
        {data.filas.length > 8 && <Campo className="mt-6" etiqueta="Buscar" type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} />}
        {data.conPlanes && data.filas.length > 1 && (
          <div role="group" aria-label="Mostrar" className="-mx-6 mt-6 flex gap-2 overflow-x-auto px-6 [scrollbar-width:none] max-[350px]:-mx-4 max-[350px]:px-4">
            {FILTROS.filter(([k]) => k === "todos" || cuantosHay[k]).map(([k, texto]) => <button key={k} type="button" aria-pressed={k === filtro} onClick={() => setFiltro(k)} className={cx("min-h-12 shrink-0 rounded-campo px-4.5 font-semibold transition-colors", k === filtro ? "bg-tinta text-fondo" : "bg-panel hover:bg-realce")}>{texto} <span>{k === "todos" ? data.filas.length : cuantosHay[k]}</span></button>)}
          </div>
        )}
        <ul className="lista mt-3">
          {filas.map((f) => {
            const entro = f.uso?.entro ? haceCuanto(fechaDe(f.uso.entro), hoy) : null;
            return (
              <li key={f.b.id}><button type="button" onClick={() => setAbierto(f.b.id)} className="group flex w-full items-center gap-4 py-4.5 text-left">
                <Avatar nombre={f.b.name} url={f.b.logo_url} className="size-14" />
                <span className="min-w-0 flex-1 leading-snug"><span className="titulo mb-1 block text-[1.6rem] [overflow-wrap:anywhere]">{f.b.name}</span>
                  {f.estado && <span className={cx("block font-semibold", COLOR[GRUPO[f.estado.como]])}>{textoDe(f.estado, f.plan!, hoy)}</span>}
                  {f.uso && <span className="block text-[15px] text-suave">{f.uso.turnos_30 ? `${cuantos(Number(f.uso.turnos_30), "turno", "turnos")} en 30 días` : "Todavía sin turnos"}{entro ? `. Entró ${entro}` : ". Nunca entró"}</span>}</span>
                <ChevronRight className="size-5.5 shrink-0 text-suave group-hover:text-tinta" aria-hidden="true" />
              </button></li>
            );
          })}
          {!filas.length && <li className="py-6 text-suave">{data.filas.length ? "Ninguno con eso." : "Todavía no hay peluqueros. Agregá el primero o pasale el link de Zenka."}</li>}
        </ul>
        {data.conCobros && <MercadoPago listo={() => { revisado = 0; refrescar(); }} />}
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
const Renglon = ({ icono: Icono, hacer, apagado, children }: { icono: LucideIcon; hacer: () => void; apagado?: boolean; children: ReactNode }) => <button type="button" disabled={apagado} onClick={hacer} className={RENGLON}><Icono className="size-6 shrink-0" aria-hidden="true" /> {children}</button>;

type Que = "gratis" | "cobrar" | "pausar" | "activar" | "pago" | "dias";
/** Los que ya estaban cuando empezó la suscripción no pagan nunca: ni se ofrece. La base tampoco lo deja (administrar_plan). */
const DESDE = "2026-12-20";

function Uno({ f, hoy }: { f: Fila; hoy: string }) {
  const { b, plan, uso, estado } = f;
  const nav = useNavigate();
  const [ocupado, setOcupado] = useState<Que | "clave" | null>(null), [seguro, setSeguro] = useState<"pausar" | "gratis" | "cobrar" | null>(null), [clave, setClave] = useState<string | null>(null);
  const tel = celular(b.phone), como = estado?.como, suscripto = como === "suscripto" || como === "falla", aMano = como === "pausa" && plan?.pause_reason !== "unpaid";
  const hacer = async (que: Que, texto: string) => {
    if (ocupado) return;
    setOcupado(que);
    try { await suscripcion({ accion: "administrar", employee_id: b.id, que }); await refrescar(); avisar(texto); setSeguro(null); } catch (e) { avisar(mensajeDe(e), { mal: true }); }
    setOcupado(null);
  };
  const nuevaClave = async () => {
    const letras = "abcdefghjkmnpqrstuvwxyz23456789", azar = Array.from(crypto.getRandomValues(new Uint32Array(10)), (n) => letras[n % letras.length]).join("");
    setOcupado("clave");
    try { await cuentas({ accion: "clave", employee_id: b.id, clave: azar }); setClave(azar); } catch (e) { avisar(mensajeDe(e), { mal: true }); }
    setOcupado(null);
  };
  const [aviso, boton, listo] = seguro === "pausar" ? [`Los clientes no van a poder sacar turno por la página. Su agenda y sus turnos quedan guardados, y puede seguir entrando a su panel.${suscripto ? " Mientras tanto no se le cobra." : ""}`, "Pausar", `Pausaste la página de ${b.name}.`]
    : seguro === "gratis" ? [`${b.name} no va a pagar más.${suscripto ? " Se le cancela la suscripción de Mercado Pago." : ""}`, "No cobrarle", `${b.name} no paga más.`]
    : [`Arranca con un mes gratis y después tiene que suscribirse para seguir.`, "Cobrarle", `${b.name} tiene un mes gratis y después paga.`];
  return (
    <div className="space-y-6">
      <div className="text-suave">
        {estado && <p className={cx("text-lg font-semibold", COLOR[GRUPO[estado.como]])}>{textoDe(estado, plan!, hoy)}</p>}
        <p>Se anotó el {fechaLarga(fechaDe(b.created_at))}.</p>
        {estado?.cobro?.last_charge && <p>Último pago: {fechaCorta(estado.cobro.last_charge)}.</p>}
        {uso && (Number(uso.turnos_30) || Number(uso.por_venir) ? <p>{cuantos(Number(uso.turnos_30), "turno", "turnos")} en los últimos 30 días, {Number(uso.web_30)} por la página. {Number(uso.por_venir)} por venir.</p> : <p>Todavía sin turnos.</p>)}
        {uso?.mail && <p className="[overflow-wrap:anywhere]">{uso.mail}</p>}
      </div>
      {seguro ? (
        <div className="space-y-4"><p className="font-semibold [overflow-wrap:anywhere]">{aviso}</p><div className="grid grid-cols-2 gap-2.5"><Boton v="gris" disabled={!!ocupado} onClick={() => setSeguro(null)}>Volver</Boton><Boton v={seguro === "pausar" ? "peligro" : "lleno"} ocupado={!!ocupado} onClick={() => hacer(seguro, listo)}>{boton}</Boton></div></div>
      ) : aMano ? <Boton className="w-full" ocupado={!!ocupado} onClick={() => hacer("activar", `La página de ${b.name} ya anda de nuevo.`)}>Activar su página</Boton>
        : estado && como !== "gratis" && !suscripto && (
          <div className="grid gap-2.5 sm:grid-cols-2">
            <Boton ocupado={!!ocupado} onClick={() => hacer("pago", `Anotado: ${b.name} pagó un mes más.`)}>Me pagó un mes</Boton>
            <Boton v="gris" ocupado={!!ocupado} onClick={() => hacer("dias", `Le diste 15 días más a ${b.name}.`)}>Darle 15 días más</Boton>
          </div>
        )}
      {clave && <Entrada mail={uso?.mail ?? ""} clave={clave} nombre={b.name} tel={tel} />}
      <div className="lista">
        <a href={`/${b.slug}`} target="_blank" rel="noreferrer" className={RENGLON}><ExternalLink className="size-6 shrink-0" aria-hidden="true" /> Ver su página</a>
        <Renglon icono={LayoutDashboard} hacer={() => { mirar({ id: b.id, nombre: b.name }); nav("/panel"); }}>Abrir su panel para darle una mano</Renglon>
        {tel && <a href={enlaceWhatsapp(tel)} target="_blank" rel="noreferrer" className={RENGLON}><MessageCircle className="size-6 shrink-0" aria-hidden="true" /> Escribirle ({telefonoLindo(tel)})</a>}
        {estado && !seguro && (
          <>
            <Renglon icono={KeyRound} apagado={!!ocupado} hacer={nuevaClave}>Se olvidó la contraseña: darle otra</Renglon>
            {como !== "pausa" && <Renglon icono={CirclePause} hacer={() => setSeguro("pausar")}>Pausar su página</Renglon>}
            {como !== "gratis" && <Renglon icono={Gift} hacer={() => setSeguro("gratis")}>No cobrarle nunca</Renglon>}
            {como === "gratis" && b.created_at >= DESDE && <Renglon icono={CreditCard} hacer={() => setSeguro("cobrar")}>Empezar a cobrarle</Renglon>}
          </>
        )}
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
  if (hecho) return <div className="space-y-5"><p className="text-lg">Listo, {d.nombre.trim()} ya tiene su página y un mes gratis.</p><Enlace url={`${location.origin}/${hecho.slug}`} titulo={d.nombre} /><Entrada mail={d.mail.trim().toLowerCase()} clave={hecho.clave} nombre={d.nombre.trim()} tel={tel} /><p className="text-suave">Que revise en Ajustes sus servicios y horarios: arrancan de martes a sábado, de 9 a 20.</p></div>;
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
        <Campo etiqueta="Precio por mes" inputMode="numeric" autoComplete="off" placeholder="$" value={d.precio_mensual} ayuda={d.precio_mensual !== antes.precio_mensual ? "El precio nuevo es para los que se suscriban de ahora en más. Los que ya pagan siguen con el suyo." : undefined} onChange={(e) => { const n = e.target.value.replace(/\D/g, "").slice(0, 8); setD({ ...d, precio_mensual: n ? `$${Number(n).toLocaleString("es-AR")}` : "" }); }} />
        <Campo etiqueta="WhatsApp" type="tel" inputMode="tel" autoComplete="off" value={d.contacto_whatsapp} onChange={(e) => setD({ ...d, contacto_whatsapp: e.target.value })} />
        <Campo etiqueta="Instagram" autoCapitalize="none" autoComplete="off" placeholder="tu.usuario" value={d.contacto_instagram} onChange={(e) => setD({ ...d, contacto_instagram: e.target.value })} />
        <MensajeError>{error}</MensajeError>
        <Boton type="submit" className="!mt-5 w-full" disabled={!distinto} ocupado={ocupado}>{ocupado ? "Guardando" : "Guardar"}</Boton>
      </form>
    </section>
  );
}
