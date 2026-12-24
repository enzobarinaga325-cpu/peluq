import { useState } from "react";
import { ChevronDown, Copy, Plus, X } from "lucide-react";
import { Boton, Campo, ENLACE, Llave, MensajeError, cx, estiloBoton } from "@/components/ui";
import { avisar } from "@/components/Avisos";
import { dato, refrescarBase, useProximos, type Base } from "@/lib/datos";
import { esBloqueo, terminado, vigente } from "@/lib/agenda";
import { DIAS, DIAS_PLURAL, SEMANA, aHora, aMin, hora, mayuscula, nombreDia } from "@/lib/tiempo";
import { tramosDelDia } from "@/lib/turnos";
import { supabase } from "@/lib/supabase";
import { useTitulo } from "@/lib/useTitulo";
import type { Schedule } from "@/lib/types";
import { Cuerpo, Encabezado } from "../Encabezado";
import { useAccion, usePanel } from "../contexto";

type Dia = { abierto: boolean; tramos: { de: string; a: string }[] };
const corta = (h: string) => aHora(aMin(h));
const leer = (horarios: Base["horarios"]) => Object.fromEntries(SEMANA.map((d) => {
  const filas = horarios.filter((h) => h.day_of_week === d), activas = filas.filter((h) => h.active);
  const tramos = (activas.length ? activas : filas).map((h) => ({ de: corta(h.start_time), a: corta(h.end_time) })).sort((x, y) => x.de.localeCompare(y.de)).slice(0, 2);
  return [d, { abierto: activas.length > 0, tramos: tramos.length ? tramos : [{ de: "09:00", a: "19:00" }] }];
})) as Record<number, Dia>;

