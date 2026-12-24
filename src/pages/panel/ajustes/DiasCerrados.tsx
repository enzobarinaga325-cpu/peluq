import { CalendarX2 } from "lucide-react";
import { Boton, ENLACE, cx } from "@/components/ui";
import { avisar } from "@/components/Avisos";
import { dato, refrescarBase, type Base } from "@/lib/datos";
import { ponerAlDia } from "@/lib/fijos";
import { DIAS_PLURAL, SEMANA, aMin, diaSemana, fechaLarga, hora, mayuscula, rango, sumarDias } from "@/lib/tiempo";
import { supabase } from "@/lib/supabase";
import { useTitulo } from "@/lib/useTitulo";
import { Cuerpo, Encabezado } from "../Encabezado";
import { useAccion, usePanel } from "../contexto";

/** Los días de la semana que se vienen cerrando a mano una y otra vez, aunque figuren abiertos. */
export function cerradosDeCostumbre({ horarios, excepciones }: Base, hoy: string): number[] {
  const desde = sumarDias(hoy, -28), hasta = sumarDias(hoy, 28);
  return SEMANA.filter((d) => horarios.some((h) => h.active && h.day_of_week === d) && excepciones.filter((e) => e.is_closed && e.date >= desde && e.date <= hasta && diaSemana(e.date) === d).length >= 4);
}
export const enumerar = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} y ${l.at(-1)}` : l[0] ?? "");

/** Aviso con un toque para dejar de cerrar a mano. */
export function SugerirCierre({ dias }: { dias: number[] }) {
  const { id } = usePanel();
  const { ocupado, hacer } = useAccion();
  if (!dias.length) return null;
  const nombres = enumerar(dias.map((d) => `los ${DIAS_PLURAL[d]}`));
  return (
    <section className="blanca mb-5 rounded-[18px] p-5">
      <p className="leading-snug">Venís cerrando {nombres} a mano. Si los dejás cerrados siempre, no tenés que acordarte más.</p>
      <Boton chico className="mt-4" ocupado={ocupado} onClick={() => hacer(async () => { await dato(supabase.from("schedules").update({ active: false }).eq("employee_id", id).in("day_of_week", dias)); await refrescarBase(id); avisar(`${mayuscula(nombres)} quedan cerrados. Lo cambiás cuando quieras en Horarios.`); })}>Cerrar siempre {nombres}</Boton>
    </section>
  );
}

export function DiasCerrados() {
  useTitulo("Días cerrados");
  const { id, base, hoy, abrir } = usePanel();
  const { ocupado, hacer } = useAccion();
  const siempre = cerradosDeCostumbre(base, hoy), futuras = base.excepciones.filter((e) => e.date >= hoy);
  const grupos: { de: string; a: string }[] = [];
  for (const e of futuras.filter((x) => x.is_closed)) {
    const u = grupos.at(-1);
    if (u && sumarDias(u.a, 1) === e.date) u.a = e.date; else grupos.push({ de: e.date, a: e.date });
  }
  const especiales = futuras.filter((e) => !e.is_closed && e.start_time && e.end_time);
  const reabrir = (g: { de: string; a: string }) => hacer(async () => {
    await dato(supabase.from("schedule_exceptions").delete().eq("employee_id", id).eq("is_closed", true).gte("date", g.de).lte("date", g.a));
    await ponerAlDia(id);
    avisar(g.de === g.a ? `Abriste el ${fechaLarga(g.de)}.` : "Abriste esos días.");
  });
  return (
    <>
      <Encabezado titulo="Días cerrados" volver="/panel/ajustes" />
      <Cuerpo className="max-w-2xl">
        <SugerirCierre dias={siempre} />
        <Boton v={siempre.length ? "gris" : "lleno"} className="w-full" onClick={() => abrir({ tipo: "cerrar", fecha: hoy, varios: true })}><CalendarX2 className="size-5.5" aria-hidden="true" /> Cerrar días o vacaciones</Boton>
        {grupos.length > 0 ? (
          <ul className="lista mt-5">{grupos.map((g) => <li key={g.de} className="flex min-h-18 items-center gap-3 py-2"><span className="flex-1 font-semibold leading-snug">{mayuscula(rango(g.de, g.a))}</span><button type="button" disabled={ocupado} onClick={() => reabrir(g)} className={cx(ENLACE, "min-h-12 shrink-0 disabled:opacity-40")}>Abrir</button></li>)}</ul>
        ) : <p className="mt-6 text-suave">No tenés días cerrados por delante.</p>}
        {especiales.length > 0 && (
          <>
            <h2 className="titulo mb-1 mt-10 text-[2.1rem]">Con otro horario</h2>
            <ul className="lista">{especiales.map((e) => <li key={e.id}><button type="button" onClick={() => abrir({ tipo: "horario", fecha: e.date })} className="flex min-h-18 w-full items-center gap-3 py-2 text-left"><span className="flex-1 font-semibold leading-snug">{mayuscula(fechaLarga(e.date))}</span><span className="shrink-0 text-suave">{hora(aMin(e.start_time!))} a {hora(aMin(e.end_time!))}</span></button></li>)}</ul>
          </>
        )}
      </Cuerpo>
    </>
  );
}
