import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { Calendar, ChevronRight, MapPin, MessageCircle } from "lucide-react";
import { Avatar, Boton, Calendario, Campo, Cargando, ENLACE, Falla, Portada, cx, estiloBoton } from "@/components/ui";
import { Marca } from "@/components/Marca";
import { Nombre } from "@/components/Nombre";
import { Poste } from "@/components/Poste";
import { Instagram } from "@/components/iconos";
import { DIAS_ADELANTE, ErrorBase, cargarPagina, misTurnos, ocupadosDesdeHoy, reservar, type DatosPagina } from "@/lib/publico";
import { cuantos, minutos, plata } from "@/lib/formato";
import { useFranja } from "@/lib/franja";
import { DIAS, aHora, aMin, ahora, diaSemana, diasEntre, fechaLarga, hora, mayuscula, nombreDia, numeroDia, sumarDias } from "@/lib/tiempo";
import { horariosLibres, ocupadosDe, tramosDelDia } from "@/lib/turnos";
import { celular, enlaceWhatsapp } from "@/lib/telefono";
import { nuevoId } from "@/lib/id";
import { olvidar, recordar, recuerdo } from "@/lib/recuerdo";
import { useCarga } from "@/lib/usoCarga";
import { useTitulo } from "@/lib/useTitulo";
import type { Barbero, Service } from "@/lib/types";
import { Listo, type Reservado } from "./Listo";

/** "dudoso": se cortó internet al reservar y no se sabe si quedó. No se muestra hasta confirmarlo con la base. */
export type TurnoGuardado = { fecha: string; hora: string; telefono: string; dudoso?: true };
export type ClienteGuardado = { nombre: string; telefono: string };
export const claveTurno = (id: string) => `turno:${id}`;

