import { useMemo, useState, type CSSProperties } from "react";
import { useSearchParams } from "react-router-dom";
import { Ban, BellRing, CalendarX2, ChevronDown, ChevronLeft, ChevronRight, Clock, Plus, Repeat, type LucideIcon } from "lucide-react";
import { Boton, CUADRADO, Calendario, Cargando, ENLACE, Falla, cx } from "@/components/ui";
import { Nombre } from "@/components/Nombre";
import { Poste } from "@/components/Poste";
import { avisar } from "@/components/Avisos";
import { cambio, dato, refrescarTurnos, useDia, useProximos } from "@/lib/datos";
import { esBloqueo, motivoDe, terminado, vigente } from "@/lib/agenda";
import { cuantos, minutos, plata } from "@/lib/formato";
import { anchoTitulo } from "@/lib/renglones";
import { DIAS, DIAS_PLURAL, aMin, diaSemana, diasEntre, fechaLarga, fechaValida, hora, mayuscula, nombreDia, numeroDia, sumarDias } from "@/lib/tiempo";
import { horariosLibres, huecos, ocupadosDe, tramosDelDia } from "@/lib/turnos";
import { ponerAlDia } from "@/lib/fijos";
import { recordar, recuerdo } from "@/lib/recuerdo";
import { supabase } from "@/lib/supabase";
import type { Appointment } from "@/lib/types";
import { Cuerpo, TITULO, Tope } from "./Encabezado";
import { useAccion, usePanel } from "./contexto";

/** El título del día, en dos renglones: "Hoy / martes 22" o "Sábado / 26 de diciembre". */
const titulo = (f: string, hoy: string): [string, string] => {
  const n = diasEntre(hoy, f);
  return n >= -1 && n <= 1 ? [["Ayer", "Hoy", "Mañana"][n + 1], `${DIAS[diaSemana(f)]} ${numeroDia(f)}`] : [DIAS[diaSemana(f)], fechaLarga(f).split(" ").slice(1).join(" ")];
};

/** El día de un vistazo: lo que ya pasó queda plegado y arriba de todo está quien sigue. */
export function Agenda() {
  const { id, base, hoy, min } = usePanel();
  const [busqueda, setBusqueda] = useSearchParams();
  const fecha = fechaValida(busqueda.get("dia")) ?? hoy;
  const ir = (f: string) => { setBusqueda(f === hoy ? {} : { dia: f }, { replace: true }); window.scrollTo(0, 0); };
  const { turnos, falla, probar } = useDia(id, fecha, hoy);
  const vivos = turnos?.filter(vigente);
  const clientes = vivos?.filter((t) => !esBloqueo(t));
  const tramos = tramosDelDia(fecha, base.horarios, base.excepciones);
  const [arriba, abajo] = titulo(fecha, hoy);
  const cobra = clientes?.reduce((n, t) => n + (Number(t.price) || 0), 0) ?? 0;

  return (
    <>
      <Tope className="relative">
        <Calendario valor={fecha} cambiar={ir} etiqueta={`${fechaLarga(fecha)}. Elegir otro día`} className="lg:w-fit lg:pr-4">
          <h1 className={TITULO} style={{ "--entra": `calc((100vw - 5.2rem) / ${anchoTitulo(abajo).toFixed(2)})` } as CSSProperties}><span className="block">{arriba}</span> <span className="flex items-center gap-1.5 whitespace-nowrap">{abajo}<ChevronDown className="size-7 shrink-0 text-suave" strokeWidth={2.6} aria-hidden="true" /></span></h1>
        </Calendario>
        <span className="absolute right-6 top-[calc(1.6rem+env(safe-area-inset-top))] flex gap-2 max-[350px]:right-4 lg:right-10 lg:top-10">
          <button type="button" onClick={() => ir(sumarDias(fecha, -1))} aria-label="Día anterior" className={cx(CUADRADO, "bg-panel")}><ChevronLeft aria-hidden="true" /></button>
          <button type="button" onClick={() => ir(sumarDias(fecha, 1))} aria-label="Día siguiente" className={cx(CUADRADO, "bg-panel")}><ChevronRight aria-hidden="true" /></button>
        </span>
        <p className="mt-3 flex min-h-8 items-center gap-5">
          {!clientes ? <span className="text-suave">Cargando</span> : clientes.length ? <><span className="text-suave"><b className="font-bold text-tinta">{clientes.length}</b> {clientes.length === 1 ? "turno" : "turnos"}</span><b className="font-bold">{plata(cobra)}</b></> : <span className="text-suave">{tramos.length ? "Sin turnos" : "Cerrado"}</span>}
          {fecha !== hoy && <button type="button" onClick={() => ir(hoy)} className={cx(ENLACE, "-my-2 ml-auto min-h-12 lg:ml-3")}>Volver a hoy</button>}
        </p>
      </Tope>
      <Cuerpo className="pt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-10 lg:pt-6">
        <div>
          {falla && turnos && <p role="status" className="mb-4 flex items-center gap-3 rounded-canto bg-ojo px-4.5 py-2.5 font-semibold text-fondo"><span className="flex-1">Sin conexión: puede faltar algún turno nuevo.</span><button type="button" onClick={() => probar()} className="min-h-10 underline underline-offset-4">Probar</button></p>}
          {fecha === hoy && <Novedades ir={ir} />}
          {turnos ? <Rollo fecha={fecha} turnos={turnos} /> : falla ? <Falla titulo="No hay conexión" probar={() => probar()}>No pudimos traer los turnos.</Falla> : <Cargando className="min-h-80" />}
          {fecha >= hoy && turnos && <AccionesDelDia fecha={fecha} conAvisos={!!clientes?.some((t) => !terminado(t, hoy, min) && t.client_phone.trim().length > 7)} abierto={tramos.length > 0} />}
        </div>
        <ProximosDias ir={ir} />
      </Cuerpo>
    </>
  );
}

