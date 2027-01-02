import type { CSSProperties, ReactNode } from "react";
import { Calendar } from "lucide-react";
import { Avatar, Portada, cx } from "@/components/ui";
import { Nombre } from "@/components/Nombre";
import { Poste } from "@/components/Poste";
import { DISENOS, LetraDeTitulos, variables, type Diseno } from "@/lib/diseno";
import { plata } from "@/lib/formato";
import { mayuscula } from "@/lib/tiempo";
import type { Barbero, Service } from "@/lib/types";
import { Imagen, UnaTinta, enColor, enGris } from "@/pages/publico/Cabecera";

/** Su página en chiquito, con ese diseño: su nombre, su foto y su color. Todo se mide en `em`, así crece con la caja. */
export function Muestra({ diseno: d, barbero, servicio }: { diseno: Diseno; barbero: Barbero; servicio?: Service }) {
  const url = barbero.background_url;
  const logo = (c?: string) => barbero.logo_url && <Avatar nombre={barbero.name} url={barbero.logo_url} className={cx("size-[3.4em]", c)} />;
  const nombre = (tope: number, alto: number, lugar = 21) => <Nombre como="span" em texto={barbero.name} tope={tope} alto={alto} lugar={lugar} />;
  const atiende = <span className="mt-[0.5em] block text-[1.1em] text-suave">Hoy atiende hasta las 19:00</span>;
  const cuerpo = (
    <>
      <span className="casilla sola flex items-center rounded-canto bg-panel px-[1.1em] py-[0.8em]">
        <span className="min-w-0 flex-1 truncate text-[1.2em] font-bold">{servicio ? mayuscula(servicio.name) : "Corte"}</span><span className="titulo text-[calc(1.9em*var(--talle))]">{plata(servicio?.price ?? 15000)}</span>
      </span>
      <span className="mt-[1.3em] flex items-center"><span className="titulo flex-1 text-[calc(2.1em*var(--talle))]">Hoy, martes 22</span><span className="flex size-[3.1em] items-center justify-center rounded-campo bg-realce"><Calendar className="size-[1.5em]" /></span></span>
      <span className="horas mt-[1em] grid grid-cols-3 gap-[0.5em]">
        {["11:00", "11:45", "14:45", "16:15", "17:00", "18:30"].map((h, i) => <span key={h} className={cx("numero hora flex h-[2.6em] items-center justify-center rounded-campo !text-[1.4em]", i === 1 ? "elegida bg-boton text-en-boton" : "bg-panel")}>{h}</span>)}
      </span>
    </>
  );
  const dentro: Record<Diseno, ReactNode> = {
    negro: (
      <>
        <span className="relative block h-[26em]"><Portada url={url} /><span className="absolute left-[1.2em] top-[1.2em]">{logo()}</span>
          <span className="absolute inset-x-[1.5em] bottom-[3.2em] flex items-end gap-[1em]">{nombre(6.5, 15)}<span className="[&>svg]:h-[9em] [&>svg]:w-auto"><Poste ancho={30} alto={118} /></span></span>
          <span className="absolute bottom-[1em] left-[1.35em] text-[1.1em]">Hoy atiende hasta las 19:00</span>
        </span>
        <span className="block px-[1.5em] pt-[0.5em]">{cuerpo}</span>
      </>
    ),
    revista: (
      <>
        <span className="relative block h-[27em] bg-[#161412] text-white"><Imagen diseno="revista" url={url} filtro={enColor} className="absolute inset-0" /><span className="absolute inset-0 bg-[linear-gradient(rgb(12_10_9/0.62),transparent_46%,transparent_62%,rgb(12_10_9/0.72))]" />
          <span className="absolute inset-x-[1.25em] top-[1em]">{nombre(9.4, 9.4, 21.9)}</span><span className="absolute inset-x-[1.1em] bottom-[1em] flex items-center gap-[0.8em]">{logo("size-[3em]")}<span className="text-[1.15em] font-bold">Hoy atiende hasta las 19:00</span></span>
        </span>
        <span className="block px-[1.5em] pt-[1.3em]">{cuerpo}</span>
      </>
    ),
    clasico: (
      <>
        <span className="block bg-(--tono) p-[0.6em] text-(--en-tono)"><span className="block border-[0.16em] border-current p-[0.25em]"><span className="block border-[0.07em] border-current">
          <span className="letrero block px-[1em] pb-[1.2em] pt-[1.5em] text-center">{logo("mx-auto mb-[0.8em]")}<span className="block">{nombre(4.6, 8.6, 19.8)}</span><span className="mt-[0.9em] block text-[1.05em] font-bold">Hoy atiende hasta las 19:00</span></span>
          <span className="relative block h-[9em] overflow-hidden border-t-[0.07em] border-current"><Imagen diseno="clasico" url={url} filtro={enGris} className="absolute inset-0" /></span>
        </span></span></span>
        <span className="block px-[1.5em] pt-[1.5em]">{cuerpo}</span>
      </>
    ),
    estudio: (
      <>
        <span className="block px-[1.5em] pb-[1.2em] pt-[1.3em]"><span className="mb-[1.2em] flex items-center gap-[0.8em]">{logo("size-[3em]")}<span className="text-[1.1em] font-semibold">Hoy atiende hasta las 19:00</span></span>{nombre(5.1, 8.7, 21.3)}</span>
        <span className="flex h-[13em]"><span className="w-[16%] bg-(--tono)" /><span className="relative flex-1 overflow-hidden"><Imagen diseno="estudio" url={url} filtro={enGris} className="absolute inset-0" /></span></span>
        <span className="block px-[1.5em] pt-[1.3em]">{cuerpo}</span>
      </>
    ),
    afiche: (
      <>
        <span className="block px-[1.5em] pt-[1.3em]">{logo("mb-[0.8em]")}{nombre(11, 14)}</span>
        <UnaTinta url={url} className="mt-[1em] h-[12em]" /><span className="block px-[1.35em] pt-[0.8em] text-[1.1em] font-bold">Hoy atiende hasta las 19:00</span><span className="block px-[1.5em] pt-[1.2em]">{cuerpo}</span>
      </>
    ),
    sastre: (
      <>
        <span className="relative block h-[20em] overflow-hidden"><Imagen diseno="sastre" url={url} filtro={enColor} className="absolute inset-0" /></span>
        <span className="flex items-center gap-[0.9em] px-[1.5em] pb-[1.2em] pt-[1.4em]">{logo()}<span className="min-w-0 flex-1">{nombre(barbero.logo_url ? 2.1 : 2.6, 5.2, barbero.logo_url ? 17 : 21)}{atiende}</span></span><span className="block px-[1.5em]">{cuerpo}</span>
      </>
    ),
  };
  return (
    <span aria-hidden="true" className="pointer-events-none block select-none [container-type:inline-size]">
      <LetraDeTitulos value={DISENOS[d].letra}>
        <span data-diseno={d === "negro" ? undefined : d} style={variables(d, barbero) as CSSProperties} className="relative isolate block aspect-[9/15] overflow-hidden rounded-[14px] bg-fondo text-left font-medium text-tinta">
          <span className="muestra absolute inset-0 block text-[calc(100cqw/24.4)] leading-[1.4]">{dentro[d]}</span>
        </span>
      </LetraDeTitulos>
    </span>
  );
}
