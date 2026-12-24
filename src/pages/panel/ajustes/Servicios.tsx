import { useState, type FormEvent } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { Boton, Campo, Hoja, MensajeError } from "@/components/ui";
import { avisar } from "@/components/Avisos";
import { cambio, dato, refrescarBase } from "@/lib/datos";
import { minutos, plata } from "@/lib/formato";
import { mayuscula } from "@/lib/tiempo";
import { supabase } from "@/lib/supabase";
import { useTitulo } from "@/lib/useTitulo";
import type { Service } from "@/lib/types";
import { Cuerpo, Encabezado } from "../Encabezado";
import { useAccion, usePanel } from "../contexto";

export function Servicios() {
  useTitulo("Servicios y precios");
  const { base: { servicios }, abrir } = usePanel();
  const activos = servicios.filter((s) => s.active), quitados = servicios.filter((s) => !s.active);
  const lista = (l: Service[]) => (
    <ul className="lista">
      {l.map((s) => <li key={s.id}><button type="button" onClick={() => abrir({ tipo: "servicio", servicio: s })} className="group flex min-h-20 w-full items-center gap-3 py-3 text-left"><span className="min-w-0 flex-1 leading-snug"><span className="block text-[19px] font-bold [overflow-wrap:anywhere]">{mayuscula(s.name)}</span><span className="block text-[15px] text-suave">{minutos(s.duration_minutes)}</span></span><span className="titulo text-[1.7rem] tracking-normal">{plata(s.price)}</span><ChevronRight className="size-5.5 text-suave group-hover:text-tinta" aria-hidden="true" /></button></li>)}
    </ul>
  );
  return (
    <>
      <Encabezado titulo="Servicios y precios" volver="/panel/ajustes" />
      <Cuerpo className="max-w-3xl">
        {activos.length ? lista(activos) : <p className="text-lg">Cargá al menos un servicio para que te puedan sacar turno.</p>}
        <Boton v={activos.length ? "gris" : "lleno"} className="mt-4 w-full" onClick={() => abrir({ tipo: "servicio" })}><Plus className="size-6" aria-hidden="true" /> Agregar un servicio</Boton>
        {quitados.length > 0 && <><h2 className="mb-1 mt-10 text-suave">No se ven en tu página</h2>{lista(quitados)}</>}
      </Cuerpo>
    </>
  );
}

export function FormServicio({ servicio }: { servicio?: Service }) {
  const { id, cerrar } = usePanel();
  const { ocupado, hacer } = useAccion();
  const [nombre, setNombre] = useState(servicio?.name ?? ""), [precio, setPrecio] = useState(servicio ? String(servicio.price) : ""), [dura, setDura] = useState(String(servicio?.duration_minutes ?? 30));
  const [error, setError] = useState<string | null>(null);
  const terminar = async (texto: string) => { await refrescarBase(id); cerrar(); avisar(texto); };
  function guardar(e: FormEvent) {
    e.preventDefault();
    const n = nombre.trim().replace(/\s+/g, " "), p = Number(precio.replace(/\D/g, "")), m = Number(dura);
    const falta = !n ? "Falta el nombre." : precio.trim() === "" ? "Falta el precio." : !(m >= 5 && m <= 480) ? "La duración va de 5 minutos a 8 horas." : null;
    setError(falta);
    if (falta) return;
    const datos = { name: n, price: p, duration_minutes: m };
    hacer(async () => {
      if (servicio) await cambio(supabase.from("services").update(datos).eq("id", servicio.id).select("id"));
      else await dato(supabase.from("services").insert({ employee_id: id, ...datos }));
      await terminar(servicio ? "Guardado. Los turnos que ya estaban anotados no cambian." : `Agregaste ${n}.`);
    }, setError);
  }
  return (
    <Hoja abierta cerrar={cerrar} titulo={servicio ? "Cambiar servicio" : "Nuevo servicio"}>
      <form onSubmit={guardar} noValidate className="space-y-2.5">
        <Campo etiqueta="Nombre" value={nombre} maxLength={50} placeholder="Corte y barba" onChange={(e) => { setNombre(e.target.value); setError(null); }} />
        <div className="flex gap-2.5">
          <Campo etiqueta="Precio" inputMode="numeric" value={precio} placeholder="15000" onChange={(e) => { setPrecio(e.target.value); setError(null); }} className="min-w-0 flex-1" />
          <Campo etiqueta="Dura (minutos)" inputMode="numeric" value={dura} onChange={(e) => { setDura(e.target.value.replace(/\D/g, "")); setError(null); }} className="min-w-0 flex-1" />
        </div>
        <MensajeError>{error}</MensajeError>
        <Boton type="submit" className="!mt-5 w-full" ocupado={ocupado}>{ocupado ? "Guardando" : "Guardar"}</Boton>
        {servicio && <Boton v="gris" className="w-full" ocupado={ocupado} onClick={() => hacer(async () => { await cambio(supabase.from("services").update({ active: !servicio.active }).eq("id", servicio.id).select("id")); await terminar(servicio.active ? `${servicio.name} ya no se ve en tu página.` : `${servicio.name} se ve de nuevo.`); }, setError)}>{servicio.active ? "Sacarlo de mi página" : "Volver a mostrarlo"}</Boton>}
      </form>
    </Hoja>
  );
}
