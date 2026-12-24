import type { Ventana } from "./contexto";
import { VerTurno } from "./VerTurno";
import { FormTurno } from "./FormTurno";
import { CerrarDias, HorarioDelDia, Recordatorios } from "./VentanasDia";
import { FormFijo, VerCliente } from "./VentanasCliente";
import { FormServicio } from "./ajustes/Servicios";

export function Ventanas({ ventana: v }: { ventana: Ventana | null }) {
  switch (v?.tipo) {
    case "turno": return <VerTurno key={v.turno.id} turno={v.turno} />;
    case "anotar": case "cambiar": return <FormTurno key={v.tipo} v={v} />;
    case "cerrar": return <CerrarDias fecha={v.fecha} varios={v.varios} />;
    case "horario": return <HorarioDelDia fecha={v.fecha} />;
    case "avisar": return <Recordatorios fecha={v.fecha} />;
    case "cliente": return <VerCliente clave={v.clave} />;
    case "fijo": return <FormFijo fijo={v.fijo} />;
    case "servicio": return <FormServicio servicio={v.servicio} />;
    default: return null;
  }
}
