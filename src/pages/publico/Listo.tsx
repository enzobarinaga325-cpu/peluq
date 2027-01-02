import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { CalendarPlus, MessageCircle } from "lucide-react";
import { ENLACE, cx, estiloBoton } from "@/components/ui";
import { Nombre } from "@/components/Nombre";
import { Poste } from "@/components/Poste";
import { minutos, plata } from "@/lib/formato";
import { aHora, aMin, ahora, fechaLarga, hora, mayuscula, nombreDia } from "@/lib/tiempo";
import { enlaceWhatsapp } from "@/lib/telefono";
import type { Barbero } from "@/lib/types";

export type Reservado = { fecha: string; hora: string; minutos: number; servicio: string; precio: number; nombre: string };

const compacta = (f: string, m: number) => `${f.replaceAll("-", "")}T${aHora(m).replace(":", "")}00`;
/** En iPhone y Mac se abre el calendario del aparato; en el resto, el de Google. */
function enlaceCalendario(b: Barbero, t: Reservado): string {
  const inicio = aMin(t.hora);
  if (/iPhone|iPad|Macintosh/.test(navigator.userAgent)) {
    return `/turno.ics?${new URLSearchParams({ f: t.fecha, h: t.hora, m: String(t.minutos), con: b.name, ...(b.address ? { en: b.address } : {}) })}`;
  }
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: `Turno con ${b.name}`, dates: `${compacta(t.fecha, inicio)}/${compacta(t.fecha, inicio + t.minutos)}`, ctz: "America/Argentina/Buenos_Aires", ...(b.address ? { location: b.address } : {}) })}`;
}

/** La confirmación: la hora, enorme, para que nadie se la olvide. */
export function Listo({ barbero, turno }: { barbero: Barbero; turno: Reservado }) {
  const titulo = useRef<HTMLDivElement>(null);
  useEffect(() => titulo.current?.focus({ preventScroll: true }), []);
  const agenda = enlaceCalendario(barbero, turno);
  const cerca = nombreDia(turno.fecha, ahora().hoy);
  return (
    <>
      <div className="franjas h-2.5" aria-hidden="true" />
      <div className="mx-auto max-w-[30rem] px-6 pb-12 pt-9 max-[350px]:px-4">
        <main className="animate-aparecer">
          <div ref={titulo} tabIndex={-1} className="outline-none"><Nombre texto={`Listo, ${turno.nombre.split(" ")[0]}`} tope={92} lugar={340} /></div>
          <p className="mt-4 text-lg">{barbero.name} te espera</p>
          <div className="blanca mt-6 rounded-[20px] px-5 pb-5 pt-5">
            <p className="text-lg font-bold">{/^(Hoy|Mañana)/i.test(cerca) ? `${mayuscula(cerca)}, ${fechaLarga(turno.fecha)}` : mayuscula(fechaLarga(turno.fecha))}</p>
            <div className="mt-3 flex items-center justify-between gap-4"><p className="titulo text-[calc(clamp(5.5rem,30vw,8.4rem)*var(--talle))] leading-[0.8] tracking-[-0.02em]">{hora(turno.hora)}</p><Poste ancho={22} alto={78} className="solo-negro" /></div>
            <p className="mt-4 text-suave">{mayuscula(turno.servicio)}, {minutos(turno.minutos)}, {plata(turno.precio)}</p>
            {barbero.address && <p className="text-suave">{barbero.address}</p>}
          </div>
        </main>
        <div className="mt-2.5 space-y-2.5">
          <a href={agenda} target={agenda.startsWith("/") ? undefined : "_blank"} rel="noreferrer" className={cx(estiloBoton("gris"), "w-full")}><CalendarPlus className="size-6" aria-hidden="true" /> Agendarlo en el celular</a>
          {barbero.phone && <a href={enlaceWhatsapp(barbero.phone)} target="_blank" rel="noreferrer" className={cx(estiloBoton("gris"), "w-full")}><MessageCircle className="size-6" aria-hidden="true" /> Escribirle por WhatsApp</a>}
        </div>
        <p className="mt-7 text-suave">¿No podés venir? <Link to="mis-turnos" className={cx(ENLACE, "text-tinta")}>Cancelalo acá</Link> y le queda libre a otro.</p>
        <p className="mt-2"><Link to="." state={null} className={estiloBoton("texto")}>Sacar otro turno</Link></p>
      </div>
    </>
  );
}
