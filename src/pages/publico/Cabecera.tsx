import { useState, type ReactNode } from "react";
import { MapPin } from "lucide-react";
import { Avatar, Foto, Portada, cx } from "@/components/ui";
import { Nombre } from "@/components/Nombre";
import { Poste } from "@/components/Poste";
import { Instagram } from "@/components/iconos";
import { DISENOS, type Diseno } from "@/lib/diseno";
import { fotoDe } from "@/lib/foto";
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
const SOBRE_FOTO = "bg-white text-[#161412] shadow-[0_2px_14px_rgb(0_0_0/0.16)] hover:bg-[#eee]";

/** Su foto, o la del diseño si no puso ninguna o no carga. */
export function Imagen({ diseno, url, filtro, className, posicion }: { diseno: Diseno; url: string | null; filtro?: (luz: number) => string; className?: string; posicion?: string }) {
  const [lista, setLista] = useState(false), [rota, setRota] = useState(false);
  const propia = url && !rota, usar = propia ? url : DISENOS[diseno].foto;
  return <Foto key={usar} url={usar} alt="" posicion={posicion ?? (propia ? undefined : "50% 40%")} alCargar={() => setLista(true)} alFallar={() => setRota(true)} filtro={filtro?.(propia ? fotoDe(url)!.luz : 0.85)} className={cx("transition-opacity duration-700", lista ? "opacity-100" : "opacity-0", className)} />;
}
/** Cómo se revela la foto en cada diseño. `luz` es cuánto hay que oscurecerla (lib/fotos.ts). */
export const tonoNeon = (luz: number) => `grayscale(1) contrast(1.2) brightness(${Math.min(1, luz)})`;
export const tonoVidrio = (luz: number) => `brightness(${Math.min(1, luz * 1.3)})`;
export const tonoAfiche = () => "grayscale(1) contrast(1.25) brightness(1.35)";
/** Un punto de color que se ve mientras atiende. */
const Punto = ({ atencion, className }: { atencion: Atencion; className?: string }) => atencion.abierto ? <span aria-hidden="true" className={cx("mr-2.5 inline-block size-2.5 rounded-full bg-franja align-[0.06em]", className)} /> : null;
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

/** Neón: la foto en un marco prendido, teñida con su color. */
function Neon({ barbero, atencion }: Datos) {
  return (
    <header id="portada" className="relative px-6.5 pt-7 max-[350px]:px-4.5 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:p-14">
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[125%] bg-[radial-gradient(75%_52%_at_50%_34%,color-mix(in_srgb,var(--franja)_26%,transparent),transparent)] lg:-inset-x-20" />
      <div className="tubo relative h-[clamp(230px,43svh,400px)] overflow-hidden rounded-[46px] bg-panel lg:h-auto lg:min-h-0 lg:flex-1">
        <Imagen diseno="neon" url={barbero.background_url} filtro={tonoNeon} className="absolute inset-0" />
        <span aria-hidden="true" className="absolute inset-0 bg-franja opacity-60 mix-blend-color" />
        <span aria-hidden="true" className="absolute inset-0 shadow-[inset_0_0_70px_color-mix(in_srgb,var(--franja)_55%,transparent)]" />
        {barbero.logo_url && <Avatar nombre={barbero.name} url={barbero.logo_url} className="absolute left-4 top-4 size-14 lg:left-7 lg:top-7 lg:size-18" />}
        <Redes barbero={barbero} como={OSCURO} className="absolute bottom-4 right-4 lg:bottom-7 lg:right-7" />
      </div>
      <div className="relative pb-6 pt-7 lg:pb-0 lg:pt-10">
        <Nombre texto={barbero.name} tope={46} alto={96} lugar={335} className="lg:hidden" />
        <Nombre texto={barbero.name} tope={76} alto={150} lugar={520} className="max-lg:hidden" como="p" />
        <p className="mt-2.5 text-lg text-suave lg:text-xl"><Punto atencion={atencion} className="bg-(--tubo) shadow-[0_0_10px_2px_var(--franja)]" />{atencion.texto}</p>
      </div>
    </header>
  );
}

/** Vidrio: la foto queda quieta atrás de toda la página. */
function Vidrio({ barbero, atencion }: Datos) {
  return (
    <header id="portada" className="relative lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
      <span aria-hidden="true" className="fixed inset-x-0 top-0 block h-lvh">
        <Imagen diseno="vidrio" url={barbero.background_url} filtro={tonoVidrio} className="absolute inset-0" />
        <span className="absolute inset-0 bg-[linear-gradient(rgb(16_14_13/0.42),transparent_20%,transparent_45%,rgb(16_14_13/0.66))]" />
      </span>
      <div className={FILA}><Logo barbero={barbero} /><Redes barbero={barbero} como="bg-[#100e0d]/45 text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.2)] backdrop-blur-md hover:bg-[#100e0d]/70" /></div>
      <div className="h-[clamp(120px,32svh,290px)] lg:hidden" />
      <div className="relative mt-auto px-12 pb-14 max-lg:hidden">
        <Nombre texto={barbero.name} tope={104} lugar={520} como="p" />
        <p className="mt-4 text-2xl"><Punto atencion={atencion} />{atencion.texto}</p>
      </div>
    </header>
  );
}

