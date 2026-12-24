import { useMemo, useState, type FormEvent } from "react";
import { ChevronRight, MessageCircle, Repeat } from "lucide-react";
import { Boton, Campo, Cargando, Elegir, Hoja, MensajeError, cx, estiloBoton } from "@/components/ui";
import { avisar } from "@/components/Avisos";
import { dato, useHistoria, useProximos } from "@/lib/datos";
import { clientesDe, terminado, vigente } from "@/lib/agenda";
import { cambiarFijo, listaDeDias, ponerAlDia } from "@/lib/fijos";
import { minutos, plata } from "@/lib/formato";
import { DIAS, DIAS_PLURAL, MESES, SEMANA, aHora, aMin, diasEntre, haceCuanto, hora, mayuscula, mesDe, nombreDia, numeroDia } from "@/lib/tiempo";
import { celular, enlaceWhatsapp, telefonoLindo } from "@/lib/telefono";
import { supabase } from "@/lib/supabase";
import { nuevoId } from "@/lib/id";
import type { RecurringAppointment } from "@/lib/types";
import { dejarFijo } from "./VerTurno";
import { useAccion, usePanel } from "./contexto";

/** Cada cuánto suele venir: el intervalo del medio entre sus visitas. */
function ritmo(fechas: string[]): string | null {
  const d = fechas.slice(1).map((f, i) => diasEntre(fechas[i], f)).filter((n) => n > 0).sort((a, b) => a - b);
  if (d.length < 2) return null;
  const n = d[Math.floor(d.length / 2)];
  return n < 10 ? "todas las semanas" : n < 45 ? `cada ${Math.round(n / 7)} semanas` : `cada ${Math.round(n / 30)} meses`;
}

export function VerCliente({ clave }: { clave: string }) {
  const { id, base, hoy, min, abrir, cerrar } = usePanel();
  const { data } = useHistoria(id);
  const [todos, setTodos] = useState(false);
  const c = useMemo(() => (data ? clientesDe(data, base.fijos, hoy, min, base.barbero.phone).find((x) => x.clave === clave) : undefined), [data, base, hoy, min, clave]);
  if (!c) return <Hoja abierta cerrar={cerrar} titulo="Cliente">{data ? <p>No encontramos sus turnos.</p> : <Cargando className="min-h-40" />}</Hoja>;
  const hechos = c.turnos.filter((t) => vigente(t) && terminado(t, hoy, min)), cada = ritmo(hechos.map((t) => t.date));
  const lista = [...c.turnos].reverse().filter((t) => t !== c.proximo), ver = todos ? lista : lista.slice(0, 6);
  return (
    <Hoja abierta cerrar={cerrar} titulo={c.nombre}>
      {c.telefono && <p className="text-lg font-semibold">{telefonoLindo(c.telefono)}</p>}
      <p className="mt-1 text-suave">{c.visitas ? `Vino ${c.visitas === 1 ? "1 vez" : `${c.visitas} veces`}${cada ? `, suele venir ${cada}` : ""}. La última, ${haceCuanto(c.ultima!, hoy)}.` : "Todavía no vino nunca."}{c.cancelados > 0 && ` Canceló ${c.cancelados === 1 ? "1 vez" : `${c.cancelados} veces`}.`}</p>
      <div className="mt-5 grid gap-2.5">
        {c.proximo && <button type="button" onClick={() => abrir({ tipo: "turno", turno: c.proximo! })} className="flex min-h-17 items-center gap-3 rounded-canto bg-campo px-4 py-3 text-left transition-colors hover:bg-linea"><span className="flex-1 leading-snug"><span className="block text-[15px] text-suave">Próximo turno</span><span className="text-lg font-bold">{mayuscula(nombreDia(c.proximo.date, hoy))} a las {hora(c.proximo.start_time)}</span></span><ChevronRight className="size-5.5 shrink-0 text-suave" aria-hidden="true" /></button>}
        {c.fijo && <button type="button" onClick={() => abrir({ tipo: "fijo", fijo: c.fijo! })} className="flex min-h-17 items-center gap-3 rounded-canto bg-campo px-4 py-3 text-left transition-colors hover:bg-linea"><Repeat className="size-5.5 shrink-0" aria-hidden="true" /><span className="flex-1 font-semibold leading-snug">Viene todos los {DIAS_PLURAL[c.fijo.day_of_week]} a las {hora(c.fijo.start_time)}</span><ChevronRight className="size-5.5 shrink-0 text-suave" aria-hidden="true" /></button>}
        {c.telefono && <a href={enlaceWhatsapp(c.telefono)} target="_blank" rel="noreferrer" className={estiloBoton()}><MessageCircle className="size-5.5" aria-hidden="true" /> Escribirle por WhatsApp</a>}
        <Boton v="gris" onClick={() => abrir({ tipo: "anotar", nombre: c.nombre, telefono: c.telefono ?? "" })}>Anotarle un turno</Boton>
      </div>
      {lista.length > 0 && (
        <>
          <h3 className="titulo mt-8 text-2xl">Sus turnos</h3>
          <ul className="lista mt-1.5">{ver.map((t) => <li key={t.id} className={cx("flex min-h-12 items-center gap-3", !vigente(t) && "text-suave")}><span className="flex-1">{numeroDia(t.date)} de {MESES[mesDe(t.date)]}{t.date.slice(0, 4) !== hoy.slice(0, 4) && ` de ${t.date.slice(0, 4)}`}, {hora(t.start_time)}</span><span className={vigente(t) ? "font-bold" : ""}>{vigente(t) ? plata(t.price) : "canceló"}</span></li>)}</ul>
          {lista.length > ver.length && <Boton v="texto" onClick={() => setTodos(true)}>Ver los {lista.length}</Boton>}
        </>
      )}
    </Hoja>
  );
}

