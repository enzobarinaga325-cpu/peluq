import { useState, type FormEvent } from "react";
import { Check, MessageCircle } from "lucide-react";
import { Boton, Campo, Hoja, MensajeError, Opciones, estiloBoton } from "@/components/ui";
import { avisar } from "@/components/Avisos";
import { dato, refrescarBase, refrescarTurnos, useDia, useProximos } from "@/lib/datos";
import { esBloqueo, terminado, vigente } from "@/lib/agenda";
import { ponerAlDia } from "@/lib/fijos";
import { cuantos } from "@/lib/formato";
import { DIAS, DIAS_PLURAL, aHora, aMin, diaSemana, diasEntre, fechaLarga, hora, mayuscula, nombreDia, numeroDia, rango, sumarDias } from "@/lib/tiempo";
import { tramosDelDia } from "@/lib/turnos";
import { celular, enlaceWhatsapp } from "@/lib/telefono";
import { mensajeRecordatorio } from "@/lib/whatsapp";
import { recordar, recuerdo } from "@/lib/recuerdo";
import { supabase } from "@/lib/supabase";
import type { Appointment } from "@/lib/types";
import { useAccion, usePanel } from "./contexto";

const MAXIMO = 120;

/** Cerrar un día, unas vacaciones, o un día de todas las semanas. */
export function CerrarDias({ fecha, varios }: { fecha: string; varios?: boolean }) {
  const { id, base, hoy, min, cerrar } = usePanel();
  const { ocupado, hacer } = useAccion();
  const [desde, setDesde] = useState(fecha), [hasta, setHasta] = useState(fecha);
  const [cual, setCual] = useState<"dia" | "varios" | "siempre">(varios ? "varios" : "dia");
  const [error, setError] = useState<string | null>(null);
  const [avisarles, setAvisarles] = useState<Appointment[] | null>(null);
  const { data } = useProximos(id, hoy);
  const dia = diaSemana(fecha);
  const de = cual === "varios" ? desde : fecha, a = cual === "varios" ? hasta : fecha;
  const adentro = (f: string) => (cual === "siempre" ? diaSemana(f) === dia && f >= hoy : f >= de && f <= a);
  const turnos = (data ?? []).filter((t) => adentro(t.date) && vigente(t) && !esBloqueo(t) && !terminado(t, hoy, min));

  const guardar = (cancelarlos: boolean) => {
    const n = diasEntre(de, a);
    setError(null);
    if (cual === "varios" && n < 0) return setError("El último día tiene que ser después del primero.");
    if (n > MAXIMO) return setError(`Se pueden cerrar hasta ${MAXIMO} días de una vez.`);
    hacer(async () => {
      if (cual === "siempre") await dato(supabase.from("schedules").update({ active: false }).eq("employee_id", id).eq("day_of_week", dia));
      else {
        const dias = Array.from({ length: n + 1 }, (_, i) => sumarDias(de, i)).filter((f) => f >= hoy && (n === 0 || tramosDelDia(f, base.horarios, base.excepciones).length));
        if (dias.length) await dato(supabase.from("schedule_exceptions").upsert(dias.map((date) => ({ employee_id: id, date, is_closed: true, start_time: null, end_time: null })), { onConflict: "employee_id,date" }));
      }
      if (cancelarlos && turnos.length) await dato(supabase.from("appointments").update({ status: "cancelado" }).in("id", turnos.map((t) => t.id)));
      await Promise.all([refrescarBase(id), refrescarTurnos(id)]);
      const texto = cual === "siempre" ? `Los ${DIAS_PLURAL[dia]} quedan cerrados.` : n ? `Cerrado ${rango(de, a)}.` : `${mayuscula(nombreDia(fecha, hoy))} queda cerrado.`;
      const conTel = turnos.filter((t) => celular(t.client_phone, base.barbero.phone));
      if (cancelarlos && conTel.length) { avisar(texto); setAvisarles(conTel); } else { cerrar(); avisar(texto); }
    }, setError);
  };

  if (avisarles) return (
    <Hoja abierta cerrar={cerrar} titulo="Avisales a tus clientes">
      <p className="text-suave">Cancelaste sus turnos, pero ellos todavía no lo saben.</p>
      <ul className="lista mt-3">{avisarles.map((t) => <li key={t.id} className="flex min-h-18 items-center gap-3 py-2"><span className="min-w-0 flex-1 leading-snug"><span className="font-bold [overflow-wrap:anywhere]">{t.client_name}</span><span className="block text-[15px] text-suave">{mayuscula(nombreDia(t.date, hoy))}, {hora(t.start_time)}</span></span><a href={enlaceWhatsapp(celular(t.client_phone, base.barbero.phone))} target="_blank" rel="noreferrer" className={estiloBoton("lleno", true)}><MessageCircle className="size-5" aria-hidden="true" /> Escribirle</a></li>)}</ul>
      <Boton v="gris" className="mt-4 w-full" onClick={cerrar}>Listo</Boton>
    </Hoja>
  );
  return (
    <Hoja abierta cerrar={cerrar} titulo="Cerrar">
      <Opciones etiqueta="Qué cerrar" valor={cual} cambiar={setCual} lista={[["dia", `Solo ${fecha === hoy ? "hoy" : `el ${DIAS[dia]} ${numeroDia(fecha)}`}`], ["varios", "Varios días seguidos"], ["siempre", `Todos los ${DIAS_PLURAL[dia]}`]]} />
      {cual === "varios" && (
        <div className="mt-2 flex gap-2.5">
          <Campo etiqueta="Desde" type="date" value={desde} min={hoy} onChange={(e) => { if (e.target.value) { setDesde(e.target.value); if (hasta < e.target.value) setHasta(e.target.value); } }} className="min-w-0 flex-1" />
          <Campo etiqueta="Hasta" type="date" value={hasta} min={desde} onChange={(e) => { if (e.target.value) setHasta(e.target.value); }} className="min-w-0 flex-1" />
        </div>
      )}
      {turnos.length > 0 && (
        <div className="mt-4 rounded-canto bg-campo px-4.5 py-4">
          <p className="font-bold">{turnos.length === 1 ? "Hay 1 turno anotado" : `Hay ${turnos.length} turnos anotados`}</p>
          <ul className="mt-1.5 text-suave">{turnos.slice(0, 5).map((t) => <li key={t.id}>{t.client_name}, {cual === "dia" ? "" : `${nombreDia(t.date, hoy)} a las `}{hora(t.start_time)}</li>)}</ul>
          {turnos.length > 5 && <p className="text-suave">y {turnos.length - 5} más</p>}
        </div>
      )}
      <div className="mt-5 space-y-2.5">
        <MensajeError>{error}</MensajeError>
        {turnos.length ? <><Boton className="w-full" ocupado={ocupado} onClick={() => guardar(false)}>Cerrar y dejar {turnos.length === 1 ? "el turno" : "los turnos"}</Boton><Boton v="gris" className="w-full text-mal" ocupado={ocupado} onClick={() => guardar(true)}>Cerrar y cancelar {turnos.length === 1 ? "el turno" : `los ${turnos.length} turnos`}</Boton></> : <Boton className="w-full" ocupado={ocupado} onClick={() => guardar(false)}>Cerrar</Boton>}
      </div>
    </Hoja>
  );
}