/** La página de un peluquero: su foto, sus horarios y la reserva en una sola pantalla. */
export function Pagina() {
  const { slug = "" } = useParams();
  const { datos, error, cargar, setDatos } = useCarga(() => cargarPagina(slug), [slug]);
  const pagina = datos && "barbero" in datos ? datos : null;
  useFranja(pagina?.barbero);
  useTitulo(pagina ? `Turnos con ${pagina.barbero.name}` : "Sacá tu turno");
  useEffect(() => { if (pagina) recordar("peluquero", { slug: pagina.barbero.slug, nombre: pagina.barbero.name }); }, [pagina?.barbero.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  if (pagina) return <Reserva key={pagina.barbero.id} datos={pagina} actualizar={async () => { const ocupados = await ocupadosDesdeHoy(pagina.barbero.id); setDatos((d) => (d && "barbero" in d ? { ...d, ocupados } : d)); }} />;
  if (error) return <Falla titulo="No hay conexión" probar={cargar}>No pudimos cargar los horarios. Fijate si tenés señal.</Falla>;
  if (datos && "mudado" in datos) return <Navigate to={`/${datos.mudado}`} replace />;
  if (datos === null) return <Falla titulo="No encontramos esta página">Puede que el link esté mal escrito. Pedíselo de nuevo a tu peluquero.</Falla>;
  return <Cargando texto="Cargando los horarios" />;
}

type Reloj = { hoy: string; min: number };

function Reserva({ datos, actualizar }: { datos: DatosPagina; actualizar: () => Promise<void> }) {
  const { barbero, servicios } = datos;
  const nav = useNavigate();
  const listo = (useLocation().state as { listo?: Reservado } | null)?.listo;
  const [reloj, setReloj] = useState<Reloj>(ahora);

  // Con la página abierta un rato: pasa la hora y otros reservan.
  useEffect(() => {
    let ultima = Date.now();
    const pulso = () => {
      if (document.hidden) return;
      setReloj(ahora());
      if (Date.now() - ultima > 45_000) { ultima = Date.now(); actualizar().catch(() => {}); }
    };
    const id = setInterval(pulso, 60_000);
    document.addEventListener("visibilitychange", pulso);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", pulso); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (listo) return <Listo barbero={barbero} turno={listo} />;
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-2">
      <Cabecera datos={datos} reloj={reloj} />
      <div className="mx-auto w-full max-w-[30rem] animate-aparecer px-6 pb-10 [animation-delay:0.1s] max-[350px]:px-4 lg:self-center lg:py-14">
        <TurnoPropio datos={datos} reloj={reloj} />
        <main>
          {barbero.paused || !servicios.length ? (
            <p className="rounded-canto bg-panel p-5 text-lg">{barbero.paused ? `Por ahora ${barbero.name} no está tomando turnos por acá.` : `${barbero.name} todavía no cargó sus servicios.`}{barbero.phone && " Escribile por WhatsApp para coordinar."}</p>
          ) : (
            <Formulario datos={datos} reloj={reloj} actualizar={actualizar}
              listo={(r) => { nav(".", { state: { listo: r } }); window.scrollTo(0, 0); actualizar().catch(() => {}); }} />
          )}
        </main>
        <Pie datos={datos} />
      </div>
    </div>
  );
}

/** ¿Está atendiendo? Si no, cuándo vuelve. */
function atencion(datos: DatosPagina, { hoy, min }: Reloj): { texto: string; abierto?: true } {
  const de = (f: string) => tramosDelDia(f, datos.horarios, datos.excepciones);
  const tramos = de(hoy);
  if (tramos.some((t) => min >= t.de && min < t.a)) return { texto: `Hoy atiende hasta las ${hora(tramos[tramos.length - 1].a)}`, abierto: true };
  const luego = tramos.find((t) => t.de > min);
  if (luego) return { texto: `Hoy atiende desde las ${hora(luego.de)}` };
  for (let i = 1; i <= DIAS_ADELANTE; i++) {
    const t = de(sumarDias(hoy, i))[0];
    if (t) return { texto: `Atiende ${i === 1 ? "mañana" : `el ${nombreDia(sumarDias(hoy, i), hoy)}`} desde las ${hora(t.de)}` };
  }
  return { texto: "Por ahora no atiende" };
}

const instagramDe = (b: Barbero) => { const u = b.instagram?.replace(/^@/, ""); return u ? { usuario: u, url: `https://instagram.com/${u}` } : null; };
const mapaDe = (b: Barbero) => b.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.address)}` : null;

/** Su foto, su nombre enorme y el poste, que gira si está atendiendo. */
function Cabecera({ datos, reloj }: { datos: DatosPagina; reloj: Reloj }) {
  const { barbero } = datos;
  const { texto, abierto } = atencion(datos, reloj);
  const insta = instagramDe(barbero), mapa = mapaDe(barbero);
  const redondo = "flex size-12 items-center justify-center rounded-full bg-[#0a0a0a]/70 text-white transition-colors hover:bg-[#0a0a0a] [&>svg]:size-5.5";
  return (
    <header id="portada" className="relative lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
      <Portada url={barbero.background_url} />
      <span aria-hidden="true" className="absolute inset-y-0 right-0 w-44 bg-linear-to-r from-transparent to-fondo max-lg:hidden" />
      <div className="relative flex items-start justify-between px-5 pt-5 lg:p-9">
        <span className="min-h-14">{barbero.logo_url && <Avatar nombre={barbero.name} url={barbero.logo_url} className="size-14 lg:size-18" />}</span>
        <span className="flex gap-2.5">
          {insta && <a href={insta.url} target="_blank" rel="noreferrer" aria-label={`Instagram: ${insta.usuario}`} className={redondo}><Instagram /></a>}
          {mapa && <a href={mapa} target="_blank" rel="noreferrer" aria-label={`Cómo llegar: ${barbero.address}`} className={redondo}><MapPin aria-hidden="true" /></a>}
        </span>
      </div>
      <div className="aire relative flex items-end gap-4 px-6 max-[350px]:px-4 lg:mt-auto lg:px-9">
        <Nombre texto={barbero.name} tope={104} className="lg:hidden" />
        <Nombre texto={barbero.name} tope={168} lugar={480} className="max-lg:hidden" como="p" />
        <Poste ancho={30} alto={barbero.name.trim().includes(" ") ? 136 : 100} gira={abierto} className="mb-0.5 lg:hidden" />
        <Poste ancho={50} alto={barbero.name.trim().includes(" ") ? 226 : 160} gira={abierto} className="mb-1.5 mr-10 max-lg:hidden" />
      </div>
      <p className="relative px-6 pb-6 pt-4 text-lg max-[350px]:px-4 lg:px-9 lg:pb-10 lg:pt-6 lg:text-2xl">{texto}</p>
    </header>
  );
}

/** Si ya reservó desde este teléfono, su turno es lo primero que ve. */
function TurnoPropio({ datos: { barbero }, reloj }: { datos: DatosPagina; reloj: Reloj }) {
  const [guardado] = useState(() => recuerdo<TurnoGuardado>(claveTurno(barbero.id)));
  const [turno, setTurno] = useState(guardado?.dudoso ? null : guardado);
  useEffect(() => {
    if (!guardado) return;
    // Puede haberse cancelado o movido desde el panel: se confirma con la base.
    misTurnos(barbero, guardado.telefono).then((lista) => {
      const sigue = lista.find((t) => t.date === guardado.fecha && t.start_time.slice(0, 5) === guardado.hora) ?? lista[0];
      const nuevo = sigue ? { fecha: sigue.date, hora: sigue.start_time.slice(0, 5), telefono: guardado.telefono } : null;
      if (nuevo) recordar(claveTurno(barbero.id), nuevo); else olvidar(claveTurno(barbero.id));
      setTurno(nuevo);
    }, () => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!turno || turno.fecha < reloj.hoy || (turno.fecha === reloj.hoy && aMin(turno.hora) < reloj.min)) return null;
  return (
    <Link to="mis-turnos" className="blanca mb-2.5 flex items-center gap-4 rounded-canto py-4 pl-4.5 pr-5 transition-[scale] active:scale-[0.99]">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-suave">Ya tenés turno</span>
        <span className="titulo mt-1.5 block text-[2rem]">{nombreDia(turno.fecha, reloj.hoy)}, {hora(turno.hora)}</span>
        <span className={cx(ENLACE, "mt-1.5 block")}>Ver o cancelar</span>
      </span>
      <Poste ancho={17} alto={62} />
    </Link>
  );
}

const MOMENTOS = [["A la mañana", 0, 13 * 60], ["A la tarde", 13 * 60, 19 * 60], ["A la noche", 19 * 60, 24 * 60]] as const;
/** "Hoy, martes 22", "Mañana, miércoles 23" o "Sábado 26 de diciembre". */
const diaEscrito = (f: string, hoy: string) => {
  const n = diasEntre(hoy, f);
  return n === 0 || n === 1 ? `${n ? "Mañana" : "Hoy"}, ${DIAS[diaSemana(f)]} ${numeroDia(f)}` : mayuscula(fechaLarga(f));
};
/** Para el botón: "hoy a las 11:45", "mañana a las 9:00" o "sábado 26, 10:00". */
const cuando = (f: string, hoy: string, min: number) => {
  const n = diasEntre(hoy, f);
  return n === 0 || n === 1 ? `${n ? "mañana" : "hoy"} a las ${hora(min)}` : `${DIAS[diaSemana(f)]} ${numeroDia(f)}, ${hora(min)}`;
};

function Formulario({ datos, reloj, actualizar, listo }: { datos: DatosPagina; reloj: Reloj; actualizar: () => Promise<void>; listo: (r: Reservado) => void }) {
  const { barbero, servicios } = datos;
  const antes = useMemo(() => recuerdo<ClienteGuardado>("cliente"), []);
  const [servicioId, setServicioId] = useState(servicios[0].id);
  const [dia, setDia] = useState<string | null>(null);
  const [inicio, setInicio] = useState<number | null>(null);
  const [nombre, setNombre] = useState(antes?.nombre ?? "");
  const [tel, setTel] = useState(antes?.telefono ?? "");
  const [errores, setErrores] = useState<{ hora?: string; nombre?: string; tel?: string; envio?: string }>({});
  const [enviando, setEnviando] = useState(false);
  const intento = useRef({ para: "", id: "" });
  const horas = useRef<HTMLDivElement>(null);
  const encabezado = useRef<HTMLDivElement>(null);
  const forma = useRef<HTMLFormElement>(null);
  const servicio = servicios.find((s) => s.id === servicioId) ?? servicios[0];
  const ultimo = sumarDias(reloj.hoy, DIAS_ADELANTE);

  const libresDe = useMemo(() => {
    const guardados = new Map<string, number[]>();
    return (f: string) => {
      if (!guardados.has(f)) guardados.set(f, horariosLibres(tramosDelDia(f, datos.horarios, datos.excepciones), ocupadosDe(f, datos.ocupados), servicio.duration_minutes, f === reloj.hoy ? reloj.min : -1));
      return guardados.get(f)!;
    };
  }, [datos, servicio.duration_minutes, reloj.hoy, reloj.min]);
  const conLugar = (desde: string) => { for (let f = desde < reloj.hoy ? reloj.hoy : desde; f <= ultimo; f = sumarDias(f, 1)) if (libresDe(f).length) return f; return null; };

  // Arranca en el primer día que tiene lugar, para que nadie tenga que ir probando.
  const primero = conLugar(reloj.hoy);
  const fecha = dia ?? primero ?? reloj.hoy;
  const libres = fecha < reloj.hoy || fecha > ultimo ? [] : libresDe(fecha);
  const elegida = inicio !== null && libres.includes(inicio) ? inicio : null;
  const cambiarDia = (f: string) => { setDia(f); setInicio(null); setErrores({}); };
  const elegirHora = (h: number) => {
    setInicio(h); setErrores((x) => ({ ...x, hora: undefined }));
    // En el celular la pantalla sube: quedan juntos la hora elegida, los datos y el botón.
    const arriba = encabezado.current?.getBoundingClientRect().top ?? 0;
    if (arriba > 100 && matchMedia("(max-width: 1023px)").matches) window.scrollBy({ top: arriba - 86, behavior: "smooth" });
  };

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    const limpio = nombre.trim().replace(/\s+/g, " ");
    const numero = celular(tel, barbero.phone);
    const err = {
      hora: elegida === null ? "Elegí a qué hora venís." : undefined,
      nombre: limpio.length < 2 ? "Poné tu nombre para que sepa quién viene." : undefined,
      tel: numero ? undefined : tel.trim() ? "Ese número no está completo. Ponelo con característica, sin 0 ni 15." : "Poné tu celular, por si hay que avisarte algo.",
    };
    setErrores(err);
    if (elegida === null) return horas.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    // Sin esperar nada: el iPhone solo abre el teclado si el campo se enfoca en el mismo toque.
    if (err.nombre || err.tel || !numero) return (forma.current?.elements.namedItem(err.nombre ? "name" : "tel") as HTMLElement | null)?.focus();

    setEnviando(true);
    const r: Reservado = { fecha, hora: aHora(elegida), minutos: servicio.duration_minutes, servicio: servicio.name, precio: servicio.price, nombre: limpio };
    const pedido = { employee_id: barbero.id, service_id: servicio.id, client_name: limpio, client_phone: numero, date: fecha, start_time: r.hora, end_time: aHora(elegida + servicio.duration_minutes), price: servicio.price };
    const para = JSON.stringify(pedido);
    if (intento.current.para !== para) intento.current = { para, id: nuevoId() };
    const turno: TurnoGuardado = { fecha, hora: r.hora, telefono: numero };
    recordar("cliente", { nombre: limpio, telefono: numero } satisfies ClienteGuardado);
    try {
      await reservar({ id: intento.current.id, ...pedido });
      recordar(claveTurno(barbero.id), turno);
      listo(r);
    } catch (error) {
      if (error instanceof ErrorBase) {
        await actualizar().catch(() => {});
        setEnviando(false);
        // P0001 son los avisos que escribe la base, ya en castellano. 23P01: otro reservó ese horario un segundo antes.
        if (error.codigo !== "P0001" && error.codigo !== "23P01") return setErrores({ envio: "No se pudo reservar. Probá de nuevo en un rato." });
        setInicio(null);
        setErrores({ hora: error.codigo === "P0001" ? error.message : "Justo reservaron ese horario. Elegí otro." });
        return horas.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      recordar(claveTurno(barbero.id), { ...turno, dudoso: true } satisfies TurnoGuardado);
      setEnviando(false);
      setErrores({ envio: "Se cortó la conexión. Tocá Reservar otra vez cuando tengas señal: si ya había quedado, no se repite." });
    }
  }

  const siguiente = libres.length ? null : conLugar(sumarDias(fecha, 1)) ?? primero;
  const abre = tramosDelDia(fecha, datos.horarios, datos.excepciones).length > 0;
  const sinLugar = fecha < reloj.hoy ? "Ese día ya pasó." : fecha > ultimo ? "Todavía no se puede sacar turno tan lejos." : abre ? (fecha === reloj.hoy ? "Hoy ya no queda lugar." : "Ese día está completo.") : `${fecha === reloj.hoy ? "Hoy" : "Ese día"} no atiende.`;

  return (
    <form ref={forma} onSubmit={enviar} noValidate>
      <Barra barbero={barbero} detalle={`${mayuscula(servicio.name)}, ${plata(servicio.price)}`} />
      <Servicios lista={servicios} elegido={servicio} elegir={(id) => { setServicioId(id); setInicio(null); }} />

      <div ref={encabezado} className="mt-7">
        <Calendario valor={fecha} cambiar={cambiarDia} min={reloj.hoy} max={ultimo} etiqueta={`Día: ${fechaLarga(fecha)}. Cambiar`}>
          <span aria-hidden="true" className="flex items-center gap-3">
            <span className="titulo min-w-0 flex-1 text-[2.15rem]">{diaEscrito(fecha, reloj.hoy)}</span>
            <span className="flex size-13 shrink-0 items-center justify-center rounded-campo bg-realce"><Calendar className="size-6.5" /></span>
          </span>
        </Calendario>
      </div>

      <div ref={horas} aria-live="polite" className="mt-3.5">
        {errores.hora && <p role="alert" className="mb-3 font-semibold text-mal">{errores.hora}</p>}
        {libres.length ? (
          <div role="radiogroup" aria-label="Hora" className="space-y-4.5">
            {MOMENTOS.map(([nombreMomento, de, a]) => {
              const grupo = libres.filter((h) => h >= de && h < a);
              return grupo.length > 0 && (
                <div key={nombreMomento} className="grid grid-cols-3 gap-2">
                  <span className="col-span-full text-suave">{nombreMomento}</span>
                  {grupo.map((h) => (
                    <button key={h} type="button" role="radio" aria-checked={elegida === h} onClick={() => elegirHora(h)}
                      className={cx("numero min-h-15.5 rounded-campo text-[25px] transition-[scale,background-color] active:scale-95", elegida === h ? "bg-tinta text-fondo" : "bg-panel hover:bg-realce")}>{hora(h)}</button>
                  ))}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-canto bg-panel p-5">
            <p className="text-xl font-bold">{sinLugar}</p>
            {siguiente ? (
              <button type="button" onClick={() => cambiarDia(siguiente)} className={cx(estiloBoton("gris", true), "mt-4 min-h-14 w-full justify-between px-4.5 text-left")}>
                <span>{mayuscula(nombreDia(siguiente, reloj.hoy))} hay {cuantos(libresDe(siguiente).length, "lugar", "lugares")}</span><ChevronRight className="size-5.5 shrink-0" aria-hidden="true" />
              </button>
            ) : <p className="mt-2 text-suave">No quedan turnos libres en los próximos dos meses.{barbero.phone && " Escribile por WhatsApp, que por ahí se libera uno."}</p>}
          </div>
        )}
      </div>

      <div className="mt-7 space-y-2">
        <Campo etiqueta="Tu nombre" name="name" autoComplete="name" autoCapitalize="words" maxLength={80} enterKeyHint="next" value={nombre} error={errores.nombre}
          onChange={(e) => { setNombre(e.target.value); setErrores((x) => ({ ...x, nombre: undefined })); }} />
        <Campo etiqueta="Tu celular" name="tel" type="tel" inputMode="tel" autoComplete="tel" maxLength={25} enterKeyHint="done" value={tel} error={errores.tel}
          ayuda="Con este número después podés ver o cancelar tu turno."
          onChange={(e) => { setTel(e.target.value); setErrores((x) => ({ ...x, tel: undefined })); }} />
        {errores.envio && <p role="alert" className="pt-2 font-semibold text-mal">{errores.envio}</p>}
      </div>
      {/* Con la hora elegida, el botón queda siempre a mano abajo de la pantalla. */}
      <div className={cx("-mx-6 px-6 pb-2 pt-5 max-[350px]:-mx-4 max-[350px]:px-4", elegida !== null && "sticky bottom-0 z-10 bg-gradient-to-t from-fondo from-70% to-transparent pb-[max(1rem,env(safe-area-inset-bottom))]")}>
        <Boton type="submit" ocupado={enviando} className="w-full px-3 text-[clamp(16px,4.9vw,19px)]">{enviando ? "Reservando" : elegida === null ? "Reservar" : `Reservar ${cuando(fecha, reloj.hoy, elegida)}`}</Boton>
      </div>
    </form>
  );
}

/** Al bajar, arriba queda con quién y qué se está reservando. */
function Barra({ barbero, detalle }: { barbero: Barbero; detalle: string }) {
  const [abajo, setAbajo] = useState(false);
  useEffect(() => {
    const portada = document.getElementById("portada");
    if (!portada) return;
    const o = new IntersectionObserver(([e]) => setAbajo(!e.isIntersecting), { rootMargin: "-64px 0px 0px" });
    o.observe(portada);
    return () => o.disconnect();
  }, []);
  if (!abajo) return null;
  return (
    <div aria-hidden="true" className="fixed inset-x-0 top-0 z-20 animate-bajar bg-fondo lg:hidden">
      <div className="franjas h-2.5" />
      <div className="mx-auto flex max-w-[30rem] items-center gap-3 px-6 py-2.5 max-[350px]:px-4">
        <Avatar nombre={barbero.name} url={barbero.logo_url} className="size-10" />
        <span className="min-w-0 flex-1 truncate text-lg font-bold">{barbero.name}</span>
        <span className="max-w-[50%] shrink-0 truncate text-suave">{detalle}</span>
      </div>
    </div>
  );
}

function Servicios({ lista, elegido, elegir }: { lista: Service[]; elegido: Service; elegir: (id: string) => void }) {
  const datosDe = (s: Service) => (
    <>
      <span className="min-w-0 flex-1"><span className="block text-xl font-bold leading-tight">{mayuscula(s.name)}</span><span className="block text-[15px] text-suave">{s.duration_minutes < 60 ? `${s.duration_minutes} minutos` : minutos(s.duration_minutes)}</span></span>
      <span className="titulo text-[2rem] tracking-normal">{plata(s.price)}</span>
    </>
  );
  const caja = "flex min-h-18 items-center gap-4 rounded-canto px-4.5 py-3.5";
  if (lista.length === 1) return <div className={cx(caja, "bg-panel")}>{datosDe(lista[0])}</div>;
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2.5 text-suave">¿Qué te hacés?</legend>
      {lista.map((s) => (
        <label key={s.id} className={cx(caja, "cursor-pointer transition-[scale] active:scale-[0.99] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-white", s.id === elegido.id ? "blanca" : "bg-panel")}>
          <input type="radio" name="servicio" className="sr-only" checked={s.id === elegido.id} onChange={() => elegir(s.id)} />
          {datosDe(s)}
        </label>
      ))}
    </fieldset>
  );
}

function Pie({ datos: { barbero } }: { datos: DatosPagina }) {
  const insta = instagramDe(barbero), mapa = mapaDe(barbero);
  const fila = "flex min-h-14 items-center gap-3.5 font-semibold hover:underline [&>svg]:size-6 [&>svg]:shrink-0 [&>svg]:text-suave";
  return (
    <footer className="mt-8">
      <div className="lista border-y">
        <Link className={fila} to="mis-turnos"><Calendar aria-hidden="true" /> Ver o cancelar mi turno</Link>
        {barbero.phone && <a className={fila} href={enlaceWhatsapp(barbero.phone)} target="_blank" rel="noreferrer"><MessageCircle aria-hidden="true" /> Escribirle por WhatsApp</a>}
        {insta && <a className={fila} href={insta.url} target="_blank" rel="noreferrer"><Instagram /> {insta.usuario}</a>}
        {mapa && <a className={fila} href={mapa} target="_blank" rel="noreferrer"><MapPin aria-hidden="true" /> {barbero.address}</a>}
      </div>
      <Link to="/peluqueros" className="mt-4 inline-flex min-h-12 items-center gap-2.5 text-suave hover:text-tinta">Turnos con <Marca className="gap-1.5 text-[1.45rem] text-tinta [&>svg]:h-5.5 [&>svg]:w-auto" /></Link>
    </footer>
  );
}