/** Un cliente que viene todas las semanas a la misma hora. */
export function FormFijo({ fijo }: { fijo?: RecurringAppointment }) {
  const { id, base, hoy, min, cerrar } = usePanel();
  const { ocupado, hacer } = useAccion();
  const servicios = base.servicios.filter((s) => s.active || s.id === fijo?.service_id);
  const [nombre, setNombre] = useState(fijo?.client_name ?? ""), [tel, setTel] = useState(fijo?.client_phone ?? "");
  const [servicio, setServicio] = useState(fijo?.service_id ?? servicios[0]?.id ?? "");
  const [dia, setDia] = useState(fijo?.day_of_week ?? 5), [horario, setHorario] = useState(fijo ? aHora(aMin(fijo.start_time)) : "");
  const [error, setError] = useState<string | null>(null), [preguntar, setPreguntar] = useState(false), [idNuevo] = useState(nuevoId);
  const porVenir = (useProximos(id, hoy).data ?? []).filter((t) => !terminado(t, hoy, min));

  function guardar(e: FormEvent) {
    e.preventDefault();
    const limpio = nombre.trim().replace(/\s+/g, " ");
    const falta = !limpio ? "Falta el nombre." : !horario ? "Falta la hora." : !servicio ? "Primero cargá un servicio en Ajustes." : tel.trim() && !celular(tel, base.barbero.phone) && tel !== fijo?.client_phone ? "Ese celular no está completo. Corregilo o dejalo vacío." : null;
    setError(falta);
    if (falta) return;
    const regla = { client_name: limpio, client_phone: celular(tel, base.barbero.phone) ?? tel.trim(), service_id: servicio, day_of_week: dia, start_time: horario };
    hacer(async () => {
      let quedaron: string[] = [];
      if (fijo) quedaron = await cambiarFijo(base, fijo, regla, porVenir);
      else await dato(supabase.from("recurring_appointments").upsert({ id: idNuevo, employee_id: id, ...regla }));
      const { ocupados } = await ponerAlDia(id);
      cerrar();
      avisar(`${limpio} tiene turno todos los ${DIAS_PLURAL[dia]} a las ${hora(horario)}.${quedaron.length ? ` ${mayuscula(listaDeDias(quedaron, hoy))} quedó como estaba.` : ocupados.length ? ` Menos ${listaDeDias(ocupados, hoy)}, que ya estaba ocupado.` : ""}`);
    }, setError);
  }
  return (
    <Hoja abierta cerrar={cerrar} titulo={fijo ? "Turno fijo" : "Nuevo turno fijo"}>
      <form onSubmit={guardar} noValidate className="space-y-2.5">
        <Campo etiqueta="Nombre" value={nombre} autoComplete="off" autoCapitalize="words" maxLength={80} onChange={(e) => { setNombre(e.target.value); setError(null); }} />
        <Campo etiqueta="Celular (si lo tenés)" type="tel" inputMode="tel" autoComplete="off" maxLength={25} value={tel} onChange={(e) => { setTel(e.target.value); setError(null); }} />
        <div className="flex gap-2.5">
          <Elegir etiqueta="Todos los" value={dia} onChange={(e) => setDia(Number(e.target.value))} className="min-w-0 flex-1">{SEMANA.map((d) => <option key={d} value={d}>{DIAS[d]}</option>)}</Elegir>
          <Campo etiqueta="A las" type="time" step={300} value={horario} onChange={(e) => { setHorario(e.target.value); setError(null); }} className="min-w-0 flex-1" />
        </div>
        {servicios.length > 1 && <Elegir etiqueta="Servicio" value={servicio} onChange={(e) => setServicio(e.target.value)}>{servicios.map((s) => <option key={s.id} value={s.id}>{mayuscula(s.name)}, {minutos(s.duration_minutes)}, {plata(s.price)}</option>)}</Elegir>}
        <MensajeError>{error}</MensajeError>
        <Boton type="submit" className="!mt-5 w-full" ocupado={ocupado}>{ocupado ? "Guardando" : "Guardar"}</Boton>
        {fijo && (preguntar ? (
          <div className="space-y-3 pt-3"><p className="font-semibold">Se cancelan los turnos que tenía por venir. Los que ya vino quedan en tus números.</p>
            <Boton v="peligro" className="w-full" ocupado={ocupado} onClick={() => hacer(async () => { await dejarFijo(id, fijo.id, porVenir); cerrar(); avisar(`${fijo.client_name} ya no tiene turno fijo.`); }, setError)}>Sí, ya no viene más</Boton></div>
        ) : <Boton v="gris" className="w-full text-mal" onClick={() => setPreguntar(true)}>Ya no viene más</Boton>)}
      </form>
    </Hoja>
  );
}
