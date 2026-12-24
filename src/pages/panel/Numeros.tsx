import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CUADRADO, Cargando, ENLACE, Falla, cx } from "@/components/ui";
import { Nombre } from "@/components/Nombre";
import { useHistoria } from "@/lib/datos";
import { clientesDe, costumbres, mes, mesVecino, type Mes } from "@/lib/agenda";
import { cuantos, plata } from "@/lib/formato";
import { DIAS, DIAS_PLURAL, MESES, SEMANA, diaSemana, hora, mayuscula, numeroDia } from "@/lib/tiempo";
import { useTitulo } from "@/lib/useTitulo";
import { Cuerpo, TITULO, Tope } from "./Encabezado";
import { usePanel } from "./contexto";

const nombreMes = (clave: string, hoy: string) => { const [a, m] = clave.split("-"); return `${MESES[Number(m) - 1]}${a === hoy.slice(0, 4) ? "" : ` de ${a}`}`; };
const SUBTITULO = "titulo text-[2.1rem]";

export function Numeros() {
  useTitulo("Números");
  const { id, base, hoy, min } = usePanel();
  const { data, isError, refetch } = useHistoria(id);
  const este = hoy.slice(0, 7);
  const [clave, setClave] = useState(este);
  const r = useMemo(() => {
    if (!data) return null;
    const actual = mes(data, clave, hoy, min), previo = mes(data, mesVecino(clave, -1), hoy, min);
    // El mes en curso se compara con el anterior hasta el mismo día; si no, siempre parecería que se trabajó menos.
    const hasta = clave === este ? numeroDia(hoy) : 31;
    const comparado = previo.dias.filter((d) => numeroDia(d.fecha) <= hasta).reduce((n, d) => n + d.plata, 0);
    const delMes = data.filter((t) => t.date.startsWith(clave));
    const personas = clientesDe(delMes, [], hoy, min, base.barbero.phone).filter((c) => c.visitas > 0);
    const antes = new Set(clientesDe(data.filter((t) => t.date < `${clave}-01`), [], hoy, min, base.barbero.phone).filter((c) => c.visitas > 0).map((c) => c.clave));
    return { actual, previo, comparado, personas: personas.length, nuevas: personas.filter((c) => !antes.has(c.clave)).length, hay: data.length > 0, primero: data[0]?.date.slice(0, 7) ?? este, habitos: costumbres(data, hoy, min) };
  }, [data, clave, hoy, min, este, base.barbero.phone]);

  return (
    <>
      <Tope className="flex items-start gap-2">
        <h1 aria-live="polite" className={cx(TITULO, "min-w-0 flex-1")}>{nombreMes(clave, hoy)}</h1>
        <button type="button" aria-label="Mes anterior" disabled={!r || clave <= r.primero} onClick={() => setClave(mesVecino(clave, -1))} className={cx(CUADRADO, "bg-panel")}><ChevronLeft aria-hidden="true" /></button>
        <button type="button" aria-label="Mes siguiente" disabled={clave >= este} onClick={() => setClave(mesVecino(clave, 1))} className={cx(CUADRADO, "bg-panel")}><ChevronRight aria-hidden="true" /></button>
      </Tope>
      {!r ? (isError ? <Falla titulo="No hay conexión" probar={() => refetch()} /> : <Cargando />) : !r.hay ? <Cuerpo><p className="max-w-lg py-4 text-lg text-suave">Cuando tengas tus primeros turnos, acá vas a ver cuánto hiciste cada mes.</p></Cuerpo> : (
        <Cuerpo className="space-y-11 lg:grid lg:grid-cols-2 lg:gap-x-16 lg:gap-y-12 lg:space-y-0">
          <section aria-label="Resumen del mes">
            <p className="text-suave">{clave === este ? "Hiciste hasta hoy" : "Hiciste"}</p>
            <Nombre como="p" texto={plata(r.actual.plata)} tope={104} className="mb-3 mt-2.5" />
            <p className="text-lg font-bold">con {cuantos(r.actual.turnos, "turno", "turnos")}</p>
            <Comparacion actual={r.actual.plata} previo={r.comparado} nombre={nombreMes(r.previo.clave, hoy)} enCurso={clave === este} />
            {r.actual.quedan > 0 && <p className="mt-5 rounded-[18px] bg-panel p-5 leading-snug">Te quedan <b className="font-bold">{cuantos(r.actual.quedan, "turno anotado", "turnos anotados")}</b> este mes: {plata(r.actual.plataQueda)} más.</p>}
          </section>
          <PorDia m={r.actual} hoy={hoy} />
          <section aria-label="Clientes del mes">
            <dl className="lista border-y">
              {[["Clientes distintos", r.personas], ["Vinieron por primera vez", r.nuevas], ["Turnos cancelados", r.actual.cancelados]].map(([t, n]) => <div key={t} className="flex min-h-17 items-center"><dt className="flex-1">{t}</dt><dd className="titulo text-[2.05rem] tracking-normal">{n}</dd></div>)}
            </dl>
          </section>
          <Costumbres {...r.habitos} />
        </Cuerpo>
      )}
    </>
  );
}

function Comparacion({ actual, previo, nombre, enCurso }: { actual: number; previo: number; nombre: string; enCurso: boolean }) {
  if (!previo) return null;
  const p = Math.round(((actual - previo) / previo) * 100);
  const texto = Math.abs(p) < 2 ? "Lo mismo que" : `Un ${Math.abs(p)} % ${p > 0 ? "más" : "menos"} que`;
  return <p className="text-suave">{texto} en {nombre}{enCurso && " a esta altura"}</p>;
}

