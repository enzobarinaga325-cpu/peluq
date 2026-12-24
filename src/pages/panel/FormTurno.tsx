import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Calendar } from "lucide-react";
import { Boton, Calendario, Campo, ENLACE, ETIQUETA, Elegir, Hoja, MensajeError, Opciones, Tilde, cx } from "@/components/ui";
import { avisar } from "@/components/Avisos";
import { cambio, dato, refrescarTurnos, useDia, useHistoria, useProximos } from "@/lib/datos";
import { BLOQUEO, clientesDe, esBloqueo, motivoDe, terminado, vigente, type Cliente } from "@/lib/agenda";
import { cambiarFijo, listaDeDias, ponerAlDia } from "@/lib/fijos";
import { minutos, plano, plata } from "@/lib/formato";
import { DIAS, DIAS_PLURAL, aHora, aMin, diaSemana, fechaLarga, hora, mayuscula, nombreDia, numeroDia } from "@/lib/tiempo";
import { horariosLibres, ocupadosDe, tramosDelDia } from "@/lib/turnos";
import { celular, telefonoLindo } from "@/lib/telefono";
import { supabase } from "@/lib/supabase";
import { nuevoId } from "@/lib/id";
import { useAccion, usePanel, type Ventana } from "./contexto";

/** Los clientes que coinciden con lo que se va escribiendo. */
function Sugerencias({ texto, elegir }: { texto: string; elegir: (c: Cliente) => void }) {
  const { id, base, hoy, min } = usePanel();
  const { data } = useHistoria(id);
  const clientes = useMemo(() => (data ? clientesDe(data, base.fijos, hoy, min, base.barbero.phone).sort((a, b) => b.turnos.length - a.turnos.length) : []), [data, base, hoy, min]);
  const busco = plano(texto);
  const lista = busco.length < 2 ? [] : clientes.filter((c) => plano(c.nombre).split(" ").some((p) => p.startsWith(busco)) || plano(c.nombre).startsWith(busco)).slice(0, 4);
  if (!lista.length || (lista.length === 1 && lista[0].nombre === texto)) return null;
  return (
    <ul aria-label="Clientes que ya vinieron" className="lista mt-1.5 overflow-hidden rounded-campo bg-realce">
      {lista.map((c) => <li key={c.clave}><button type="button" onClick={() => elegir(c)} className="flex min-h-13 w-full items-center gap-3 px-4 text-left hover:bg-linea"><span className="min-w-0 flex-1 truncate font-semibold">{c.nombre}</span><span className="text-[15px] text-suave">{c.telefono ? telefonoLindo(c.telefono) : "sin celular"}</span></button></li>)}
    </ul>
  );
}

const Reloj = ({ etiqueta, valor, cambiar, id }: { etiqueta: string; valor: number | null; cambiar: (m: number) => void; id: string }) => (
  <Campo id={id} etiqueta={etiqueta} type="time" step={300} required grande value={valor === null ? "" : aHora(valor)} onChange={(e) => { if (e.target.value) cambiar(aMin(e.target.value)); }} className="min-w-0 flex-1" />
);

