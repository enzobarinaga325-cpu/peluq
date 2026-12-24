import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { cx } from "@/components/ui";

/** El margen de todas las pantallas del panel. */
const MARGEN = "mx-auto w-full max-w-5xl px-6 max-[350px]:px-4 lg:px-10";
export const Tope = ({ children, className }: { children: ReactNode; className?: string }) => <header className={cx(MARGEN, "pt-[calc(1.6rem+env(safe-area-inset-top))] lg:pt-10", className)}>{children}</header>;
/** El título enorme con el que arranca cada pantalla. */
export const TITULO = "titulo text-[min(3.25rem,13.3vw,var(--entra,99vw))] lg:text-[4rem]";

export function Encabezado({ titulo, detalle, volver, children }: { titulo: string; detalle?: ReactNode; volver?: string; children?: ReactNode }) {
  return (
    <Tope className={volver ? "pt-[calc(0.6rem+env(safe-area-inset-top))]" : undefined}>
      {volver && <Link to={volver} className="-ml-1.5 mb-2 inline-flex min-h-12 items-center gap-1.5 pr-3 font-semibold text-suave hover:text-tinta"><ChevronLeft className="size-6" aria-hidden="true" /> Volver</Link>}
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1"><h1 className={cx(TITULO, "[overflow-wrap:anywhere]")}>{titulo}</h1>{detalle && <p className="mt-2.5 text-suave">{detalle}</p>}</div>
        {children}
      </div>
    </Tope>
  );
}

/** Lo que va debajo del título. Con `ancho` es más angosto, pero arranca igual donde arranca el título. */
export const Cuerpo = ({ children, className, ancho }: { children: ReactNode; className?: string; ancho?: "max-w-2xl" | "max-w-3xl" }) => (
  <main className={cx(MARGEN, "pt-6 lg:pt-8", !ancho && className)}>{ancho ? <div className={cx(ancho, className)}>{children}</div> : children}</main>
);