/** Claro: la foto en colores, y una hoja blanca que la tapa de a poco. */
function Claro({ barbero }: Datos) {
  return (
    <header id="portada" className="relative h-[clamp(250px,44svh,410px)] lg:sticky lg:top-0 lg:h-dvh lg:p-5">
      <div className="relative h-full overflow-hidden bg-realce lg:rounded-[34px]">
        <Imagen diseno="claro" url={barbero.background_url} className="absolute inset-0" />
        <div className={FILA}><Logo barbero={barbero} className="shadow-[0_2px_14px_rgb(0_0_0/0.16)]" /><Redes barbero={barbero} como={SOBRE_FOTO} /></div>
      </div>
    </header>
  );
}

/** Afiche: su nombre de lado a lado y la foto impresa sobre su color. */
function Afiche({ barbero, atencion }: Datos) {
  const arriba = barbero.logo_url || barbero.instagram || barbero.address;
  const foto = (
    <span aria-hidden="true" className="relative block min-h-0 flex-1 overflow-hidden mix-blend-multiply">
      <Imagen diseno="afiche" url={barbero.background_url} filtro={tonoAfiche} className="absolute inset-0" />
    </span>
  );
  return (
    <header id="portada" className="relative isolate bg-fondo lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
      {arriba && <div className={cx(FILA, "items-center px-6 pb-3.5 max-[350px]:px-4 lg:px-9 lg:pb-5")}><Logo barbero={barbero} /><Redes barbero={barbero} como="bg-tinta text-fondo" /></div>}
      <div className={cx("px-6 max-[350px]:px-4 lg:px-9", !arriba && "pt-7 lg:pt-12")}>
        <Nombre texto={barbero.name} tope={190} alto={230} lugar={342} className="lg:hidden" />
        <Nombre texto={barbero.name} tope={300} alto={270} lugar={560} className="max-lg:hidden" como="p" />
      </div>
      <div className="mt-4 flex h-[clamp(190px,30svh,290px)] lg:mt-6 lg:h-auto lg:min-h-0 lg:flex-1">{foto}</div>
      <p className="bg-tinta px-6 py-3.5 text-lg font-bold text-fondo max-[350px]:px-4 lg:px-9 lg:py-5 lg:text-2xl">{atencion.texto}</p>
    </header>
  );
}

/** Salón: todo al centro, con el logo sobre el borde de la foto. */
function Salon({ barbero }: Datos) {
  return (
    <header id="portada" className="relative px-3.5 pt-3.5 lg:sticky lg:top-0 lg:h-dvh lg:p-5">
      <div className="relative h-[clamp(200px,36svh,340px)] overflow-hidden rounded-[32px] bg-realce lg:h-full lg:rounded-[44px]">
        <Imagen diseno="salon" url={barbero.background_url} className="absolute inset-0" />
      </div>
      <Avatar nombre={barbero.name} url={barbero.logo_url} className="absolute -bottom-12 left-1/2 size-26 -translate-x-1/2 border-5 border-fondo lg:hidden" />
    </header>
  );
}

const Titulo = ({ barbero, atencion, tope, alto }: Datos & { tope: number; alto: number }) => (
  <div>
    <Nombre texto={barbero.name} tope={tope} alto={alto} lugar={340} />
    <p className="mt-2 text-lg text-suave"><Punto atencion={atencion} />{atencion.texto}</p>
  </div>
);

/** Cómo se acomoda cada diseño: la cabecera, lo que va arriba del formulario y la hoja donde va todo eso. */
export const FORMAS: Record<Diseno, { Cabecera: (d: Datos) => ReactNode; Arriba?: (d: Datos) => ReactNode; hoja?: string }> = {
  negro: { Cabecera: Negro },
  neon: { Cabecera: Neon },
  vidrio: {
    Cabecera: Vidrio, hoja: "vidriera mx-3 mb-3 rounded-[34px] pt-6.5 max-[350px]:mx-2 lg:my-5 lg:ml-0 lg:mr-5 lg:pt-0",
    Arriba: (d) => <div className="mb-5 border-b pb-5 lg:hidden"><Titulo {...d} tope={50} alto={104} /></div>,
  },
  claro: { Cabecera: Claro, hoja: "-mt-9 rounded-t-[34px] bg-fondo pt-7 lg:mt-0 lg:rounded-none lg:pt-0", Arriba: (d) => <div className="mb-6"><Titulo {...d} tope={62} alto={124} /></div> },
  afiche: { Cabecera: Afiche, hoja: "pt-6 lg:pt-0" },
  salon: {
    Cabecera: Salon, hoja: "pt-15 lg:pt-0",
    Arriba: (d) => (
      <div className="mb-7 flex flex-col items-center text-center">
        <Avatar nombre={d.barbero.name} url={d.barbero.logo_url} className="mb-4 size-24 max-lg:hidden" />
        <div className="w-full"><Titulo {...d} tope={58} alto={124} /></div>
        <Redes barbero={d.barbero} como="bg-panel text-tinta hover:bg-realce" className="mt-4" />
      </div>
    ),
  },
};