/** Atender un día puntual en otro horario. */
export function HorarioDelDia({ fecha }: { fecha: string }) {
  const { id, base, hoy, cerrar } = usePanel();
  const { ocupado, hacer } = useAccion();
  const tramos = tramosDelDia(fecha, base.horarios, base.excepciones);
  const [desde, setDesde] = useState(aHora(tramos[0]?.de ?? 540)), [hasta, setHasta] = useState(aHora(tramos.at(-1)?.a ?? 1140));
  const [error, setError] = useState<string | null>(null);
  const especial = base.excepciones.some((e) => e.date === fecha);
  const terminar = async (texto: string) => { await ponerAlDia(id); cerrar(); avisar(texto); };
  function guardar(e: FormEvent) {
    e.preventDefault();
    if (!desde || !hasta || aMin(hasta) <= aMin(desde)) return setError("La hora de cierre tiene que ser después de la de apertura.");
    hacer(async () => {
      await dato(supabase.from("schedule_exceptions").upsert([{ employee_id: id, date: fecha, is_closed: false, start_time: desde, end_time: hasta }], { onConflict: "employee_id,date" }));
      await terminar(`${mayuscula(nombreDia(fecha, hoy))} atendés de ${hora(desde)} a ${hora(hasta)}.`);
    }, setError);
  }
  return (
    <Hoja abierta cerrar={cerrar} titulo={mayuscula(fecha === hoy ? "Hoy" : fechaLarga(fecha))}>
      <form onSubmit={guardar} className="space-y-5">
        <p className="text-suave">Vale solo para este día. Los demás siguen igual.</p>
        <div className="flex gap-2.5">
          <Campo etiqueta="Abrís a las" type="time" step={300} required grande value={desde} onChange={(e) => setDesde(e.target.value)} className="min-w-0 flex-1" />
          <Campo etiqueta="Cerrás a las" type="time" step={300} required grande value={hasta} onChange={(e) => setHasta(e.target.value)} className="min-w-0 flex-1" />
        </div>
        <MensajeError>{error}</MensajeError>
        <Boton type="submit" className="w-full" ocupado={ocupado}>Guardar</Boton>
        {especial && <Boton v="gris" className="w-full" ocupado={ocupado} onClick={() => hacer(async () => { await dato(supabase.from("schedule_exceptions").delete().eq("employee_id", id).eq("date", fecha)); await terminar("Volvió al horario de siempre."); }, setError)}>Volver al horario de siempre</Boton>}
      </form>
    </Hoja>
  );
}

