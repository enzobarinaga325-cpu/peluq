import { useState } from "react";
import { Check } from "lucide-react";
import { Boton, Hoja, cx } from "@/components/ui";
import { Colores } from "@/components/Colores";
import { avisar } from "@/components/Avisos";
import { refrescarBase } from "@/lib/datos";
import { DISENOS, disenoDe, type Diseno } from "@/lib/diseno";
import { FRANJAS, FRANJA_DE_SIEMPRE } from "@/lib/franja";
import { guardarBarbero } from "@/lib/fotos";
import { useTitulo } from "@/lib/useTitulo";
import { Cuerpo, Encabezado } from "../Encabezado";
import { useAccion, usePanel } from "../contexto";
import { Muestra } from "./Muestra";

const SUBTITULO = "titulo text-[2.1rem]";

/** Cómo se ve su página. Cada diseño se puede mirar en grande, con sus datos, antes de elegirlo. */
export function PantallaDiseno() {
  useTitulo("Diseño");
  const { id, base: { barbero, servicios } } = usePanel();
  const { ocupado, hacer } = useAccion();
  const [mirando, setMirando] = useState<Diseno | null>(null);
  const actual = disenoDe(barbero), color = barbero.color && FRANJAS[barbero.color] ? barbero.color : FRANJA_DE_SIEMPRE;
  const conDisenos = "diseno" in barbero; // sin la columna en la base, solo se elige el color
  const usar = (d: Diseno) => hacer(async () => { await guardarBarbero(id, { diseno: d }); await refrescarBase(id); setMirando(null); avisar(`Tu página ya tiene el diseño ${DISENOS[d].nombre}.`); });
  return (
    <>
      <Encabezado titulo="Diseño" detalle={conDisenos && "Así ven tu página los clientes. Tu panel queda igual."} volver="/panel/ajustes" />
      <Cuerpo className="grid gap-11">
        {conDisenos && (
          <section aria-label="Diseños" className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:gap-x-5">
            {(Object.keys(DISENOS) as Diseno[]).map((d) => (
              <button key={d} type="button" aria-pressed={d === actual} onClick={() => setMirando(d)} className="group flex flex-col self-start text-left">
                <span className={cx("block rounded-[18px] border-2 p-1 transition-[border-color,scale] group-active:scale-[0.98]", d === actual ? "border-tinta" : "border-transparent group-hover:border-borde")}><Muestra diseno={d} barbero={barbero} servicio={servicios.find((s) => s.active)} /></span>
                <span className="mt-2.5 flex items-center gap-2 px-1.5 text-[19px] font-bold">{DISENOS[d].nombre}{d === actual && <span className="inline-flex items-center gap-1 rounded-full bg-tinta px-2.5 py-0.5 text-[13px] text-fondo"><Check className="size-3.5" strokeWidth={3.5} aria-hidden="true" />El tuyo</span>}</span>
                <span className="block px-1.5 text-[15px] leading-snug text-suave">{DISENOS[d].dice}</span>
              </button>
            ))}
          </section>
        )}
        <section>
          <h2 className={SUBTITULO}>Tu color</h2>
          <p className="mb-4 mt-1.5 text-suave">Se nota en tu poste y en tu panel.{actual !== "negro" && ` Con el diseño ${DISENOS[actual].nombre}, también ${DISENOS[actual].color[0].toLowerCase()}${DISENOS[actual].color.slice(1)}`}</p>
          <Colores valor={color} ocupado={ocupado} cambiar={(k) => k !== color && hacer(async () => { await guardarBarbero(id, { color: k }); await refrescarBase(id); })} />
        </section>
      </Cuerpo>
      <Hoja abierta={mirando !== null} cerrar={() => setMirando(null)} titulo={mirando ? DISENOS[mirando].nombre : ""}>
        {mirando && (
          <>
            {/* La página de verdad, con sus datos. Ahí adentro no se puede reservar. */}
            <iframe title={`Tu página con el diseño ${DISENOS[mirando].nombre}`} src={`/${barbero.slug}?diseno=${mirando}`} className="block h-[min(58dvh,620px)] w-full rounded-canto border bg-realce" />
            {mirando === actual ? <p className="mt-4 flex min-h-16 items-center justify-center text-center font-semibold text-suave">Es el que tenés ahora.</p>
              : <Boton className="mt-4 w-full" ocupado={ocupado} onClick={() => usar(mirando)}>{ocupado ? "Guardando" : "Usar este diseño"}</Boton>}
          </>
        )}
      </Hoja>
    </>
  );
}
