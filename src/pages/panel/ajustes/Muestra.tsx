import type { CSSProperties, ReactNode } from "react";
import { Calendar } from "lucide-react";
import { Avatar, Portada, cx } from "@/components/ui";
import { Nombre } from "@/components/Nombre";
import { Poste } from "@/components/Poste";
import { DISENOS, LetraDeTitulos, variables, type Diseno } from "@/lib/diseno";
import { colorDe } from "@/lib/franja";
import { plata } from "@/lib/formato";
import { mayuscula } from "@/lib/tiempo";
import type { Barbero, Service } from "@/lib/types";
import { Imagen, tonoAfiche, tonoNeon, tonoVidrio } from "@/pages/publico/Cabecera";

/** Su página en chiquito, con ese diseño: su nombre, su foto y su color. Todo se mide en `em`, así crece con la caja. */
export function Muestra({ diseno: d, barbero, servicio }: { diseno: Diseno; barbero: Barbero; servicio?: Service }) {
  const url = barbero.background_url, color = colorDe(barbero);
  const logo = (c?: string) => barbero.logo_url && <Avatar nombre={barbero.name} url={barbero.logo_url} className={cx("size-[3.4em]", c)} />;
  const nombre = (tope: number, alto: number, lugar = 21) => <Nombre como="span" em texto={barbero.name} tope={tope} alto={alto} lugar={lugar} />;
  const atiende = <span className="mt-[0.5em] block text-[1.1em] text-suave">Hoy atiende hasta las 19:00</span>;
  const cuerpo = (
    <>
      <span className="flex items-center rounded-canto bg-panel px-[1.1em] py-[0.8em]">
        <span className="min-w-0 flex-1 truncate text-[1.2em] font-bold">{servicio ? mayuscula(servicio.name) : "Corte"}</span><span className="titulo text-[calc(1.9em*var(--talle))]">{plata(servicio?.price ?? 15000)}</span>
      </span>
      <span className="mt-[1.3em] flex items-center"><span className="titulo flex-1 text-[calc(2.1em*var(--talle))]">Hoy, martes 22</span><span className="flex size-[3.1em] items-center justify-center rounded-campo bg-realce"><Calendar className="size-[1.5em]" /></span></span>
      <span className="mt-[1em] grid grid-cols-3 gap-[0.5em]">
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
    neon: (
      <span className="relative block bg-[radial-gradient(80%_26em_at_50%_13em,color-mix(in_srgb,var(--franja)_26%,transparent),transparent)] px-[1.6em] pt-[1.7em]">
        <span className="tubo relative block h-[19em] overflow-hidden rounded-[2.8em] bg-panel"><Imagen diseno="neon" url={url} filtro={tonoNeon} className="absolute inset-0" /><span className="absolute inset-0 bg-franja opacity-60 mix-blend-color" /><span className="absolute left-[1em] top-[1em]">{logo()}</span></span>
        <span className="mb-[1.3em] mt-[1.6em] block">{nombre(2.9, 6)}{atiende}</span>{cuerpo}
      </span>
    ),
    vidrio: (
      <>
        <span className="absolute inset-0"><Imagen diseno="vidrio" url={url} filtro={tonoVidrio} className="absolute inset-0" /></span><span className="absolute left-[1.2em] top-[1.2em]">{logo()}</span>
        <span className="vidriera absolute inset-x-[0.75em] top-[15em] block h-[40em] rounded-[2.1em]"><span className="relative block p-[1.4em]"><span className="mb-[1.2em] block border-b pb-[1.1em]">{nombre(3.1, 6.4, 19)}{atiende}</span>{cuerpo}</span></span>
      </>
    ),
    claro: (
      <>
        <span className="relative block h-[21em]"><Imagen diseno="claro" url={url} className="absolute inset-0" /><span className="absolute left-[1.2em] top-[1.2em]">{logo()}</span></span>
        <span className="relative -mt-[2.2em] block rounded-t-[2.1em] bg-fondo px-[1.5em] pt-[1.7em]"><span className="mb-[1.3em] block">{nombre(3.9, 7.8)}{atiende}</span>{cuerpo}</span>
      </>
    ),
    afiche: (
      <>
        <span className="block px-[1.5em] pb-[1em] pt-[1.3em]">{logo("mb-[0.8em]")}{nombre(11, 14)}</span>
        <span className="relative block h-[11em] overflow-hidden mix-blend-multiply"><Imagen diseno="afiche" url={url} filtro={tonoAfiche} className="absolute inset-0" /></span>
        <span className="block bg-tinta px-[1.35em] py-[0.7em] text-[1.1em] font-bold text-fondo">Hoy atiende hasta las 19:00</span><span className="block px-[1.5em] pt-[1.4em]">{cuerpo}</span>
      </>
    ),
    salon: (
      <>
        <span className="relative block p-[0.85em]"><span className="relative block h-[17em] overflow-hidden rounded-[2em] bg-realce"><Imagen diseno="salon" url={url} className="absolute inset-0" /></span><Avatar nombre={barbero.name} url={barbero.logo_url} className="absolute -bottom-[2em] left-1/2 size-[6.2em] -translate-x-1/2 border-[0.3em] border-fondo" /></span>
        <span className="block px-[1.5em] pt-[2.9em]"><span className="mb-[1.4em] block text-center">{nombre(3.6, 7.6)}{atiende}</span>{cuerpo}</span>
      </>
    ),
  };
  return (
    <span aria-hidden="true" className="pointer-events-none block select-none [container-type:inline-size]">
      <LetraDeTitulos value={DISENOS[d].letra}>
        <span data-diseno={d === "negro" ? undefined : d} style={variables(d, color) as CSSProperties} className="relative isolate block aspect-[9/15] overflow-hidden rounded-[14px] bg-fondo text-left font-medium text-tinta">
          <span className="muestra absolute inset-0 block text-[calc(100cqw/24.4)] leading-[1.4]">{dentro[d]}</span>
        </span>
      </LetraDeTitulos>
    </span>
  );
}