const PASTILLA = cx(estiloBoton("gris", true), "px-4 text-base");
export function Horarios() {
  useTitulo("Horarios");
  const { id, base, hoy, min, abrir } = usePanel();
  const { ocupado, hacer } = useAccion();
  const [semana, setSemana] = useState(() => leer(base.horarios));
  const [abierto, setAbierto] = useState<number | null>(null), [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);
  const { data } = useProximos(id, hoy);
  const actual = leer(base.horarios), cambio = JSON.stringify(actual) !== JSON.stringify(semana);
  const poner = (d: number, x: Partial<Dia>) => { setSemana((s) => ({ ...s, [d]: { ...s[d], ...x } })); setError(null); setGuardado(false); };
  const tramo = (d: number, i: number, x: Partial<{ de: string; a: string }>) => poner(d, { tramos: semana[d].tramos.map((t, j) => (j === i ? { ...t, ...x } : t)) });

  function guardar() {
    const mal = SEMANA.find((d) => semana[d].abierto && semana[d].tramos.some((t, i, l) => !t.de || !t.a || aMin(t.a) <= aMin(t.de) || (i > 0 && aMin(t.de) < aMin(l[i - 1].a))));
    if (mal !== undefined) { setAbierto(mal); return setError(`Revisá el ${DIAS[mal]}: la hora de cierre tiene que ser después de la de apertura, y el segundo turno después del primero.`); }
    hacer(async () => {
      // Primero se agregan los nuevos y recién después se sacan los viejos: si se corta en el medio, nunca queda sin horarios.
      const cambian = SEMANA.filter((d) => JSON.stringify(actual[d]) !== JSON.stringify(semana[d]));
      const viejos = base.horarios.filter((h) => cambian.includes(h.day_of_week)).map((h) => h.id);
      await dato(supabase.from("schedules").insert(cambian.flatMap((d) => semana[d].tramos.map((t) => ({ employee_id: id, day_of_week: d, start_time: t.de, end_time: t.a, active: semana[d].abierto })))));
      if (viejos.length) await dato(supabase.from("schedules").delete().in("id", viejos));
      await refrescarBase(id);
      setAbierto(null); setGuardado(true);
      avisar("Guardaste tus horarios.");
    }, setError);
  }
  // Los turnos ya anotados no se tocan nunca: si alguno quedó afuera del horario nuevo, se avisa.
  const afuera = !guardado ? [] : (data ?? []).filter((t) => vigente(t) && !esBloqueo(t) && !terminado(t, hoy, min) && !base.excepciones.some((e) => e.date === t.date) && !tramosDelDia(t.date, base.horarios as Schedule[], base.excepciones).some((x) => aMin(t.start_time) >= x.de && aMin(t.end_time) <= x.a));

  return (
    <>
      <Encabezado titulo="Horarios" volver="/panel/ajustes" />
      <Cuerpo className="max-w-2xl">
        {afuera.length > 0 && (
          <section role="status" className="mb-6 rounded-[18px] bg-panel p-5">
            <p className="font-semibold text-ojo">{afuera.length === 1 ? "Quedó 1 turno" : `Quedaron ${afuera.length} turnos`} fuera del horario nuevo. {afuera.length === 1 ? "Sigue anotado" : "Siguen anotados"}: decidí vos si {afuera.length === 1 ? "lo" : "los"} movés.</p>
            <ul className="mt-2">{afuera.slice(0, 6).map((t) => <li key={t.id}><button type="button" onClick={() => abrir({ tipo: "turno", turno: t })} className={cx(ENLACE, "min-h-12 text-left")}>{t.client_name}, {nombreDia(t.date, hoy)} a las {hora(t.start_time)}</button></li>)}</ul>
          </section>
        )}
        <ul className="lista">
          {SEMANA.map((d) => {
            const x = semana[d], ver = abierto === d && x.abierto;
            return (
              <li key={d}>
                <div className="flex min-h-18 items-center gap-4.5">
                  <Llave prendida={x.abierto} etiqueta={`Atender los ${DIAS_PLURAL[d]}`} cambiar={(v) => { poner(d, { abierto: v }); setAbierto(v ? d : null); }} />
                  <button type="button" disabled={!x.abierto} aria-expanded={ver} onClick={() => setAbierto(ver ? null : d)} className="flex min-h-16 flex-1 items-center gap-2.5 text-left disabled:cursor-default">
                    <span className={cx("flex-1 text-[19px]", x.abierto ? "font-bold" : "text-suave")}>{mayuscula(DIAS[d])}</span>
                    <span className={cx("text-right leading-snug", x.abierto ? "font-semibold" : "text-suave")}>{x.abierto ? x.tramos.map((t, i) => <span key={i} className="block">{t.de && hora(t.de)} a {t.a && hora(t.a)}</span>) : "cerrado"}</span>
                    {x.abierto && <ChevronDown className={cx("size-5.5 text-suave transition-transform", ver && "rotate-180")} aria-hidden="true" />}
                  </button>
                </div>
                {ver && (
                  <div className="space-y-2.5 pb-4 pt-1">
                    {x.tramos.map((t, i) => (
                      <div key={i} className="flex gap-2.5">
                        <Campo grande etiqueta={i ? "Vuelve" : "Abre"} type="time" step={300} value={t.de} onChange={(e) => tramo(d, i, { de: e.target.value })} className="min-w-0 flex-1" />
                        <Campo grande etiqueta={x.tramos.length > 1 && !i ? "Corta" : "Cierra"} type="time" step={300} value={t.a} onChange={(e) => tramo(d, i, { a: e.target.value })} className="min-w-0 flex-1" />
                      </div>
                    ))}
                    <div className="flex flex-wrap gap-2">
                      {x.tramos.length === 1
                        ? <button type="button" onClick={() => { const [t] = x.tramos, larga = aMin(t.a) - aMin(t.de) > 300; poner(d, { tramos: larga ? [{ de: t.de, a: "13:00" }, { de: "16:00", a: aMin(t.a) > 960 ? t.a : "20:00" }] : [t, { de: "16:00", a: "20:00" }] }); }} className={PASTILLA}><Plus className="size-5" aria-hidden="true" /> Cortar al mediodía</button>
                        : <button type="button" onClick={() => poner(d, { tramos: [{ de: x.tramos[0].de, a: x.tramos[1].a }] })} className={PASTILLA}><X className="size-5" aria-hidden="true" /> Sacar el corte</button>}
                      <button type="button" onClick={() => { setSemana((s) => Object.fromEntries(SEMANA.map((y) => [y, s[y].abierto ? { abierto: true, tramos: x.tramos } : s[y]])) as Record<number, Dia>); setGuardado(false); avisar("Copiado a los demás días abiertos. Falta guardar."); }} className={PASTILLA}><Copy className="size-5" aria-hidden="true" /> Copiar a los demás</button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <div className="mt-5 space-y-3"><MensajeError>{error}</MensajeError><Boton className="w-full" disabled={!cambio} ocupado={ocupado} onClick={guardar}>{ocupado ? "Guardando" : "Guardar"}</Boton><p className="text-[15px] text-suave">Los turnos que ya están anotados no se tocan.</p></div>
      </Cuerpo>
    </>
  );
}
