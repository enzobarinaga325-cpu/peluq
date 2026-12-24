import { useEffect, useState } from "react";
import { Download, Printer, Share2 } from "lucide-react";
import { Boton, Cargando, Opciones } from "@/components/ui";
import { avisar } from "@/components/Avisos";
import { dibujarCartel } from "@/lib/cartel";
import { comparteArchivos, mandarArchivo } from "@/lib/compartir";
import { useTitulo } from "@/lib/useTitulo";
import { Cuerpo, Encabezado } from "../Encabezado";
import { usePanel } from "../contexto";

export function Cartel() {
  useTitulo("Cartel con tu QR");
  const { base: { barbero } } = usePanel();
  const [color, setColor] = useState<"negro" | "blanco">("negro"), blanco = color === "blanco";
  const [cartel, setCartel] = useState<{ url: string; archivo: File } | null>(null);
  // Se dibuja de antemano: el teléfono solo deja compartir en el momento en que se toca el botón.
  useEffect(() => {
    let vigente = true, url = "";
    dibujarCartel(barbero, blanco).then((b) => {
      if (!vigente) return;
      url = URL.createObjectURL(b);
      setCartel({ url, archivo: new File([b], `turnos-${barbero.slug}.png`, { type: "image/png" }) });
    }, () => avisar("No se pudo armar el cartel. Probá de nuevo.", { mal: true }));
    return () => { vigente = false; if (url) URL.revokeObjectURL(url); };
  }, [barbero, blanco]);
  const celular = !!cartel && comparteArchivos(cartel.archivo);
  return (
    <>
      <Encabezado titulo="Cartel con tu QR" volver="/panel/ajustes" />
      <Cuerpo className="max-w-3xl">
        {!cartel ? <Cargando texto="Armando el cartel" /> : (
          <div className="grid gap-7 sm:grid-cols-2 sm:gap-10">
            <img src={cartel.url} alt={`Cartel de ${barbero.name} con el código para sacar turno`} width={1240} height={1754} className="imprimible mx-auto w-full max-w-76 rounded-canto outline outline-linea sm:max-w-none" />
            <div className="space-y-2.5">
              <p className="pb-1 leading-snug">Pegalo en el espejo o en la puerta. El que lo mira con la cámara entra directo a sacar turno.</p>
              <Opciones etiqueta="Color del cartel" valor={color} cambiar={setColor} lista={[["negro", "Negro, como tu página"], ["blanco", "Blanco, gasta menos tinta"]]} />
              <Boton className="w-full" onClick={() => cartel && mandarArchivo(cartel.archivo)}>{celular ? <><Share2 className="size-5.5" aria-hidden="true" /> Compartir la imagen</> : <><Download className="size-5.5" aria-hidden="true" /> Bajar la imagen</>}</Boton>
              <Boton v="gris" className="w-full" onClick={() => window.print()}><Printer className="size-5.5" aria-hidden="true" /> Imprimir</Boton>
            </div>
          </div>
        )}
      </Cuerpo>
    </>
  );
}