function Rollo({ fecha, turnos }: { fecha: string; turnos: Appointment[] }) {
  const { base, hoy, min, abrir, id } = usePanel();
  const { ocupado, hacer } = useAccion();
  const [verPasados, setVerPasados] = useState(false);
  const esHoy = fecha === hoy;
  const vivos = turnos.filter(vigente);
  const pasados = esHoy ? vivos.filter((t) => terminado(t, hoy, min)) : [];
  const quedan = esHoy ? vivos.filter((t) => !terminado(t, hoy, min)) : vivos;
  const tramos = tramosDelDia(fecha, base.horarios, base.excepciones);
  const especial = base.excepciones.find((e) => e.date === fecha);
  const paso = Math.min(...base.servicios.filter((s) => s.active).map((s) => s.duration_minutes), 60);

  // Lo libre se muestra con los mismos horarios que ve el cliente en la página.
  const libres = fecha < hoy ? [] : huecos(tramos, ocupadosDe(fecha, vivos)).filter((h) => !esHoy || h.a > min + 9).map((h) => ({ ...h, inicios: horariosLibres([h], [], paso, esHoy ? min : -1) }));
  const filas = [...quedan.map((t) => ({ de: aMin(t.start_time), t, libre: null })), ...libres.map((l) => ({ de: l.de, t: null, libre: l }))].sort((a, b) => a.de - b.de);
  // Quien está en el sillón, o quien sigue si no hay nadie, va en la tarjeta blanca.
  const primero = esHoy && filas[0]?.t && !esBloqueo(filas[0].t) ? filas[0].t : null;
  const resto = primero ? filas.slice(1) : filas;

  const reabrir = () => hacer(async () => {
    await dato(supabase.from("schedule_exceptions").delete().eq("employee_id", id).eq("date", fecha));
    await ponerAlDia(id);
    avisar(`Listo, ${nombreDia(fecha, hoy)} atendés.`);
  });

  return (
    <section aria-label="Turnos del día">
      {!tramos.length && (
        <div className="mb-5 rounded-[18px] bg-panel p-5">
          <p className="titulo text-[2.1rem]">{especial ? "Cerrado" : `Los ${DIAS_PLURAL[diaSemana(fecha)]} no atendés`}</p>
          <p className="mt-2 text-suave">{fecha < hoy ? "Ese día no hubo turnos por la página." : "En tu página aparece como cerrado y nadie puede sacar turno."}</p>
          {fecha >= hoy && (especial ? <Boton v="gris" chico className="mt-4" ocupado={ocupado} onClick={reabrir}>Abrir este día</Boton> : <Boton v="gris" chico className="mt-4" onClick={() => abrir({ tipo: "horario", fecha })}>Atender solo este día</Boton>)}
          {vivos.length > 0 && <p className="mt-4 font-semibold text-ojo">{vivos.length === 1 ? "Quedó 1 turno anotado" : `Quedaron ${vivos.length} turnos anotados`} en un día cerrado. Cancelalos o avisales.</p>}
        </div>
      )}
      {especial && !especial.is_closed && <p className="pb-3 font-semibold text-ojo">Horario especial: de {hora(tramos[0]?.de ?? 0)} a {hora(tramos.at(-1)?.a ?? 0)}</p>}
      {pasados.length > 0 && (
        <button type="button" aria-expanded={verPasados} onClick={() => setVerPasados(!verPasados)} className="flex min-h-13 w-full items-center gap-2 text-left text-suave hover:text-tinta">
          <span className="flex-1">{pasados.length === 1 ? "Ya pasó 1 turno" : `Ya pasaron ${pasados.length} turnos`}</span><ChevronDown className={cx("size-6 transition-transform", verPasados && "rotate-180")} aria-hidden="true" />
        </button>
      )}
      {verPasados && <ul className="lista mb-3 border-y">{pasados.map((t) => <li key={t.id}><FilaTurno t={t} apagado /></li>)}</ul>}
      {primero && <EnElSillon t={primero} />}
      {!filas.length && tramos.length > 0 && <p className="rounded-[18px] bg-panel p-5 text-lg">{fecha < hoy ? "No hubo turnos." : pasados.length ? "No queda nada más por hoy." : "Por hoy ya terminaste."}</p>}
      <ul className="lista">
        {resto.map(({ de, t, libre }) => (
          <li key={t?.id ?? `l${de}`}>
            {t ? <FilaTurno t={t} /> : libre && (libre.inicios.length ? (
              <button type="button" aria-label={`Anotar un turno a las ${hora(libre.inicios[0])}`} onClick={() => abrir({ tipo: "anotar", fecha, hora: libre.inicios[0] })} className={cx(FILA, "text-suave hover:text-tinta")}>
                <span className={HORA}>{hora(libre.inicios[0])}</span><span className="min-w-0 flex-1 text-lg">Libre hasta las {hora(libre.a)}</span>
                <span className="flex size-11 shrink-0 items-center justify-center rounded-campo bg-realce text-tinta"><Plus className="size-6" aria-hidden="true" /></span>
              </button>
            ) : <p className={cx(FILA, "text-suave")}><span className={HORA}>{hora(esHoy ? Math.max(libre.de, min) : libre.de)}</span><span>Quedan {minutos(libre.a - Math.max(libre.de, esHoy ? min : 0))} libres</span></p>)}
          </li>
        ))}
      </ul>
      <Cancelados turnos={turnos.filter((t) => !vigente(t) && !esBloqueo(t))} />
    </section>
  );
}

