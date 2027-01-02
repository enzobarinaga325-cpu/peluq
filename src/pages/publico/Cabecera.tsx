import { useState, type ReactNode } from "react";
import { MapPin } from "lucide-react";
import { Avatar, Foto, Portada, cx } from "@/components/ui";
import { Nombre } from "@/components/Nombre";
import { Poste } from "@/components/Poste";
import { Instagram } from "@/components/iconos";
import type { Diseno } from "@/lib/diseno";
import { PORTADA_DE_SIEMPRE, fotoDe } from "@/lib/foto";
import type { Barbero } from "@/lib/types";

export const instagramDe = (b: Barbero) => { const u = b.instagram?.replace(/^@/, ""); return u ? { usuario: u, url: `https://instagram.com/${u}` } : null; };
export const mapaDe = (b: Barbero) => b.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.address)}` : null;

/** Lo que dice si está atendiendo, o cuándo vuelve. */
export type Atencion = { texto: string; abierto?: true };
type Datos = { barbero: Barbero; atencion: Atencion };

/** Instagram y cómo llegar, en redondeles sobre la foto. */
function Redes({ barbero, como, className }: { barbero: Barbero; como: string; className?: string }) {
  const insta = instagramDe(barbero), mapa = mapaDe(barbero);
  const redondo = cx("flex size-12 items-center justify-center rounded-full transition-colors [&>svg]:size-5.5", como);
  if (!insta && !mapa) return null;
  return (
    <span className={cx("flex gap-2.5", className)}>
      {insta && <a href={insta.url} target="_blank" rel="noreferrer" aria-label={`Instagram: ${insta.usuario}`} className={redondo}><Instagram /></a>}
      {mapa && <a href={mapa} target="_blank" rel="noreferrer" aria-label={`Cómo llegar: ${barbero.address}`} className={redondo}><MapPin aria-hidden="true" /></a>}
    </span>
  );
}
const OSCURO = "bg-[#0a0a0a]/70 text-white hover:bg-[#0a0a0a]";
const SUELTO = "-mx-1.5 hover:opacity-70 [&>svg]:size-6.5";

/** Su foto, o la de siempre si no puso ninguna o no carga. */
export function Imagen({ diseno, url, filtro, className, posicion }: { diseno: Diseno; url: string | null; filtro?: (luz: number) => string; className?: string; posicion?: string }) {
  const [lista, setLista] = useState(false), [rota, setRota] = useState(false);
  const propia = url && !rota, usar = propia ? url : PORTADA_DE_SIEMPRE; // la de siempre va en blanco y negro
  return <Foto key={usar} url={usar} alt="" posicion={posicion ?? (propia ? undefined : "50% 40%")} alCargar={() => setLista(true)} alFallar={() => setRota(true)} filtro={propia ? filtro?.(fotoDe(url)!.luz) : (diseno === "afiche" ? enTinta() : enGris(0.85))} className={cx("transition-opacity duration-700", lista ? "opacity-100" : "opacity-0", className)} />;
}
/** Cómo se revela la foto en cada diseño. `luz` es cuánto hay que oscurecerla (lib/fotos.ts). */
export const enGris = (luz: number) => `grayscale(1) contrast(1.12) brightness(${Math.min(1.08, luz * 1.15)})`;
/** En colores, pero un poco más calma: las fotos de celular vienen muy subidas. */
export const enColor = () => "saturate(0.72) contrast(1.06)";
export const enTinta = () => "grayscale(1) contrast(1.2) brightness(1.05)";
const Logo = ({ barbero, className }: { barbero: Barbero; className?: string }) => <span className="min-h-14">{barbero.logo_url && <Avatar nombre={barbero.name} url={barbero.logo_url} className={cx("size-14 lg:size-18", className)} />}</span>;
const FILA = "relative flex items-start justify-between px-5 pt-5 lg:p-9";

/** Negro: su foto, su nombre enorme y el poste, que gira si está atendiendo. */
function Negro({ barbero, atencion: { texto, abierto } }: Datos) {
  const dos = barbero.name.trim().includes(" ");
  return (
    <header id="portada" className="relative lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
      <Portada url={barbero.background_url} />
      <span aria-hidden="true" className="absolute inset-y-0 right-0 w-44 bg-linear-to-r from-transparent to-fondo max-lg:hidden" />
      <div className={FILA}><Logo barbero={barbero} /><Redes barbero={barbero} como={OSCURO} /></div>
      <div className="aire relative flex items-end gap-4 px-6 max-[350px]:px-4 lg:mt-auto lg:px-9">
        <Nombre texto={barbero.name} tope={104} className="lg:hidden" />
        <Nombre texto={barbero.name} tope={168} lugar={480} className="max-lg:hidden" como="p" />
        <Poste ancho={30} alto={dos ? 136 : 100} gira={abierto} className="mb-0.5 lg:hidden" />
        <Poste ancho={50} alto={dos ? 226 : 160} gira={abierto} className="mb-1.5 mr-10 max-lg:hidden" />
      </div>
      <p className="relative px-6 pb-6 pt-4 text-lg max-[350px]:px-4 lg:px-9 lg:pb-10 lg:pt-6 lg:text-2xl">{texto}</p>
    </header>
  );
}

/** Revista: la foto es la tapa y el nombre va arriba de todo, de lado a lado. */
function Revista({ barbero, atencion }: Datos) {
  return (
    <header id="portada" className="relative isolate flex h-[clamp(330px,54svh,520px)] flex-col justify-between overflow-hidden bg-[#161412] text-white lg:sticky lg:top-0 lg:h-dvh">
      <Imagen diseno="revista" url={barbero.background_url} filtro={enColor} className="absolute inset-0 -z-10" />
      <span aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(rgb(12_10_9/0.62),transparent_46%,transparent_62%,rgb(12_10_9/0.72))]" />
      <div className="px-5 pt-4 max-[350px]:px-4 lg:px-9 lg:pt-8">
        <Nombre texto={barbero.name} tope={150} alto={150} lugar={350} className="lg:hidden" />
        <Nombre texto={barbero.name} tope={190} alto={170} lugar={568} className="max-lg:hidden" como="p" />
      </div>
      <div className="flex items-center gap-3.5 px-5 pb-4 max-[350px]:px-4 lg:px-9 lg:pb-8">
        {barbero.logo_url && <Avatar nombre={barbero.name} url={barbero.logo_url} className="size-12 lg:size-16" />}
        <p className="flex-1 text-lg font-bold leading-tight lg:text-2xl">{atencion.texto}</p>
        <Redes barbero={barbero} como={SUELTO} />
      </div>
    </header>
  );
}

/** Clásico: un cartel esmaltado, con su filete, el nombre al centro y la foto abajo. */
function Clasico({ barbero, atencion }: Datos) {
  return (
    <header id="portada" className="relative bg-(--tono) p-2.5 text-(--en-tono) lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:p-5">
      <div className="flex flex-col border-[2.5px] border-current p-1 lg:min-h-0 lg:flex-1 lg:p-1.5">
        <div className="flex flex-col items-center border border-current lg:min-h-0 lg:flex-1">
          <div className="letrero w-full px-4 pb-5 pt-6 text-center lg:px-10 lg:pb-9 lg:pt-11">
            {barbero.logo_url && <Avatar nombre={barbero.name} url={barbero.logo_url} className="mx-auto mb-4 size-16 lg:mb-6 lg:size-22" />}
            <Nombre texto={barbero.name} tope={74} alto={138} lugar={318} className="lg:hidden" />
            <Nombre texto={barbero.name} tope={126} alto={240} lugar={500} className="max-lg:hidden" como="p" />
            <p className="mt-3.5 flex items-center justify-center gap-3 text-[17px] font-bold before:h-0.5 before:w-7 before:bg-current after:h-0.5 after:w-7 after:bg-current lg:mt-6 lg:text-2xl">{atencion.texto}</p>
          </div>
          <div className="relative h-[clamp(130px,21svh,210px)] w-full overflow-hidden border-t border-current lg:h-auto lg:min-h-0 lg:flex-1"><Imagen diseno="clasico" url={barbero.background_url} filtro={enGris} className="absolute inset-0" /></div>
        </div>
      </div>
    </header>
  );
}

/** Estudio: el nombre grande a la izquierda y la foto en blanco y negro, con una franja de su color. */
function Estudio({ barbero, atencion }: Datos) {
  return (
    <header id="portada" className="relative lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
      <div className="px-6 pb-5 pt-5 max-[350px]:px-4 lg:px-10 lg:pb-9 lg:pt-9">
        <div className="mb-5 flex min-h-12 items-center gap-3 lg:mb-10">
          {barbero.logo_url && <Avatar nombre={barbero.name} url={barbero.logo_url} className="size-12 lg:size-16" />}
          <p className="flex-1 text-[17px] font-semibold leading-tight lg:text-xl">{atencion.texto}</p>
          <Redes barbero={barbero} como={SUELTO} />
        </div>
        <Nombre texto={barbero.name} tope={82} alto={140} lugar={342} className="lg:hidden" />
        <Nombre texto={barbero.name} tope={138} alto={250} lugar={560} className="max-lg:hidden" como="p" />
      </div>
      <div className="flex h-[clamp(180px,28svh,280px)] lg:h-auto lg:min-h-0 lg:flex-1">
        <span aria-hidden="true" className="w-[16%] bg-(--tono)" />
        <span className="relative flex-1 overflow-hidden"><Imagen diseno="estudio" url={barbero.background_url} filtro={enGris} className="absolute inset-0" /></span>
      </div>
    </header>
  );
}

/** Afiche: su nombre de lado a lado y la foto impresa en una sola tinta. */
function Afiche({ barbero, atencion }: Datos) {
  const arriba = barbero.logo_url || barbero.instagram || barbero.address;
  return (
    <header id="portada" className="relative isolate bg-fondo lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
      {arriba && <div className={cx(FILA, "items-center px-6 pb-3.5 max-[350px]:px-4 lg:px-9 lg:pb-5")}><Logo barbero={barbero} /><Redes barbero={barbero} como={SUELTO} /></div>}
      <div className={cx("px-6 max-[350px]:px-4 lg:px-9", !arriba && "pt-7 lg:pt-12")}>
        <Nombre texto={barbero.name} tope={190} alto={230} lugar={342} className="lg:hidden" />
        <Nombre texto={barbero.name} tope={300} alto={270} lugar={560} className="max-lg:hidden" como="p" />
      </div>
      <UnaTinta url={barbero.background_url} className="mt-4 h-[clamp(190px,30svh,290px)] lg:mt-6 lg:h-auto lg:min-h-0 lg:flex-1" />
      <p className="px-6 pt-4 text-lg font-bold max-[350px]:px-4 lg:px-9 lg:py-6 lg:text-2xl">{atencion.texto}</p>
    </header>
  );
}
/** La foto impresa en su color: las sombras quedan de la tinta y las luces, del papel. */
export const UnaTinta = ({ url, className }: { url: string | null; className?: string }) => (
  <span aria-hidden="true" className={cx("relative isolate block overflow-hidden bg-[#f4f1ea]", className)}>
    <Imagen diseno="afiche" url={url} filtro={enTinta} className="absolute inset-0" />
    <span className="absolute inset-0 bg-(--sombra) mix-blend-lighten" />
    <span className="absolute inset-0 bg-(--papel) mix-blend-multiply" />
  </span>
);

/** Sastre: la foto en colores, entera y sin nada encima, y el nombre abajo. */
function Sastre({ barbero, atencion }: Datos) {
  return (
    <header id="portada" className="relative lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
      <div className="relative h-[clamp(230px,42svh,420px)] overflow-hidden bg-panel lg:h-auto lg:min-h-0 lg:flex-1"><Imagen diseno="sastre" url={barbero.background_url} filtro={enColor} className="absolute inset-0" /></div>
      <div className="px-6 pt-5.5 max-[350px]:px-4 lg:px-10 lg:pb-8 lg:pt-8">
        <div className="flex items-center gap-3.5 lg:gap-5">
          {barbero.logo_url && <Avatar nombre={barbero.name} url={barbero.logo_url} className="size-13 lg:size-18" />}
          <div className="min-w-0 flex-1">
            <Nombre texto={barbero.name} tope={barbero.logo_url ? 34 : 42} alto={84} lugar={barbero.logo_url ? 275 : 342} className="lg:hidden" />
            <Nombre texto={barbero.name} tope={62} alto={124} lugar={barbero.logo_url ? 450 : 560} className="max-lg:hidden" como="p" />
          </div>
        </div>
        <div className="mt-1.5 flex min-h-12 items-center justify-between lg:mt-3"><p className="text-[17px] text-suave lg:text-xl">{atencion.texto}</p><Redes barbero={barbero} como={SUELTO} /></div>
      </div>
    </header>
  );
}

/** Cómo se acomoda cada diseño: la cabecera y el aire que lleva abajo. */
export const FORMAS: Record<Diseno, { Cabecera: (d: Datos) => ReactNode; hoja?: string }> = {
  negro: { Cabecera: Negro },
  revista: { Cabecera: Revista, hoja: "pt-5 lg:pt-0" },
  clasico: { Cabecera: Clasico, hoja: "pt-6 lg:pt-0" },
  estudio: { Cabecera: Estudio, hoja: "pt-5 lg:pt-0" },
  afiche: { Cabecera: Afiche, hoja: "pt-5 lg:pt-0" },
  sastre: { Cabecera: Sastre, hoja: "pt-3 lg:pt-0" },
};
