import { useMemo, useState } from "react";
import { ChevronRight, Plus, Repeat, Search } from "lucide-react";
import { Boton, Cargando, Falla, cx } from "@/components/ui";
import { useHistoria } from "@/lib/datos";
import { clientesDe, type Cliente } from "@/lib/agenda";
import { cuantos, plano } from "@/lib/formato";
import { DIAS_PLURAL, SEMANA, diasEntre, haceCuanto, hora, nombreDia } from "@/lib/tiempo";
import { telefonoLindo } from "@/lib/telefono";
import { useTitulo } from "@/lib/useTitulo";
import { Cuerpo, Encabezado } from "./Encabezado";
import { usePanel } from "./contexto";

type Filtro = "todos" | "fijos" | "perdidos";
const PERDIDO = 45;
const TANDA = 40;

/** Todos los que alguna vez sacaron turno. Se arma solo con la agenda: no hay que cargar nada. */
export function Clientes() {
  useTitulo("Clientes");
  const { id, base, hoy, min, abrir } = usePanel();
  const { data, isError, refetch } = useHistoria(id);
  const [filtro, setFiltro] = useState<Filtro>("todos"), [texto, setTexto] = useState(""), [cuantosVer, setCuantosVer] = useState(TANDA);
  const clientes = useMemo(() => (data ? clientesDe(data, base.fijos, hoy, min, base.barbero.phone) : null), [data, base, hoy, min]);
  const perdidos = useMemo(() => clientes?.filter((c) => c.visitas > 1 && !c.proximo && c.ultima && diasEntre(c.ultima, hoy) >= PERDIDO).sort((a, b) => b.visitas - a.visitas) ?? [], [clientes, hoy]);
  if (!clientes) return <><Encabezado titulo="Clientes" />{isError ? <Falla titulo="No hay conexión" probar={() => refetch()} /> : <Cargando />}</>;

  const busco = plano(texto), numeros = texto.replace(/\D/g, "");
  const lista: Cliente[] = busco
    ? clientes.filter((c) => plano(c.nombre).includes(busco) || (numeros.length > 2 && c.telefono?.includes(numeros))).sort((a, b) => b.turnos.length - a.turnos.length)
    : filtro === "perdidos" ? perdidos : [...clientes].sort((a, b) => (b.ultima ?? b.proximo?.date ?? "").localeCompare(a.ultima ?? a.proximo?.date ?? ""));
  const pestaña = (f: Filtro, t: string) => <button type="button" aria-pressed={filtro === f && !busco} onClick={() => { setFiltro(f); setTexto(""); setCuantosVer(TANDA); }} className={cx("min-h-12 shrink-0 rounded-campo px-4.5 font-semibold transition-colors", filtro === f && !busco ? "bg-tinta text-fondo" : "bg-panel hover:bg-realce")}>{t}</button>;

  return (
    <>
      <Encabezado titulo="Clientes" detalle={cuantos(clientes.length, "persona", "personas")} />
      <Cuerpo className="max-w-3xl">
        <label className="flex min-h-15 items-center gap-3 rounded-campo bg-panel px-4 outline-2 -outline-offset-2 outline-transparent focus-within:outline-tinta"><Search className="size-6 shrink-0 text-suave" aria-hidden="true" /><span className="sr-only">Buscar un cliente</span><input type="search" value={texto} onChange={(e) => { setTexto(e.target.value); setCuantosVer(TANDA); }} placeholder="Buscar por nombre o celular" className="min-w-0 flex-1 bg-transparent font-semibold outline-none placeholder:font-medium placeholder:text-suave" /></label>
        <div className="-mx-6 my-3 flex gap-2 overflow-x-auto px-6 [scrollbar-width:none] max-[350px]:-mx-4 max-[350px]:px-4 lg:mx-0 lg:px-0">{pestaña("todos", "Todos")}{pestaña("fijos", `Fijos ${base.fijos.length || ""}`)}{pestaña("perdidos", `Hace mucho que no vienen ${perdidos.length || ""}`)}</div>

        {filtro === "fijos" && !busco ? <Fijos /> : lista.length ? (
          <>
            {filtro === "perdidos" && !busco && <p className="mb-3 mt-5 text-suave">Vinieron más de una vez, pasaron más de {PERDIDO} días y no tienen turno. Por ahí les falta un mensaje tuyo.</p>}
            <ul className="lista">
              {lista.slice(0, cuantosVer).map((c) => (
                <li key={c.clave}><button type="button" onClick={() => abrir({ tipo: "cliente", clave: c.clave })} className="group flex min-h-19 w-full items-center gap-3 py-3 text-left">
                  <span className="min-w-0 flex-1 leading-snug"><span className="block text-[19px] font-bold [overflow-wrap:anywhere]">{c.nombre}{c.fijo && <Repeat className="mb-0.5 ml-2 inline size-4.5 text-suave" role="img" aria-label="Turno fijo" />}</span>
                    <span className="block text-[15px] text-suave">{c.proximo ? `Viene ${/^(hoy|mañana)$/.test(nombreDia(c.proximo.date, hoy)) ? "" : "el "}${nombreDia(c.proximo.date, hoy)} a las ${hora(c.proximo.start_time)}` : c.ultima ? `Vino ${haceCuanto(c.ultima, hoy)}` : "Solo canceló"}{busco && c.telefono && `, ${telefonoLindo(c.telefono)}`}</span></span>
                  {c.visitas > 0 && <span className="text-right"><span className="titulo block text-[1.7rem] tracking-normal">{c.visitas}</span><span className="block text-[13px] leading-tight text-suave">{c.visitas === 1 ? "visita" : "visitas"}</span></span>}
                  <ChevronRight className="size-5.5 shrink-0 text-suave group-hover:text-tinta" aria-hidden="true" />
                </button></li>
              ))}
            </ul>
            {lista.length > cuantosVer && <Boton v="gris" className="mt-4 w-full" onClick={() => setCuantosVer(cuantosVer + TANDA)}>Ver más</Boton>}
          </>
        ) : <p className="py-6 text-lg text-suave">{busco ? `Nadie se llama ni tiene un número como “${texto.trim()}”.` : filtro === "perdidos" ? "Por ahora no se te perdió nadie." : "Cuando alguien saque turno, aparece acá."}</p>}
      </Cuerpo>
    </>
  );
}

