import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { Calendar, ChartNoAxesColumn, ExternalLink, Plus, SlidersHorizontal, Users, type LucideIcon } from "lucide-react";
import { Avatar, Boton, Cargando, Falla, cx, estiloBoton } from "@/components/ui";
import { Avisos } from "@/components/Avisos";
import { anotarFijos } from "@/lib/fijos";
import { consultas, refrescarTurnos, useBase, usePerfil, type Base } from "@/lib/datos";
import { comoEsta, estadoDe } from "@/lib/plan";
import { reconectar, salir, useSesion } from "@/lib/sesion";
import { ahora, fechaCorta, fechaValida } from "@/lib/tiempo";
import { useFranja } from "@/lib/franja";
import { useTitulo } from "@/lib/useTitulo";
import { dejarDeMirar, mirando } from "@/lib/soporte";
import { Contexto, type EnPanel, type Ventana } from "./contexto";
import { Agenda } from "./Agenda";
import { Clientes } from "./Clientes";
import { Numeros } from "./Numeros";
import { Ajustes } from "./Ajustes";
import { Ventanas } from "./Ventanas";

/** El panel de un peluquero: solo su agenda, sus clientes y su página. Nunca se mezcla con los de otro. */
export function Panel() {
  useTitulo("Zenka");
  // Para que se pueda agregar a la pantalla de inicio como una app (ahí la sesión no se borra).
  useEffect(() => {
    const l = Object.assign(document.createElement("link"), { rel: "manifest", href: "/panel.webmanifest" });
    document.head.append(l);
    return () => l.remove();
  }, []);
  return <QueryClientProvider client={consultas}><Puerta /></QueryClientProvider>;
}

function Puerta() {
  const sesion = useSesion();
  const { pathname } = useLocation();
  const uid = sesion.cual === "adentro" ? sesion.uid : null;
  const perfil = usePerfil(uid);
  if (sesion.cual === "afuera") return <Navigate to="/ingresar" replace state={{ volver: pathname }} />;
  if (sesion.cual === "sin-señal") return <Falla titulo="No hay conexión" probar={reconectar}>Tu cuenta sigue abierta. Apenas vuelva la señal, entrás.</Falla>;
  if (sesion.cual === "cargando" || perfil.isPending) return <Cargando texto="Abriendo tu panel" />;
  if (perfil.isError) return <Falla titulo="No hay conexión" probar={() => perfil.refetch()}>No pudimos abrir tu panel. Fijate si tenés señal.</Falla>;
  const soporte = perfil.data?.role === "owner";
  const id = soporte ? mirando()?.id : perfil.data?.employee_id;
  if (id) return <Casa key={id} id={id} soporte={soporte} />;
  if (soporte) return <Navigate to="/gestion" replace />;
  return (
    <Falla titulo="Esta cuenta no tiene página">
      <p>Entraste como {sesion.cual === "adentro" && sesion.mail}. Si tenés otra cuenta, salí y entrá con esa.</p>
      <Boton className="mt-5" onClick={salir}>Salir</Boton>
    </Falla>
  );
}

function useReloj() {
  const [r, setR] = useState(ahora);
  useEffect(() => {
    const pulso = () => setR((x) => { const n = ahora(); return n.min === x.min && n.hoy === x.hoy ? x : n; });
    const id = setInterval(pulso, 10_000);
    document.addEventListener("visibilitychange", pulso);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", pulso); };
  }, []);
  return r;
}

const SOLAPAS: [string, string, LucideIcon][] = [["/panel", "Agenda", Calendar], ["/panel/clientes", "Clientes", Users], ["/panel/numeros", "Números", ChartNoAxesColumn], ["/panel/ajustes", "Ajustes", SlidersHorizontal]];

const CUENTA = "/panel/ajustes/cuenta";
/** Una tira arriba de todo cuando hay algo para resolver con el pago. En su cuenta no va, porque ahí ya está dicho. */
function AvisoDelPago({ base: { plan, cobros, config }, hoy }: { base: Base; hoy: string }) {
  if (!plan) return null;
  const e = estadoDe(plan, cobros, hoy);
  const [color, texto, boton] = e.como === "pausa" ? ["bg-mal text-fondo", "Tu página está en pausa y los clientes no pueden sacar turno.", "Ver cómo activarla"]
    : !config.cobra ? [] : e.como === "falla" ? ["bg-ojo text-fondo", "No se pudo cobrar tu mes.", "Ver qué hacer"]
    : e.como === "vencido" ? ["bg-ojo text-fondo", `${comoEsta(e)}. Tu página sigue abierta hasta el ${fechaCorta(e.tope!)}.`, "Suscribirme"]
    : (e.como === "prueba" || e.como === "pago") && e.quedan <= 5 ? ["bg-panel", `${comoEsta(e)}.`, "Suscribirme"] : [];
  return texto ? <Link to={CUENTA} className={cx("block px-6 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] font-semibold max-[350px]:px-4 lg:px-10", color)}>{texto} <span className="underline underline-offset-4">{boton}</span></Link> : null;
}

