import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
import { PORTADA_DE_SIEMPRE, fotoDe } from "@/lib/foto";
import { iniciales } from "@/lib/formato";
import { Poste } from "./Poste";

const twMerge = extendTailwindMerge({ extend: { theme: { color: ["fondo", "panel", "realce", "campo", "linea", "borde", "tinta", "suave", "franja", "bien", "ojo", "mal", "boton", "en-boton"], radius: ["canto", "campo", "hoja"] } } });
export const cx = (...c: Parameters<typeof clsx>) => twMerge(clsx(c));

const BOTON = {
  lleno: "lleno bg-boton text-en-boton hover:bg-boton/88 disabled:not-aria-busy:bg-realce disabled:not-aria-busy:text-suave disabled:not-aria-busy:opacity-100",
  gris: "bg-realce text-tinta hover:brightness-125",
  texto: "text-tinta underline underline-offset-[6px] decoration-2 decoration-borde hover:decoration-tinta",
  peligro: "bg-mal text-fondo hover:brightness-110",
};
type Variante = keyof typeof BOTON;
export const estiloBoton = (v: Variante = "lleno", chico = false) =>
  cx("boton inline-flex items-center justify-center gap-2.5 text-center leading-tight transition-[scale,filter,background-color,opacity] active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none select-none",
    chico ? "min-h-12 rounded-campo px-4.5 py-2 text-[17px] font-semibold" : "min-h-16 rounded-canto px-5 py-2.5 text-[19px] font-bold", v === "texto" ? "min-h-11 px-0 text-[17px] font-semibold" : !chico && "max-[350px]:px-3", BOTON[v]);

export function Boton({ v = "lleno", chico, ocupado, className, children, type = "button", ...p }:
  ButtonHTMLAttributes<HTMLButtonElement> & { v?: Variante; chico?: boolean; ocupado?: boolean }) {
  return <button type={type} {...p} disabled={p.disabled || ocupado} aria-busy={ocupado || undefined} className={cx(estiloBoton(v, chico), className)}>{children}</button>;
}

/** El botón cuadrado de un dibujo solo. */
export const CUADRADO = "flex size-12 shrink-0 items-center justify-center rounded-campo bg-realce text-tinta transition-[scale,filter] hover:brightness-125 active:scale-95 disabled:pointer-events-none disabled:opacity-35 [&>svg]:size-6";

/** Un lugar para escribir: la caja con el nombre adentro, arriba del texto. El aire va en los de adentro, para que responda en cualquier parte que se toque. */
const CAJA = "caja rounded-campo bg-campo outline-2 -outline-offset-2 outline-transparent focus-within:outline-tinta has-[[aria-invalid=true]]:outline-mal";
const LETRA = "block w-full min-w-0 bg-transparent font-semibold text-tinta outline-none placeholder:font-medium placeholder:text-suave/70";
export const ETIQUETA = "block text-[15px] leading-snug text-suave";
/** Un botón que se ve como texto. */
export const ENLACE = "font-semibold underline decoration-borde decoration-2 underline-offset-[5px] hover:decoration-tinta";

export function Campo({ etiqueta, ayuda, error, className, antes, despues, grande, ...p }: InputHTMLAttributes<HTMLInputElement> & { etiqueta: string; ayuda?: ReactNode; error?: string | null; antes?: ReactNode; despues?: ReactNode; grande?: boolean }) {
  const propio = useId(), id = p.id ?? propio;
  return (
    <div className={className}>
      <div className={cx(CAJA, "flex items-center")}>
        <span className="min-w-0 flex-1">
          <label htmlFor={id} className={cx(ETIQUETA, "cursor-text px-4 pt-2.5")}>{etiqueta}</label>
          <span className="flex items-baseline">{antes && <label htmlFor={id} className="shrink-0 cursor-text pb-2.5 pl-4">{antes}</label>}<input {...p} id={id} aria-invalid={error ? true : undefined} aria-describedby={error || ayuda ? `${id}-n` : undefined} className={cx(LETRA, "px-4 pb-2.5", antes && "pl-0", despues && "pr-0", grande ? "titulo h-12.5 text-[2rem] font-black" : "h-9.5")} /></span>
        </span>
        {despues && <span className="shrink-0 pl-3 pr-3.5">{despues}</span>}
      </div>
      {(error || ayuda) && <p id={`${id}-n`} className={cx("mt-2 text-[15px] leading-snug", error ? "font-semibold text-mal" : "text-suave")}>{error || ayuda}</p>}
    </div>
  );
}