function Fijos() {
  const { base, abrir } = usePanel();
  const orden = (d: number) => SEMANA.indexOf(d);
  const lista = [...base.fijos].sort((a, b) => orden(a.day_of_week) - orden(b.day_of_week) || a.start_time.localeCompare(b.start_time));
  return (
    <>
      <p className="mb-3 mt-5 text-suave">Los que vienen todas las semanas a la misma hora. Su lugar ya queda guardado en tu página.</p>
      {lista.length > 0 && (
        <ul className="lista">
          {lista.map((f) => <li key={f.id}><button type="button" onClick={() => abrir({ tipo: "fijo", fijo: f })} className="group flex min-h-19 w-full items-center gap-3 py-3 text-left"><span className="min-w-0 flex-1 leading-snug"><span className="block text-[19px] font-bold [overflow-wrap:anywhere]">{f.client_name}</span><span className="block text-[15px] text-suave">Todos los {DIAS_PLURAL[f.day_of_week]}</span></span><span className="titulo text-[2.05rem] tracking-normal">{hora(f.start_time)}</span><ChevronRight className="size-5.5 text-suave group-hover:text-tinta" aria-hidden="true" /></button></li>)}
        </ul>
      )}
      <Boton v="gris" className="mt-4 w-full" onClick={() => abrir({ tipo: "fijo" })}><Plus className="size-6" aria-hidden="true" /> Agregar un turno fijo</Boton>
    </>
  );
}