const FILA = "flex min-h-18 w-full items-center gap-3 py-3.5 text-left";
const HORA = "titulo w-23 shrink-0 text-[2.05rem] tracking-normal";

/** Lo primero que se ve hoy: a quién le estás cortando o quién sigue. */
function EnElSillon({ t }: { t: Appointment }) {
  const { base, min, abrir } = usePanel();
  const servicio = base.servicios.length > 1 ? base.servicios.find((s) => s.id === t.service_id)?.name : null;
  const sentado = aMin(t.start_time) <= min;
  return (
    <button type="button" onClick={() => abrir({ tipo: "turno", turno: t })} className="blanca mb-1.5 flex w-full items-center gap-4 rounded-[18px] py-4.5 pl-5 pr-4.5 text-left transition-[scale] active:scale-[0.99]">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-suave">{sentado ? `En el sillón hasta las ${hora(t.end_time)}` : `Sigue a las ${hora(t.start_time)}`}</span>
        <Nombre como="span" texto={t.client_name || "Sin nombre"} tope={44} alto={84} lugar={250} className="mt-2.5" />
        {servicio && <span className="mt-2 block text-suave">{mayuscula(servicio)}</span>}
      </span>
      <Poste ancho={17} alto={54} gira={sentado} />
    </button>
  );
}