/** Una barra por día, con el mejor en el color del poste. Al tocar o pasar por encima se ve cuánto fue. */
function PorDia({ m, hoy }: { m: Mes; hoy: string }) {
  const [cual, setCual] = useState<number | null>(null);
  const tope = Math.max(...m.dias.map((d) => d.plata), 1);
  const mejor = m.dias.reduce((a, b) => (b.plata > a.plata ? b : a), m.dias[0]);
  const d = cual === null ? null : m.dias[cual];
  if (!m.turnos) return null;
  const dia = (f: string) => `${mayuscula(DIAS[diaSemana(f)])} ${numeroDia(f)}`;
  return (
    <section aria-labelledby="pordia">
      <h2 id="pordia" className={SUBTITULO}>Día por día</h2>
      <p aria-live="polite" className="mt-1.5 text-suave">{d ? <><b className="font-bold text-tinta">{dia(d.fecha)}</b>: {d.turnos ? `${plata(d.plata)}, ${cuantos(d.turnos, "turno", "turnos")}` : "sin turnos"}</> : <><span aria-hidden="true" className="mr-2 inline-block size-3 rounded-[3px] bg-franja" />Tu mejor día, el {DIAS[diaSemana(mejor.fecha)]} {numeroDia(mejor.fecha)}: {plata(mejor.plata)}</>}</p>
      <div role="img" aria-label={`Lo que hiciste cada día. El mejor, ${dia(mejor.fecha)} con ${plata(mejor.plata)}.`} onPointerLeave={(e) => { if (e.pointerType === "mouse") setCual(null); }} className="mt-5 flex h-44 items-stretch border-b border-borde">
        {m.dias.map((x, i) => (
          <button key={x.fecha} type="button" tabIndex={-1} aria-hidden="true" onPointerEnter={() => setCual(i)} onClick={() => setCual(i)} className="flex min-w-0 flex-1 cursor-default items-end px-px">
            {x.plata > 0 && <span className={cx("w-full rounded-t-[4px] transition-opacity", x === mejor ? "bg-franja" : "bg-tinta", cual !== null && cual !== i && "opacity-35")} style={{ height: `${Math.max(3, (x.plata / tope) * 100)}%` }} />}
          </button>
        ))}
      </div>
      <div aria-hidden="true" className="flex pt-2 text-[13px] text-suave">{m.dias.map((x, i) => <span key={x.fecha} className={cx("min-w-0 flex-1 overflow-visible whitespace-nowrap text-center", x.fecha === hoy && "font-bold text-tinta")}>{i % 7 === 0 ? <span className="-mx-2">{i + 1}</span> : ""}</span>)}</div>
      <details className="mt-2"><summary className={cx(ENLACE, "inline-flex min-h-12 list-none items-center [&::-webkit-details-marker]:hidden")}>Ver en una lista</summary>
        <table className="w-full text-left"><thead className="text-[15px] text-suave"><tr><th className="py-1 font-medium">Día</th><th className="font-medium">Turnos</th><th className="text-right font-medium">Total</th></tr></thead><tbody>{m.dias.filter((x) => x.turnos).map((x) => <tr key={x.fecha} className="border-t border-linea"><td className="py-2.5">{dia(x.fecha)}</td><td>{x.turnos}</td><td className="text-right font-bold">{plata(x.plata)}</td></tr>)}</tbody></table></details>
    </section>
  );
}

const barras = (lista: { texto: string; valor: number; muestra: string }[]) => {
  const tope = Math.max(...lista.map((x) => x.valor), 0.01);
  return (
    <ul className="mt-3 space-y-2">
      {lista.map((x) => <li key={x.texto} className="grid grid-cols-[5.6rem_minmax(0,1fr)_2.4rem] items-center gap-2"><span>{x.texto}</span><span className="h-5" aria-hidden="true">{x.valor > 0 && <span className={cx("block h-full rounded-r-[4px]", x.valor === tope ? "bg-franja" : "bg-tinta")} style={{ width: `${(x.valor / tope) * 100}%` }} />}</span><span className="text-right font-bold">{x.muestra}</span></li>)}
    </ul>
  );
};
/** Cuándo se le llena la agenda: sirve para decidir horarios y días. */
function Costumbres({ promedio, porHora }: { promedio: number[]; porHora: number[] }) {
  if (!porHora.some(Boolean)) return null;
  const dias = SEMANA.filter((d) => promedio[d] > 0), pico = dias.reduce((a, b) => (promedio[b] > promedio[a] ? b : a), dias[0]);
  const horas = porHora.map((n, h) => ({ h, n })).filter((x) => x.n), mejorHora = horas.reduce((a, b) => (b.n > a.n ? b : a), horas[0]);
  return (
    <section aria-labelledby="costumbres">
      <h2 id="costumbres" className={SUBTITULO}>Cuándo viene más gente</h2>
      <p className="mt-1.5 text-suave">En los últimos tres meses, sobre todo los {DIAS_PLURAL[pico]} y cerca de las {hora(mejorHora.h * 60)}.</p>
      <div className="mt-6 grid gap-8">
        <div><h3 className="text-[15px] text-suave">Turnos por día, en promedio</h3>{barras(dias.map((d) => ({ texto: mayuscula(DIAS[d]), valor: promedio[d], muestra: promedio[d].toFixed(1).replace(".", ",").replace(",0", "") })))}</div>
        <div><h3 className="text-[15px] text-suave">Turnos según la hora</h3>{barras(horas.map((x) => ({ texto: hora(x.h * 60), valor: x.n, muestra: String(x.n) })))}</div>
      </div>
    </section>
  );
}
