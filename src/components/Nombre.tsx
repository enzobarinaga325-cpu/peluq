import { Fragment, useMemo, type ElementType } from "react";
import { conTilde, cuelga, enRenglones } from "@/lib/renglones";
import { cx } from "./ui";

/** Un nombre en letras enormes que siempre entra: elige solo en cuántos renglones va y de qué tamaño. */
export function Nombre({ texto, como: E = "h1", tope, alto = tope * 2.6, lugar = 300, className }: { texto: string; como?: ElementType; tope: number; alto?: number; lugar?: number; className?: string }) {
  const { lineas, ancho } = useMemo(() => enRenglones(texto, { lugar, alto, tope }), [texto, lugar, alto, tope]);
  return (
    <span className={cx("block min-w-0 flex-1 [container-type:inline-size]", className)}>
      <E className="titulo block leading-[0.84]" style={{ fontSize: `min(${tope}px, ${(98.4 / ancho).toFixed(2)}cqw)` }}>
        {lineas.map((l, i) => (
          <Fragment key={i}>{i > 0 && " "}<span className="block whitespace-nowrap" style={i > 0 ? { marginTop: `${(conTilde(l) ? 0.16 : 0) + (cuelga(lineas[i - 1]) ? 0.13 : 0)}em` } : undefined}>{l}</span></Fragment>
        ))}
      </E>
    </span>
  );
}
