import { useMemo, useState } from "react";
import { BellRing, ChevronRight, MessageCircle } from "lucide-react";
import { Boton, Hoja, MensajeError, cx, estiloBoton } from "@/components/ui";
import { avisar } from "@/components/Avisos";
import { cambio, dato, mensajeDe, refrescarBase, refrescarTurnos, useHistoria, useProximos } from "@/lib/datos";
import { clientesDe, esBloqueo, motivoDe, terminado, vigente } from "@/lib/agenda";
import { plata } from "@/lib/formato";
import { DIAS, DIAS_PLURAL, diaSemana, haceCuanto, hora, mayuscula, nombreDia, numeroDia } from "@/lib/tiempo";
import { celular, enlaceWhatsapp, telefonoLindo } from "@/lib/telefono";
import { mensajeRecordatorio } from "@/lib/whatsapp";
import { supabase } from "@/lib/supabase";
import type { Appointment } from "@/lib/types";
import { useAccion, usePanel } from "./contexto";

/** Deja libre el horario. Se puede deshacer mientras nadie lo ocupe. */
export async function liberar(id: string, t: Appointment, texto: string) {
  await cambio(supabase.from("appointments").update({ status: "cancelado" }).eq("id", t.id).select("id"));
  await refrescarTurnos(id);
  avisar(texto, { accion: { texto: "Deshacer", hacer: async () => {
    try { await cambio(supabase.from("appointments").update({ status: t.status }).eq("id", t.id).select("id")); } catch (e) { avisar(mensajeDe(e), { mal: true }); }
    refrescarTurnos(id);
  } } });
}

/** Un cliente fijo que deja de venir: se cancelan los turnos que faltan y la repetición queda apagada. Nada se borra. */
export async function dejarFijo(id: string, fijoId: string, porVenir: Appointment[]) {
  const ids = porVenir.filter((t) => t.recurring_id === fijoId && vigente(t)).map((t) => t.id);
  if (ids.length) await dato(supabase.from("appointments").update({ status: "cancelado" }).in("id", ids));
  await cambio(supabase.from("recurring_appointments").update({ active: false }).eq("id", fijoId).select("id"));
  await Promise.all([refrescarBase(id), refrescarTurnos(id)]);
}