export function Elegir({ etiqueta, oculta, children, className, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { etiqueta: string; oculta?: boolean }) {
  const id = useId();
  return (
    <div className={className}>
      <span className={cx(CAJA, "relative block overflow-hidden")}>{/* Safari ensancha la página con el texto de una lista angosta */}
        <label htmlFor={id} className={oculta ? "sr-only" : cx(ETIQUETA, "pointer-events-none absolute left-4 top-2.5")}>{etiqueta}</label>
        <select id={id} {...p} className={cx(LETRA, "cursor-pointer appearance-none truncate pl-4 pr-11 [&>option]:bg-panel [&>option]:text-tinta", oculta ? "h-14" : "h-[4.29rem] pb-2.5 pt-[1.91rem]")}>{children}</select>
        <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-5.5 -translate-y-1/2 text-suave max-[350px]:top-[60%]" aria-hidden="true" />
      </span>
    </div>
  );
}

export function Tilde({ marcado, cambiar, children, className }: { marcado: boolean; cambiar: (v: boolean) => void; children: ReactNode; className?: string }) {
  return <label className={cx("flex min-h-12 cursor-pointer items-center gap-3", className)}><span className="relative size-7 shrink-0"><input type="checkbox" checked={marcado} onChange={(e) => cambiar(e.target.checked)} className="peer block size-7 cursor-pointer appearance-none rounded-lg border-2 border-borde checked:border-tinta checked:bg-tinta" /><Check className="pointer-events-none absolute inset-1 size-5 stroke-[3.5] text-fondo opacity-0 peer-checked:opacity-100" aria-hidden="true" /></span><span>{children}</span></label>;
}

/** Prender o apagar algo. */
export function Llave({ prendida, cambiar, etiqueta }: { prendida: boolean; cambiar: (v: boolean) => void; etiqueta: string }) {
  return <button type="button" role="switch" aria-checked={prendida} aria-label={etiqueta} onClick={() => cambiar(!prendida)} className="-m-2 flex min-h-12 shrink-0 items-center p-2"><span className={cx("flex h-8 w-13.5 items-center rounded-full px-1 transition-colors", prendida ? "bg-tinta" : "bg-linea")}><span className={cx("size-6 rounded-full transition-[translate,background-color]", prendida ? "translate-x-5.5 bg-fondo" : "bg-suave")} /></span></button>;
}

/** El redondel de una opción: un aro, lleno cuando está elegida. */
export const Redondel = ({ on }: { on: boolean }) => <span aria-hidden="true" className={cx("flex size-6.5 shrink-0 items-center justify-center rounded-full border-2", on ? "border-tinta" : "border-borde")}>{on && <span className="size-3.5 rounded-full bg-tinta" />}</span>;

/** Elegir una entre pocas, una debajo de la otra. */
export function Opciones<T extends string>({ etiqueta, valor, cambiar, lista }: { etiqueta: string; valor: T; cambiar: (v: T) => void; lista: [T, ReactNode][] }) {
  const id = useId();
  return (
    <fieldset>
      <legend className="sr-only">{etiqueta}</legend>
      {lista.map(([v, texto]) => (
        <label key={v} className="flex min-h-13 cursor-pointer items-center gap-3.5 rounded-campo has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-tinta">
          <input type="radio" name={id} className="sr-only" checked={v === valor} onChange={() => cambiar(v)} />
          <Redondel on={v === valor} /><span className={cx("py-2", v === valor ? "font-semibold" : "text-suave")}>{texto}</span>
        </label>
      ))}
    </fieldset>
  );
}

export const MensajeError = ({ children }: { children: ReactNode }) => (children ? <p role="alert" className="font-semibold text-mal">{children}</p> : null);

/** El poste gira mientras carga. */
export function Cargando({ texto = "Cargando", className }: { texto?: string; className?: string }) {
  return (
    <div role="status" className={cx("flex min-h-[60dvh] animate-aparecer flex-col items-center justify-center [animation-delay:0.15s]", className)}>
      <Poste ancho={20} alto={72} gira />
      <span className="sr-only">{texto}</span>
    </div>
  );
}

/** Algo salió mal, con la forma de seguir. */
export function Falla({ titulo, children, probar }: { titulo: string; children?: ReactNode; probar?: () => void }) {
  return (
    <div role="alert" className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <Poste ancho={20} alto={72} className="mb-3" />
      <h1 className="titulo text-[2.7rem]">{titulo}</h1>
      {children && <div className="text-suave">{children}</div>}
      {probar && <Boton className="mt-3 w-full max-w-xs" onClick={probar}>Probar de nuevo</Boton>}
    </div>
  );
}

/** El calendario de cada teléfono, debajo de un texto grande que se puede tocar entero. */
export function Calendario({ valor, cambiar, min, max, etiqueta, children, className }: { valor: string; cambiar: (f: string) => void; min?: string; max?: string; etiqueta: string; children: ReactNode; className?: string }) {
  return (
    <span className={cx("relative block rounded-campo [@media(hover:hover)]:has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-tinta", className)}>
      {children}
      <input type="date" required aria-label={etiqueta} value={valor} min={min} max={max} className="calendario"
        onChange={(e) => { if (e.target.value) cambiar(e.target.value); }}
        onClick={(e) => { if (matchMedia("(hover: hover)").matches) try { e.currentTarget.showPicker(); } catch { /* se abre solo */ } }} />
    </span>
  );
}

/** Una foto que llena su lugar, enderezada si quedó de costado. */
export function Foto({ url, alt, className, posicion = "50% 25%", alFallar, alCargar, filtro }: { url: string; alt: string; className?: string; posicion?: string; alFallar?: () => void; alCargar?: () => void; filtro?: string }) {
  const f = fotoDe(url)!;
  const acostada = f.giro % 180 !== 0;
  return (
    <span className={cx("block overflow-hidden [container-type:size]", className)}>
      <img src={f.src} alt={alt} draggable={false} onError={alFallar} onLoad={alCargar} className={f.giro ? "relative left-1/2 top-1/2 max-w-none object-cover" : "h-full w-full object-cover"}
        style={{ filter: filtro, ...(f.giro ? { width: acostada ? "100cqh" : "100cqw", height: acostada ? "100cqw" : "100cqh", transform: `translate(-50%,-50%) rotate(${f.giro}deg)`, objectPosition: f.giro === 90 ? "25% 50%" : f.giro === 270 ? "75% 50%" : "50% 75%" } : { objectPosition: posicion }) }} />
    </span>
  );
}

/**
 * La foto grande de una página: siempre en blanco y negro, más oscura y fundida al negro de abajo.
 * Así cualquier foto del celular queda pareja y el nombre se lee encima.
 */
export function Portada({ url, className, posicion, fundido = "55%" }: { url?: string | null; className?: string; posicion?: string; fundido?: string }) {
  const [lista, setLista] = useState(false), [rota, setRota] = useState(false);
  const usar = url && !rota ? url : PORTADA_DE_SIEMPRE, { luz } = fotoDe(usar)!;
  return (
    <span aria-hidden="true" className={cx("absolute inset-0 block overflow-hidden", className)}>
      <Foto key={usar} url={usar} alt="" posicion={posicion} alCargar={() => setLista(true)} alFallar={() => setRota(true)} filtro={`grayscale(1) contrast(1.08) brightness(${luz})`} className={cx("absolute inset-0 transition-opacity duration-700", lista ? "opacity-100" : "opacity-0")} />
      <span className="absolute inset-0" style={{ background: `linear-gradient(rgb(10 10 10 / 0.5), transparent 22%, transparent calc(${fundido} - 18%), rgb(10 10 10 / 0.72) calc(${fundido} + 14%), rgb(10 10 10 / 0.94) 88%, #0a0a0a)` }} />
    </span>
  );
}

export function Avatar({ nombre, url, className }: { nombre: string; url?: string | null; className?: string }) {
  return url
    ? <Foto url={url} alt="" posicion="50% 50%" className={cx("size-12 shrink-0 rounded-full bg-panel", className)} />
    : <span aria-hidden="true" className={cx("size-12 shrink-0 rounded-full bg-white iniciales [container-type:size]", className)}><span className="titulo flex h-full items-center justify-center text-[46cqw] text-[#0a0a0a]">{iniciales(nombre)}</span></span>;
}

/** Ventana que sube desde abajo en el celular y queda al centro en la compu. */
export function Hoja({ abierta, cerrar, titulo, children, ancha }: { abierta: boolean; cerrar: () => void; titulo: ReactNode; children: ReactNode; ancha?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierta && !d.open) d.showModal();
    if (!abierta && d.open) d.close();
  }, [abierta]);
  // Con la ventana abierta, el fondo no se mueve.
  useEffect(() => {
    if (!abierta) return;
    const h = document.documentElement.style;
    const antes = h.overflow;
    h.overflow = "hidden";
    return () => { h.overflow = antes; };
  }, [abierta]);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); cerrar(); }} onClick={(e) => { if (e.target === ref.current) cerrar(); }}
      className={cx("encima m-0 mt-auto max-h-[92dvh] w-full max-w-none flex-col overflow-hidden rounded-t-hoja bg-panel text-tinta open:flex open:animate-subir backdrop:bg-black/70 sm:m-auto sm:rounded-hoja", ancha ? "sm:max-w-2xl" : "sm:max-w-md")}>
      {abierta && (
        <>
          <div className="flex items-start gap-3 px-5 pb-4 pt-5">
            <h2 id={id} className="titulo min-w-0 flex-1 pt-2 text-[2.1rem] [overflow-wrap:anywhere]">{titulo}</h2>
            <button type="button" onClick={cerrar} aria-label="Cerrar" className={cx(CUADRADO, "rounded-full")}><X aria-hidden="true" /></button>
          </div>
          <div className="overflow-y-auto overscroll-contain px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-1">{children}</div>
        </>
      )}
    </dialog>
  );
}
