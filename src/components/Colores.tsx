import { FRANJAS } from "@/lib/franja";
import { Poste } from "./Poste";
import { cx } from "./ui";

/** El color del poste: un poste por color. Sueltos van los primeros seis, en un solo renglón y sin el nombre escrito. */
export function Colores({ valor, cambiar, ocupado, sueltos, className }: { valor: string; cambiar: (k: string) => void; ocupado?: boolean; sueltos?: boolean; className?: string }) {
  return (
    <div role="radiogroup" aria-label="Color" className={cx("grid gap-2", sueltos ? "grid-cols-6 gap-1.5" : "grid-cols-3 sm:grid-cols-6 lg:grid-cols-3 xl:grid-cols-6", className)}>
      {Object.entries(FRANJAS).slice(0, sueltos ? 6 : undefined).map(([k, f]) => (
        <button key={k} type="button" role="radio" aria-checked={k === valor} aria-label={f.nombre} title={sueltos ? f.nombre : undefined} disabled={ocupado} onClick={() => cambiar(k)} className={cx("flex flex-col items-center gap-3 rounded-canto pt-5 text-[15px] font-semibold transition-colors", sueltos ? "pb-5" : "pb-3", k === valor ? "bg-tinta text-fondo" : "bg-panel hover:bg-realce")}>
          <Poste ancho={sueltos ? 13 : 16} alto={sueltos ? 46 : 56} color={f.color} gira={k === valor} />{!sueltos && f.nombre}
        </button>
      ))}
    </div>
  );
}