export function VerTurno({ turno: t }: { turno: Appointment }) {
  const { id, base, hoy, min, abrir, cerrar } = usePanel();
  const { ocupado, hacer } = useAccion();
  const [error, setError] = useState<string | null>(null);
  const [preguntar, setPreguntar] = useState(false);
  const historia = useHistoria(id).data, proximos = useProximos(id, hoy).data;
  const bloqueo = esBloqueo(t), paso = terminado(t, hoy, min), dia = diaSemana(t.date);
  const tel = celular(t.client_phone, base.barbero.phone);
  const servicio = base.servicios.find((s) => s.id === t.service_id);
  const cliente = useMemo(() => (historia && !bloqueo ? clientesDe(historia, base.fijos, hoy, min, base.barbero.phone).find((c) => c.turnos.some((x) => x.id === t.id)) : undefined), [historia, bloqueo, base, hoy, min, t.id]);
  const nombre = t.client_name.trim() || "Sin nombre";

  const soloEste = () => hacer(async () => { await liberar(id, t, bloqueo ? "Listo, quedó libre." : paso ? `Marcaste que ${nombre} no vino.` : `Cancelaste el turno de ${nombre}.`); cerrar(); }, setError);
  const paraSiempre = () => hacer(async () => {
    await dejarFijo(id, t.recurring_id!, (proximos ?? []).filter((x) => !terminado(x, hoy, min)));
    cerrar();
    avisar(`${nombre} ya no tiene turno fijo.`);
  }, setError);

  return (
    <Hoja abierta cerrar={cerrar} titulo={bloqueo ? mayuscula(motivoDe(t)) || "Bloqueado" : nombre}>
      <p className="text-lg font-semibold">{mayuscula(nombreDia(t.date, hoy))}{t.date === hoy ? `, ${DIAS[dia]} ${numeroDia(t.date)}` : ""}, {hora(t.start_time)} a {hora(t.end_time)}</p>
      {bloqueo ? <p className="mt-1 text-suave">Nadie puede sacar turno en ese rato.</p> : (
        <div className="mt-1 space-y-0.5 text-suave">
          <p>{mayuscula(servicio?.name ?? "Turno")}, {plata(t.price)}</p>
          {t.client_phone.trim() && <p>{telefonoLindo(t.client_phone)}</p>}
          {t.recurring_id && <p>Turno fijo de todos los {DIAS_PLURAL[dia]}</p>}
          {t.source === "web" && !t.recurring_id && <p>Lo sacó desde tu página</p>}
        </div>
      )}
      {cliente && (cliente.turnos.length > 1 ? (
        <button type="button" onClick={() => abrir({ tipo: "cliente", clave: cliente.clave })} className="mt-5 flex min-h-16 w-full items-center gap-3 rounded-canto bg-campo px-4 py-3 text-left transition-colors hover:bg-linea">
          <span className="flex-1 leading-snug">{cliente.visitas ? `Vino ${cliente.visitas === 1 ? "1 vez" : `${cliente.visitas} veces`}, la última ${haceCuanto(cliente.ultima!, hoy)}` : "Todavía no vino nunca"}{cliente.cancelados > 0 && `. Canceló ${cliente.cancelados === 1 ? "1 vez" : `${cliente.cancelados} veces`}`}</span><ChevronRight className="size-5.5 shrink-0 text-suave" aria-hidden="true" />
        </button>
      ) : !paso && <p className="mt-5 rounded-canto bg-campo px-4 py-4">Es la primera vez que viene.</p>)}

      <div className="mt-5 space-y-2.5">
        <MensajeError>{error}</MensajeError>
        {preguntar ? (
          <div className="space-y-2.5">
            <p className="pb-1.5 text-lg font-semibold">{t.recurring_id && !paso ? "¿Solo este día o ya no viene más?" : paso ? "Se saca de tus números y queda como cancelado." : "El horario queda libre para otro."}{!paso && tel && " Acordate de avisarle."}</p>
            <Boton v="peligro" className="w-full" ocupado={ocupado} onClick={soloEste}>{paso ? "Sí, no vino" : t.recurring_id ? `Solo el ${DIAS[dia]} ${numeroDia(t.date)}` : "Sí, cancelar el turno"}</Boton>
            {t.recurring_id && !paso && <Boton v="gris" className="w-full text-mal" ocupado={ocupado} onClick={paraSiempre}>Todos los {DIAS_PLURAL[dia]}, ya no viene</Boton>}
            <Boton v="gris" className="w-full" disabled={ocupado} onClick={() => setPreguntar(false)}>No, lo dejo</Boton>
          </div>
        ) : (
          <>
            {tel && !bloqueo && <a href={enlaceWhatsapp(tel)} target="_blank" rel="noreferrer" className={cx(estiloBoton(), "w-full")}><MessageCircle className="size-5.5" aria-hidden="true" /> Escribirle por WhatsApp</a>}
            <div className="grid grid-cols-2 gap-2.5">
              <Boton v="gris" onClick={() => abrir({ tipo: "cambiar", turno: t })}>Cambiar</Boton>
              {bloqueo ? <Boton v="gris" ocupado={ocupado} onClick={soloEste}>Liberar</Boton> : <Boton v="gris" className="text-mal" onClick={() => setPreguntar(true)}>{paso ? "No vino" : "Cancelar"}</Boton>}
            </div>
            {tel && !bloqueo && !paso && <a href={enlaceWhatsapp(tel, mensajeRecordatorio({ cliente: nombre, barbero: base.barbero.name, servicio: servicio?.name ?? "corte", fecha: t.date, hora: t.start_time }))} target="_blank" rel="noreferrer" className="flex min-h-13 items-center justify-center gap-2.5 font-semibold"><BellRing className="size-5.5" aria-hidden="true" /> Mandarle el recordatorio</a>}
          </>
        )}
      </div>
    </Hoja>
  );
}
