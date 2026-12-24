import { MapPin } from "lucide-react";
import { Instagram } from "@/components/iconos";
import { Nombre } from "@/components/Nombre";
import { Poste } from "@/components/Poste";
import { Avatar, Portada, cx } from "@/components/ui";
import { minutos as escrito, plata } from "@/lib/formato";
import { DIAS, ahora, diaSemana, mayuscula, numeroDia } from "@/lib/tiempo";

const HORAS = ["11:00", "11:45", "14:45", "16:15", "17:00", "18:15"];
const REDONDO = "flex size-10 items-center justify-center rounded-full bg-[#0a0a0a]/70 [&>svg]:size-5";

/** La página que ve el cliente, en chico: así cada uno mira cómo queda con su nombre y su color. */
export function Telefono({ nombre, servicio = "Corte", precio = 18000, minutos = 45, className }: { nombre: string; servicio?: string; precio?: number; minutos?: number; className?: string }) {
  const { hoy } = ahora();
  return (
    <div aria-hidden="true" className={cx("w-79 shrink-0 select-none rounded-[3.3rem] bg-[#1c1c1c] p-2 shadow-2xl shadow-black outline outline-[#3d3d3d]", className)}>
      <div className="relative h-156 overflow-hidden rounded-[2.8rem] bg-fondo">
        <span className="absolute inset-x-0 top-0 h-96"><Portada fundido="58%" /></span>
        <div className="relative flex justify-between px-5 pt-6"><Avatar nombre={nombre} className="size-12" /><span className="flex gap-2"><span className={REDONDO}><Instagram /></span><span className={REDONDO}><MapPin /></span></span></div>
        <div className="relative flex h-59 items-end gap-3.5 px-5"><Nombre como="p" texto={nombre} tope={84} alto={170} lugar={220} /><Poste ancho={23} alto={96} gira /></div>
        <p className="relative px-5 pb-4 pt-3 text-[15px]">Hoy atiende hasta las 20:00</p>
        <div className="relative mx-5 flex items-center gap-3 rounded-campo bg-panel px-4 py-3"><span className="min-w-0 flex-1 leading-tight"><span className="block truncate font-bold">{mayuscula(servicio.trim()) || "Corte"}</span><span className="block text-[13px] text-suave">{escrito(minutos)}</span></span><span className="titulo text-[1.6rem]">{plata(precio)}</span></div>
        <p className="titulo relative mx-5 pb-3 pt-5 text-[1.6rem]">Hoy, {DIAS[diaSemana(hoy)]} {numeroDia(hoy)}</p>
        <div className="relative mx-5 grid grid-cols-3 gap-1.5">{HORAS.map((h, i) => <span key={h} className={cx("numero flex h-12 items-center justify-center rounded-campo text-lg", i === 1 ? "bg-tinta text-fondo" : "bg-panel")}>{h}</span>)}</div>
      </div>
    </div>
  );
}