export function FormTurno({ v }: { v: Extract<Ventana, { tipo: "anotar" | "cambiar" }> }) {
  const { id, base, hoy, min, cerrar } = usePanel();
  const { ocupado, hacer } = useAccion();
  const antes = v.tipo === "cambiar" ? v.turno : null, nuevo = v.tipo === "anotar" ? v : null;
  const bloquear = antes ? esBloqueo(antes) : !!nuevo?.bloquear;
  const servicios = base.servicios.filter((s) => s.active || s.id === antes?.service_id);
  const [servicioId, setServicioId] = useState(antes?.service_id ?? servicios[0]?.id ?? "");
  const servicio = servicios.find((s) => s.id === servicioId);
  const [fecha, setFecha] = useState(antes?.date ?? nuevo?.fecha ?? hoy);
  const [elegida, setElegida] = useState<number | null>(antes ? aMin(antes.start_time) : nuevo?.hora ?? null);
  const [dura, setDura] = useState(antes ? aMin(antes.end_time) - aMin(antes.start_time) : bloquear ? 60 : servicio?.duration_minutes ?? 30);
  const [precio, setPrecio] = useState(String(Number(antes ? antes.price ?? 0 : servicio?.price ?? 0)));
  const [nombre, setNombre] = useState(antes ? (bloquear ? motivoDe(antes) : antes.client_name) : nuevo?.nombre ?? "");
  const [tel, setTel] = useState(antes?.client_phone ?? nuevo?.telefono ?? "");
  const [semanal, setSemanal] = useState(false), [idNuevo] = useState(nuevoId);
  const [alcance, setAlcance] = useState<"este" | "todos">("este");
  const [error, setError] = useState<string | null>(null);

  const { turnos } = useDia(id, fecha, hoy);
  const proximos = useProximos(id, hoy).data;
  const otros = (turnos ?? []).filter((t) => vigente(t) && t.id !== antes?.id);
  const tramos = tramosDelDia(fecha, base.horarios, base.excepciones);
  const libres = horariosLibres(tramos, ocupadosDe(fecha, otros), dura, fecha === hoy ? min : -1);
  const inicio = elegida ?? libres[0] ?? null;
  const choca = inicio === null ? undefined : otros.find((t) => aMin(t.start_time) < inicio + dura && inicio < aMin(t.end_time));
  const ojo = inicio === null ? null : choca ? `Se pisa con ${esBloqueo(choca) ? "un rato bloqueado" : choca.client_name} (${hora(choca.start_time)} a ${hora(choca.end_time)}).` : bloquear ? null : !tramos.length ? "Ese día figura cerrado en tu página. Lo podés anotar igual." : !tramos.some((t) => inicio >= t.de && inicio + dura <= t.a) ? "Es fuera de tu horario. Lo podés anotar igual." : null;
  const dias = DIAS_PLURAL[diaSemana(fecha)];
  const cambiarServicio = (s: string) => { setServicioId(s); const x = servicios.find((y) => y.id === s); if (x) { setDura(x.duration_minutes); setPrecio(String(x.price)); } };

  function guardar(e: FormEvent) {
    e.preventDefault();
    const limpio = nombre.trim().replace(/\s+/g, " ");
    const falta = !bloquear && !limpio ? "Falta el nombre." : inicio === null ? "Falta la hora." : dura <= 0 ? "La hora de fin tiene que ser después del comienzo." : inicio + dura > 24 * 60 ? "No puede pasar de la medianoche." : choca ? ojo : tel.trim() && !celular(tel, base.barbero.phone) && !antes && !bloquear ? "Ese celular no está completo. Corregilo o dejalo vacío." : null;
    setError(falta);
    if (falta || inicio === null) return;
    const datos = {
      service_id: bloquear ? null : servicio?.id ?? null, client_name: bloquear ? (limpio ? `${BLOQUEO}: ${limpio}` : BLOQUEO) : limpio, client_phone: bloquear ? "" : celular(tel, base.barbero.phone) ?? tel.trim(),
      date: fecha, start_time: aHora(inicio), end_time: aHora(inicio + dura), price: bloquear ? 0 : Math.max(0, Math.round(Number(precio.replace(/\D/g, "")) || 0)),
    };
    const cuando = `${nombreDia(fecha, hoy)} a las ${hora(inicio)}`;
    hacer(async () => {
      if ((semanal || (antes?.recurring_id && alcance === "todos")) && servicio) {
        const regla = { service_id: servicio.id, client_name: datos.client_name, client_phone: datos.client_phone, day_of_week: diaSemana(fecha), start_time: datos.start_time };
        const fijo = base.fijos.find((f) => f.id === antes?.recurring_id);
        let quedaron: string[] = [];
        if (fijo) quedaron = await cambiarFijo(base, fijo, regla, (proximos ?? []).filter((t) => !terminado(t, hoy, min)));
        else await dato(supabase.from("recurring_appointments").upsert({ id: idNuevo, employee_id: id, ...regla }));
        const { ocupados } = await ponerAlDia(id);
        cerrar();
        return avisar(`${limpio} tiene turno todos los ${dias} a las ${hora(inicio)}.${quedaron.length ? ` ${mayuscula(listaDeDias(quedaron, hoy))} quedó como estaba.` : ocupados.length ? ` Menos ${listaDeDias(ocupados, hoy)}, que ya estaba ocupado.` : ""}`);
      }
      if (!antes) await dato(supabase.from("appointments").upsert({ id: idNuevo, employee_id: id, ...datos }));
      else if (antes.recurring_id && fecha !== antes.date) {
        // Un turno fijo que se corre de día queda suelto; en su día original se marca cancelado para que no se vuelva a anotar solo.
        await dato(supabase.from("appointments").upsert({ id: idNuevo, employee_id: id, ...datos }));
        await cambio(supabase.from("appointments").update({ status: "cancelado" }).eq("id", antes.id).select("id"));
      } else await cambio(supabase.from("appointments").update(datos).eq("id", antes.id).neq("status", "cancelado").select("id"), "Ese turno ya no está: lo cancelaron recién. Anotalo de nuevo.");
      await refrescarTurnos(id);
      cerrar();
      avisar(bloquear ? `Bloqueaste ${nombreDia(fecha, hoy)} de ${hora(inicio)} a ${hora(inicio + dura)}.` : antes ? `Listo, ${limpio} quedó para ${cuando}.` : `Anotaste a ${limpio}, ${cuando}.`);
    }, setError);
  }

  return (
    <Hoja abierta cerrar={cerrar} titulo={bloquear ? (antes ? "Cambiar el rato bloqueado" : "Bloquear un rato") : antes ? "Cambiar el turno" : "Anotar un turno"}>
      <form onSubmit={guardar} noValidate className="space-y-5">
        <div className="space-y-2.5">
          <Calendario valor={fecha} cambiar={(f) => { setFecha(f); if (nuevo && !bloquear) setElegida(null); setError(null); }} etiqueta={`Día: ${fechaLarga(fecha)}. Cambiar`}>
            <span aria-hidden="true" className="flex items-center gap-3 rounded-campo bg-campo px-4 py-2.5"><span className="min-w-0 flex-1"><span className={ETIQUETA}>Día</span><span className="block text-lg font-semibold">{mayuscula(fecha === hoy ? `hoy, ${DIAS[diaSemana(fecha)]} ${numeroDia(fecha)}` : fechaLarga(fecha))}</span></span><Calendar className="size-6 shrink-0" /></span>
          </Calendario>
          {bloquear ? (
            <div className="flex gap-2.5"><Reloj id="desde" etiqueta="Desde" valor={inicio} cambiar={setElegida} /><Reloj id="hasta" etiqueta="Hasta" valor={inicio === null ? null : Math.min(inicio + dura, 1439)} cambiar={(m) => { if (inicio === null) setElegida(m - dura); else setDura(m - inicio); }} /></div>
          ) : (
            <div>
              <Reloj id="hora" etiqueta="Hora" valor={inicio} cambiar={(m) => { setElegida(m); setError(null); }} />
              {libres.length > 0 && (
                <div role="group" aria-label="Horarios libres" className="-mx-5 mt-2.5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:max-h-31 sm:flex-wrap sm:overflow-y-auto sm:px-0">
                  {libres.map((h) => <button key={h} type="button" aria-pressed={h === inicio} ref={h === inicio ? (b) => { b?.scrollIntoView({ inline: "center", block: "nearest" }); } : undefined} onClick={() => { setElegida(h); setError(null); }} className={cx("numero min-h-12 shrink-0 rounded-campo px-4 text-xl transition-[scale,background-color] active:scale-95", h === inicio ? "bg-tinta text-fondo" : "bg-campo hover:bg-linea")}>{hora(h)}</button>)}
                </div>
              )}
            </div>
          )}
          {ojo && <p className={cx("pt-1 font-semibold", choca ? "text-mal" : "text-ojo")}>{ojo}</p>}
        </div>

        {bloquear ? <Campo etiqueta="Motivo (solo lo ves vos)" value={nombre} maxLength={40} onChange={(e) => setNombre(e.target.value)} placeholder="Comida, trámite" /> : (
          <div className="space-y-2.5">
            <div>
              <Campo etiqueta="Nombre" value={nombre} autoFocus={nuevo?.hora !== undefined && !nuevo.nombre} autoComplete="off" autoCapitalize="words" maxLength={80} enterKeyHint="next" onChange={(e) => { setNombre(e.target.value); setError(null); }} />
              {!antes && <Sugerencias texto={nombre} elegir={(c) => { setNombre(c.nombre); if (c.telefono) setTel(c.telefono); }} />}
            </div>
            <Campo etiqueta="Celular (si lo tenés)" type="tel" inputMode="tel" autoComplete="off" maxLength={25} value={tel} onChange={(e) => { setTel(e.target.value); setError(null); }} />
            {servicios.length > 1 && <Elegir etiqueta="Servicio" value={servicioId} onChange={(e) => cambiarServicio(e.target.value)}>{servicios.map((s) => <option key={s.id} value={s.id}>{mayuscula(s.name)}, {minutos(s.duration_minutes)}, {plata(s.price)}</option>)}</Elegir>}
            {!antes && servicio && <Tilde marcado={semanal} cambiar={setSemanal}>Repetir todos los {dias}</Tilde>}
            {antes?.recurring_id && <Opciones etiqueta="Qué cambiar" valor={alcance} cambiar={setAlcance} lista={[["este", "Cambiar solo este día"], ["todos", `Cambiar todos los ${dias}`]]} />}
            {!semanal && alcance === "este" && (
              <details className="group">
                <summary className="flex min-h-12 list-none items-center gap-2.5 [&::-webkit-details-marker]:hidden"><span className="min-w-0 flex-1 text-suave">{plata(precio.replace(/\D/g, ""))}, {minutos(dura)}</span><span className={cx(ENLACE, "group-open:hidden")}>Cambiar</span></summary>
                <div className="mt-1 flex gap-2.5"><Campo etiqueta="Precio" inputMode="numeric" value={precio} onChange={(e) => setPrecio(e.target.value)} className="flex-1" /><Campo etiqueta="Minutos" inputMode="numeric" value={String(dura || "")} onChange={(e) => setDura(Number(e.target.value.replace(/\D/g, "")) || 0)} className="flex-1" /></div>
              </details>
            )}
          </div>
        )}
        <MensajeError>{error !== ojo && error}</MensajeError>
        <Boton type="submit" className="w-full" ocupado={ocupado}>{ocupado ? "Guardando" : antes ? "Guardar" : bloquear ? "Bloquear" : "Anotar"}</Boton>
        {bloquear && !antes && <p className="text-[15px] text-suave">¿Parás todos los días a la misma hora? Cargalo como corte en <Link to="/panel/ajustes/horarios" className={cx(ENLACE, "text-tinta")}>tus horarios</Link>.</p>}
      </form>
    </Hoja>
  );
}