export function FilaTurno({ t, apagado }: { t: Appointment; apagado?: boolean }) {
  const { base, abrir } = usePanel();
  const bloqueo = esBloqueo(t);
  const servicio = base.servicios.find((s) => s.id === t.service_id);
  return (
    <button type="button" onClick={() => abrir({ tipo: "turno", turno: t })} className={cx(FILA, "group", (apagado || bloqueo) && "text-suave", bloqueo && "rayado")}>
      <span className={HORA}>{hora(t.start_time)}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[19px] font-bold leading-snug [overflow-wrap:anywhere]">{bloqueo ? mayuscula(motivoDe(t)) || "Bloqueado" : t.client_name || "Sin nombre"}</span>
        <span className="block text-[15px] text-suave">{bloqueo ? `Bloqueado hasta las ${hora(t.end_time)}` : mayuscula(servicio?.name ?? "Turno")}</span>
      </span>
      {t.recurring_id && <Repeat className="size-5 shrink-0 text-suave" role="img" aria-label="Turno fijo" />}
      <ChevronRight className="size-5.5 shrink-0 text-suave group-hover:text-tinta" aria-hidden="true" />
    </button>
  );
}

/** Los cancelados del día: para saber quién se bajó y poder volver a ponerlo. */
function Cancelados({ turnos }: { turnos: Appointment[] }) {
  const { id, hoy, min } = usePanel();
  const { ocupado, hacer } = useAccion();
  if (!turnos.length) return null;
  const volver = (t: Appointment) => hacer(async () => {
    await cambio(supabase.from("appointments").update({ status: "confirmado" }).eq("id", t.id).select("id"));
    await refrescarTurnos(id);
    avisar(`${t.client_name} tiene turno de nuevo a las ${hora(t.start_time)}.`);
  });
  return (
    <details className="group border-t text-suave">
      <summary className="flex min-h-14 list-none items-center gap-2 [&::-webkit-details-marker]:hidden"><span className="flex-1">{cuantos(turnos.length, "turno cancelado", "turnos cancelados")}</span><ChevronDown className="size-6 group-open:rotate-180" aria-hidden="true" /></summary>
      <ul className="pb-3">
        {turnos.map((t) => (
          <li key={t.id} className="flex min-h-14 items-center gap-3 py-1.5"><span className="titulo w-23 shrink-0 text-[1.6rem] tracking-normal">{hora(t.start_time)}</span><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{t.client_name}{t.cancelled_by === "cliente" && <span className="block text-sm">Lo canceló desde la página</span>}</span>
            {!terminado(t, hoy, min) && <button type="button" disabled={ocupado} onClick={() => volver(t)} className={cx(ENLACE, "min-h-12 shrink-0 text-tinta")}>Volver a poner</button>}</li>
        ))}
      </ul>
    </details>
  );
}

function AccionesDelDia({ fecha, conAvisos, abierto }: { fecha: string; conAvisos: boolean; abierto: boolean }) {
  const { abrir } = usePanel();
  const opcion = (Icono: LucideIcon, texto: string, hacer: () => void) => <button key={texto} type="button" onClick={hacer} className="flex min-h-28 flex-col items-start justify-between gap-4 rounded-canto bg-panel p-4 text-left font-semibold leading-snug transition-[scale,background-color] hover:bg-realce active:scale-[0.98]"><Icono className="size-6.5" aria-hidden="true" /> {texto}</button>;
  return (
    <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {conAvisos && opcion(BellRing, "Mandar recordatorios", () => abrir({ tipo: "avisar", fecha }))}
      {opcion(Ban, "Bloquear un rato", () => abrir({ tipo: "anotar", fecha, bloquear: true }))}
      {abierto && opcion(Clock, "Cambiar el horario", () => abrir({ tipo: "horario", fecha }))}
      {abierto && opcion(CalendarX2, "Cerrar este día o varios", () => abrir({ tipo: "cerrar", fecha }))}
    </div>
  );
}

