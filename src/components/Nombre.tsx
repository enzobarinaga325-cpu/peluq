import { Fragment, useContext, useMemo, type ElementType } from "react";
import { LetraDeTitulos } from "@/lib/diseno";
import { conTilde, cuelga, enRenglones } from "@/lib/renglones";
import { cx } from "./ui";

/** Un nombre en letras enormes que siempre entra: elige solo en cuántos renglones va y de qué tamaño. En `em`, las medidas son relativas a la letra de alrededor. */
export function Nombre({ texto, como: E = "h1", tope, alto = tope * 2.6, lugar = 300, className, em }: { texto: string; como?: ElementType; tope: number; alto?: number; lugar?: number; className?: string; em?: boolean }) {
  const letra = useContext(LetraDeTitulos);
  const { lineas, ancho } = useMemo(() => enRenglones(texto, { lugar, alto, tope, letra }), [texto, lugar, alto, tope, letra]);
  // Las letras angostas van en mayúscula y bien juntas; solo hay que hacerles lugar a las tildes y a lo que cuelga.
  const mayus = letra === "alta" || letra === "afiche", tilde = letra === "afiche" ? 0.25 : 0.16;
  // En las demás alcanza con separar el renglón que trae una mayúscula con tilde, o una Ñ.
  const aire = (l: string) => (/[ÁÉÍÓÚÜÑ]/.test(letra === "clasica" || letra === "ancha" ? l.toUpperCase() : l) ? (letra === "clasica" ? 0.2 : 0.13) : 0);
  return (
    <span className={cx("block min-w-0 flex-1 [container-type:inline-size]", className)}>
      <E className={cx("titulo block", letra === "alta" ? "leading-[0.84]" : mayus ? "leading-[0.9]" : "leading-none")} style={{ fontSize: `min(${tope}${em ? "em" : "px"}, ${(98.4 / ancho).toFixed(2)}cqw)` }}>
        {lineas.map((l, i) => (
          <Fragment key={i}>{i > 0 && " "}<span className="block whitespace-nowrap" style={mayus && (i > 0 || tilde > 0.2) ? { marginTop: `${(conTilde(l) ? tilde : i > 0 && tilde > 0.2 ? 0.1 : 0) + (i > 0 && cuelga(lineas[i - 1]) ? 0.13 : 0)}em` } : !mayus && i > 0 ? { marginTop: `${aire(l)}em` } : undefined}>{l}</span></Fragment>
        ))}
      </E>
    </span>
  );
}
