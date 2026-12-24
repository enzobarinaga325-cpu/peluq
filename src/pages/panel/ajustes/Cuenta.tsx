import { useMemo } from "react";
import { FileSpreadsheet, LogOut, SquarePlus } from "lucide-react";
import { Boton } from "@/components/ui";
import { CambiarClave } from "@/components/CambiarClave";
import { cuantos } from "@/lib/formato";
import { useHistoria } from "@/lib/datos";
import { mandarArchivo } from "@/lib/compartir";
import { planilla } from "@/lib/planilla";
import { salir, useSesion } from "@/lib/sesion";
import { useTitulo } from "@/lib/useTitulo";
import { Cuerpo, Encabezado } from "../Encabezado";
import { usePanel } from "../contexto";
import { MiPlan } from "./MiPlan";

export function Cuenta() {
  useTitulo("Mi cuenta");
  const { base: { plan }, soporte } = usePanel();
  const sesion = useSesion();
  return (
    <>
      <Encabezado titulo="Mi cuenta" detalle={!soporte && sesion.cual === "adentro" ? sesion.mail : undefined} volver="/panel/ajustes" />
      <Cuerpo ancho="max-w-3xl" className="grid gap-11">
        {plan && <MiPlan plan={plan} />}
        <MiCopia />
        {!soporte && <><PantallaDeInicio /><div className="grid gap-2.5 sm:max-w-md"><CambiarClave /><Boton v="gris" onClick={salir}><LogOut className="size-5.5" aria-hidden="true" /> Salir de mi cuenta</Boton></div></>}
      </Cuerpo>
    </>
  );
}

/** Nada se borra solo, pero igual puede guardarse su copia. */
function MiCopia() {
  const { id, base: { barbero, servicios } } = usePanel();
  const { data: turnos, isError } = useHistoria(id);
  const archivo = useMemo(() => (turnos ? planilla(turnos, servicios, barbero.slug) : null), [turnos, servicios, barbero.slug]);
  return (
    <section>
      <h2 className="titulo text-[2.1rem]">Tus turnos, a salvo</h2>
      <p className="mt-1.5 text-suave">{turnos ? `Tenés ${cuantos(turnos.length, "turno guardado", "turnos guardados")}. No` : "Tus turnos no"} se borran nunca, tampoco los que se cancelan. Si querés, llevate una copia en una planilla.</p>
      <Boton v="gris" className="mt-4 w-full sm:max-w-md" disabled={!archivo} onClick={() => archivo && mandarArchivo(archivo)}><FileSpreadsheet className="size-5.5" aria-hidden="true" /> {turnos ? "Guardar una copia" : isError ? "Sin conexión" : "Buscando tus turnos"}</Boton>
    </section>
  );
}

/** Como app en la pantalla de inicio, la sesión queda abierta y no pide la contraseña cada vez. */
function PantallaDeInicio() {
  const iphone = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  if (!(iphone || /Android/.test(navigator.userAgent)) || matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone) return null;
  return (
    <section>
      <h2 className="titulo text-[2.1rem]">Tenela como una app</h2>
      <p className="mt-1.5 text-suave">Queda en la pantalla de inicio y entrás sin escribir la contraseña cada vez.</p>
      <ol className="mt-4 space-y-2.5 font-semibold">
        <li>1. {iphone ? "En Safari, tocá Compartir (el cuadrado con la flecha para arriba)." : "En Chrome, tocá los tres puntitos de arriba."}</li>
        <li>2. Elegí <SquarePlus className="mx-0.5 inline size-5.5 text-tinta" aria-hidden="true" /> {iphone ? "Agregar a inicio." : "Agregar a la pantalla principal."}</li>
        <li>3. Entrá una vez desde ahí y listo.</li>
      </ol>
    </section>
  );
}