/** Lo que pasó mientras no miraba: turnos sacados o cancelados desde la página. */
function Novedades({ ir }: { ir: (f: string) => void }) {
  const { id, hoy } = usePanel();
  const { data } = useProximos(id, hoy);
  const clave = `visto:${id}`;
  const [visto, setVisto] = useState(() => { const v = recuerdo<string>(clave); if (v) return v; const n = new Date().toISOString(); recordar(clave, n); return n; });
  const nuevos = useMemo(() => (data ?? []).filter((t) => t.date >= hoy && !esBloqueo(t)).flatMap((t) => {
    if (t.cancelled_by === "cliente" && t.cancelled_at && t.cancelled_at > visto) return [{ t, cuando: t.cancelled_at, saco: false }];
    return t.source === "web" && vigente(t) && t.created_at > visto ? [{ t, cuando: t.created_at, saco: true }] : [];
  }).sort((a, b) => b.cuando.localeCompare(a.cuando)), [data, visto, hoy]);
  const [todas, setTodas] = useState(false);
  if (!nuevos.length) return null;
  const listo = () => { const n = new Date().toISOString(); recordar(clave, n); setVisto(n); };
  return (
    <section aria-label="Novedades" className="mb-5 rounded-[18px] bg-panel px-5 pb-2 pt-4">
      <div className="flex items-start gap-3"><h2 className="titulo flex-1 pt-1.5 text-[1.7rem]">Desde la última vez</h2><Boton v="gris" chico className="min-h-11 px-4 text-base" onClick={listo}>Ya lo vi</Boton></div>
      <ul className="lista mt-2">
        {(todas ? nuevos : nuevos.slice(0, 3)).map(({ t, saco }) => (
          <li key={t.id}><button type="button" onClick={() => ir(t.date)} className="flex min-h-16 w-full items-center gap-3 py-2 text-left"><span className="min-w-0 flex-1 leading-snug"><span className="font-bold">{t.client_name}</span> <span className={saco ? "" : "font-semibold text-mal"}>{saco ? "sacó turno" : "canceló"}</span><span className="block text-[15px] text-suave">{mayuscula(nombreDia(t.date, hoy))} a las {hora(t.start_time)}</span></span><ChevronRight className="size-5.5 shrink-0 text-suave" aria-hidden="true" /></button></li>
        ))}
      </ul>
      {!todas && nuevos.length > 3 && <button type="button" onClick={() => setTodas(true)} className={cx(ENLACE, "min-h-12")}>Ver {nuevos.length - 3} más</button>}
    </section>
  );
}

/** Cómo viene la semana, para no ir pasando día por día. */
function ProximosDias({ ir }: { ir: (f: string) => void }) {
  const { id, base, hoy } = usePanel();
  const { data } = useProximos(id, hoy);
  const paso = Math.min(...base.servicios.filter((s) => s.active).map((s) => s.duration_minutes), 60);
  if (!data) return null;
  return (
    <section aria-labelledby="proximos" className="mt-9 lg:mt-0 lg:rounded-[18px] lg:bg-panel lg:p-6">
      <h2 id="proximos" className="titulo mb-2 text-[2.1rem]">Los próximos días</h2>
      <ul className="lista">
        {Array.from({ length: 8 }, (_, i) => sumarDias(hoy, i + 1)).map((f) => {
          const del = data.filter((t) => t.date === f && vigente(t)), n = del.filter((t) => !esBloqueo(t)).length;
          const tramos = tramosDelDia(f, base.horarios, base.excepciones), libres = horariosLibres(tramos, ocupadosDe(f, del), paso).length;
          return (
            <li key={f}><button type="button" onClick={() => ir(f)} className="group flex min-h-14 w-full items-center gap-3 text-left">
              <span className={cx("flex-1 group-hover:underline underline-offset-4", tramos.length ? "font-semibold" : "text-suave")}>{mayuscula(nombreDia(f, hoy))}</span>
              {tramos.length || n ? <><span>{cuantos(n, "turno", "turnos")}</span><span className="w-22 text-right text-[15px] text-suave">{!tramos.length ? "cerrado" : libres ? cuantos(libres, "lugar", "lugares") : "lleno"}</span></> : <span className="text-[15px] text-suave">cerrado</span>}
            </button></li>
          );
        })}
      </ul>
    </section>
  );
}