function Casa({ id, soporte }: { id: string; soporte: boolean }) {
  const consulta = useBase(id);
  const base = consulta.data;
  const { hoy, min } = useReloj();
  const nav = useNavigate();
  const { pathname, search, state } = useLocation();
  useFranja(base?.barbero);

  const ventana = (state as { ventana?: Ventana } | null)?.ventana ?? null;
  const abrir = useCallback((v: Ventana) => nav(pathname + search, { state: { ventana: v }, replace: ventana !== null }), [nav, pathname, search, ventana]);
  const cerrar = useCallback(() => nav(-1), [nav]);

  // Una vez por día: que los clientes fijos ya tengan su lugar en las próximas semanas.
  const anotados = useRef("");
  useEffect(() => {
    if (!base || anotados.current === hoy) return;
    anotados.current = hoy;
    anotarFijos(base, hoy, min).then((r) => { if (r.anotados) refrescarTurnos(id); }, () => { anotados.current = ""; });
  }, [base, hoy, min, id]);

  const valor = useMemo<EnPanel | null>(() => (base ? { id, base, hoy, min, soporte, abrir, cerrar } : null), [id, base, hoy, min, soporte, abrir, cerrar]);
  if (consulta.isError && !base) return <Falla titulo="No hay conexión" probar={() => consulta.refetch()}>No pudimos traer tu agenda. Fijate si tenés señal.</Falla>;
  if (base === null) return <Falla titulo="Esta página ya no existe"><Boton onClick={() => { if (!soporte) return salir(); dejarDeMirar(); nav("/gestion"); }}>{soporte ? "Volver" : "Salir"}</Boton></Falla>;
  if (!base || !valor) return <Cargando texto="Abriendo tu panel" />;

  const { barbero } = base;
  // El "+" anota en el día que se está mirando.
  const mirado = pathname === "/panel" ? fechaValida(new URLSearchParams(search).get("dia")) : null;
  const anotar = () => abrir({ tipo: "anotar", fecha: mirado && mirado > hoy ? mirado : hoy });
  const solapa = ([a, texto, Icono]: (typeof SOLAPAS)[number]) => (
    <NavLink key={a} to={a} end={a === "/panel"} onClick={() => window.scrollTo(0, 0)} className={({ isActive }) => cx("flex min-h-16 flex-col items-center justify-center gap-1 text-[13px] font-semibold max-[350px]:text-[12px] lg:min-h-13 lg:flex-row lg:justify-start lg:gap-3.5 lg:rounded-campo lg:px-4 lg:text-[17px]", isActive ? "text-tinta lg:bg-panel" : "text-[#8d8d8d] hover:text-tinta")}>
      <Icono className="size-6.5 lg:size-6" aria-hidden="true" />{texto}
    </NavLink>
  );
  return (
    <Contexto value={valor}>
      <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
        <nav aria-label="Panel" className="fixed inset-x-0 bottom-0 z-30 border-t bg-fondo pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-1.5 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-t-0 lg:px-5 lg:py-8">
          <div className="hidden items-center gap-3.5 px-2 pb-8 lg:flex"><Avatar nombre={barbero.name} url={barbero.logo_url} className="size-14" /><span className="titulo min-w-0 text-[1.6rem] [overflow-wrap:anywhere]">{barbero.name}</span></div>
          <button type="button" onClick={anotar} className={cx(estiloBoton(), "mb-5 hidden min-h-14 lg:inline-flex")}><Plus className="size-5.5" strokeWidth={2.6} aria-hidden="true" /> Anotar turno</button>
          <div className="mx-auto grid max-w-lg grid-cols-5 px-2 lg:mx-0 lg:block lg:space-y-1.5 lg:px-0">
            {SOLAPAS.slice(0, 2).map(solapa)}
            <button type="button" onClick={anotar} aria-label="Anotar turno" className="mx-auto flex size-15 items-center justify-center rounded-2xl bg-tinta text-fondo transition-[scale] active:scale-95 lg:hidden"><Plus className="size-8" strokeWidth={2.6} aria-hidden="true" /></button>
            {SOLAPAS.slice(2).map(solapa)}
          </div>
          <a href={`/${barbero.slug}`} target="_blank" rel="noreferrer" className="mt-auto hidden min-h-13 items-center gap-3.5 px-4 font-semibold text-[#8d8d8d] hover:text-tinta lg:flex"><ExternalLink className="size-6" aria-hidden="true" /> Ver mi página</a>
        </nav>
        <div className="min-w-0 pb-[calc(7rem+env(safe-area-inset-bottom))] lg:pb-14">
          {soporte && <p className="flex flex-wrap items-center gap-x-4 bg-ojo px-6 py-2.5 text-[15px] font-semibold text-fondo lg:px-10">Estás viendo el panel de {barbero.name}. <Link to="/gestion" onClick={dejarDeMirar} className="underline underline-offset-4">Volver a tu panel</Link></p>}
          {!soporte && pathname !== CUENTA && <AvisoDelPago base={base} hoy={hoy} />}
          <Routes>
            <Route index element={<Agenda />} />
            <Route path="clientes" element={<Clientes />} />
            <Route path="numeros" element={<Numeros />} />
            <Route path="ajustes/*" element={<Ajustes />} />
            <Route path="*" element={<Navigate to="/panel" replace />} />
          </Routes>
        </div>
      </div>
      <Ventanas ventana={ventana} />
      <Avisos />
    </Contexto>
  );
}