const AVISADOS = "avisados";
/** Los recordatorios de un día: se abre WhatsApp con el mensaje listo y queda anotado a quién ya se le mandó. */
export function Recordatorios({ fecha }: { fecha: string }) {
  const { id, base, hoy, min, cerrar } = usePanel();
  const [hechos, setHechos] = useState(() => recuerdo<string[]>(AVISADOS) ?? []);
  const turnos = (useDia(id, fecha, hoy).turnos ?? []).filter((t) => vigente(t) && !esBloqueo(t) && !terminado(t, hoy, min));
  const marcar = (t: Appointment) => { const n = [...hechos.filter((x) => x !== t.id), t.id].slice(-300); setHechos(n); recordar(AVISADOS, n); };
  const faltan = turnos.filter((t) => celular(t.client_phone, base.barbero.phone) && !hechos.includes(t.id)).length;
  return (
    <Hoja abierta cerrar={cerrar} titulo={`Recordatorios de ${nombreDia(fecha, hoy)}`}>
      <p className="text-suave">{faltan ? `${cuantos(faltan, "cliente", "clientes")} sin avisar. Se abre WhatsApp con el mensaje escrito y vos lo mandás.` : "Ya les avisaste a todos los que tienen celular."}</p>
      <ul className="lista mt-3">
        {turnos.map((t) => {
          const tel = celular(t.client_phone, base.barbero.phone), listo = hechos.includes(t.id);
          return (
            <li key={t.id} className="flex min-h-18 items-center gap-3 py-2">
              <span className="min-w-0 flex-1 leading-snug"><span className="font-bold [overflow-wrap:anywhere]">{t.client_name}</span><span className="block text-[15px] text-suave">{hora(t.start_time)}{!tel && ", sin celular"}</span></span>
              {tel && <a onClick={() => marcar(t)} href={enlaceWhatsapp(tel, mensajeRecordatorio({ cliente: t.client_name.trim(), barbero: base.barbero.name, servicio: base.servicios.find((s) => s.id === t.service_id)?.name ?? "corte", fecha: t.date, hora: t.start_time }))} target="_blank" rel="noreferrer" className={estiloBoton(listo ? "gris" : "lleno", true)}>{listo ? <><Check className="size-5" aria-hidden="true" /> Avisado</> : <><MessageCircle className="size-5" aria-hidden="true" /> Avisarle</>}</a>}
            </li>
          );
        })}
      </ul>
    </Hoja>
  );
}
