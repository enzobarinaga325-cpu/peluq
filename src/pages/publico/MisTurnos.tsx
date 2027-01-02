import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { Boton, Campo, Cargando, Falla, estiloBoton } from "@/components/ui";
import { cancelarTurno, cargarPagina, misTurnos, type MiTurno } from "@/lib/publico";
import { ahora, fechaLarga, hora, mayuscula, nombreDia } from "@/lib/tiempo";
import { celular } from "@/lib/telefono";
import { DISENOS, LetraDeTitulos, useDiseno } from "@/lib/diseno";
import { olvidar, recuerdo } from "@/lib/recuerdo";
import { useCarga } from "@/lib/usoCarga";
import { useTitulo } from "@/lib/useTitulo";
import type { Barbero } from "@/lib/types";
import { claveAspecto, claveTurno, type Aspecto, type ClienteGuardado, type TurnoGuardado } from "./Pagina";

/** Ver y cancelar los turnos propios con el celular con el que se reservó. */
export function MisTurnos() {
  const { slug = "" } = useParams();
  const { datos, error, cargar } = useCarga(() => cargarPagina(slug), [slug]);
  const barbero = datos && "barbero" in datos ? datos.barbero : null;
  const diseno = useDiseno(barbero ?? recuerdo<Aspecto>(claveAspecto(slug)));
  useTitulo(barbero ? `Mis turnos con ${barbero.name}` : "Mis turnos");
  if (barbero) return <LetraDeTitulos value={DISENOS[diseno].letra}><Buscar barbero={barbero} /></LetraDeTitulos>;
  if (error) return <Falla titulo="No hay conexión" probar={cargar}>Fijate si tenés señal.</Falla>;
  if (datos && "mudado" in datos) return <Navigate to={`/${datos.mudado}/mis-turnos`} replace />;
  if (datos === null) return <Falla titulo="No encontramos esta página">Puede que el link esté mal escrito.</Falla>;
  return <Cargando />;
}

function Buscar({ barbero }: { barbero: Barbero }) {
  const guardado = recuerdo<TurnoGuardado>(claveTurno(barbero.id))?.telefono ?? recuerdo<ClienteGuardado>("cliente")?.telefono ?? "";
  const [tel, setTel] = useState(guardado);
  const [lista, setLista] = useState<MiTurno[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [preguntar, setPreguntar] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState(false);
  const { hoy } = ahora();

  async function buscar(texto: string) {
    const numero = celular(texto, barbero.phone);
    if (!numero) { setError("Ese número no está completo. Ponelo con característica, sin 0 ni 15."); return; }
    setBuscando(true); setError(null); setPreguntar(null);
    try { setLista(await misTurnos(barbero, numero)); } catch { setError("No pudimos buscar tus turnos. Fijate si tenés señal y probá de nuevo."); }
    setBuscando(false);
  }
  useEffect(() => { if (guardado) buscar(guardado); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  async function cancelar(t: MiTurno) {
    const numero = celular(tel, barbero.phone)!;
    setCancelando(true); setError(null); setAviso(null);
    try {
      if (await cancelarTurno(t.id, numero)) { olvidar(claveTurno(barbero.id)); setAviso(`Cancelamos tu turno del ${fechaLarga(t.date)} a las ${hora(t.start_time)}.`); }
      else setError("Ese turno ya no se puede cancelar: puede que ya haya pasado o que ya estuviera cancelado.");
      setLista((await misTurnos(barbero, numero).catch(() => null)) ?? ((l) => l?.filter((x) => x.id !== t.id) ?? null));
    } catch { setError("No se pudo cancelar. Fijate si tenés señal y probá de nuevo."); }
    setCancelando(false); setPreguntar(null);
  }

  const enviar = (e: FormEvent) => { e.preventDefault(); setAviso(null); buscar(tel); };
  return (
    <>
    <div className="franjas h-2.5" aria-hidden="true" />
    <main className="mx-auto max-w-[30rem] px-6 pb-12 pt-3 max-[350px]:px-4">
      <Link to={`/${barbero.slug}`} className="-ml-1.5 inline-flex min-h-12 items-center gap-1.5 pr-3 font-semibold text-suave hover:text-tinta"><ChevronLeft className="size-6" aria-hidden="true" /> {barbero.name}</Link>
      <h1 className="titulo mt-4 text-[calc(clamp(3.4rem,18vw,4.6rem)*var(--talle))]">Mis turnos</h1>
      <form onSubmit={enviar} noValidate className="mt-6 space-y-2.5">
        <Campo etiqueta="El celular con el que reservaste" type="tel" inputMode="tel" autoComplete="tel" maxLength={25} value={tel} error={error} onChange={(e) => { setTel(e.target.value); setError(null); }} />
        <Boton type="submit" v={lista?.length ? "gris" : "lleno"} ocupado={buscando && !lista} className="w-full">Buscar</Boton>
      </form>

      <div aria-live="polite" className="mt-8 space-y-6">
        {aviso && <p className="blanca rounded-canto px-5 py-4 text-lg font-semibold">{aviso}</p>}
        {lista?.length === 0 && !aviso && <p className="rounded-canto bg-panel p-5 text-lg">No hay turnos próximos con ese número.</p>}
        {!!lista?.length && <div className="space-y-2.5">{lista.map((t) => (
          <div key={t.id} className="rounded-canto bg-panel p-4.5">
            <p className="titulo text-[calc(2.1rem*var(--talle))]">{mayuscula(nombreDia(t.date, hoy))}, {hora(t.start_time)}</p>
            <p className="mt-1.5 text-suave">{mayuscula(t.service_name)}{t.is_fixed && ". Es tu turno fijo de todas las semanas"}</p>
            {preguntar === t.id ? (
              <div className="mt-4 space-y-3.5">
                <p>{t.is_fixed ? "Se cancela solo este día. Los de las otras semanas siguen." : "¿Lo cancelamos? El horario le queda libre a otro."}</p>
                <div className="grid grid-cols-2 gap-2">
                  <Boton v="peligro" chico ocupado={cancelando} onClick={() => cancelar(t)}>Sí, cancelar</Boton>
                  <Boton v="gris" chico disabled={cancelando} onClick={() => setPreguntar(null)}>No, lo dejo</Boton>
                </div>
              </div>
            ) : <Boton v="gris" chico className="mt-4 w-full" onClick={() => { setPreguntar(t.id); setAviso(null); }}>Cancelar este turno</Boton>}
          </div>
        ))}</div>}
        {aviso && <Link to={`/${barbero.slug}`} className={estiloBoton("texto")}>Sacar otro turno</Link>}
      </div>
    </main>
    </>
  );
}
