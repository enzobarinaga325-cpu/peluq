import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, MessageCircle } from "lucide-react";
import { Campo, Portada, cx, estiloBoton } from "@/components/ui";
import { Colores } from "@/components/Colores";
import { Instagram } from "@/components/iconos";
import { Marca } from "@/components/Marca";
import { Poste } from "@/components/Poste";
import { enlaceDe, plata } from "@/lib/formato";
import { FRANJA_DE_SIEMPRE, useFranja } from "@/lib/franja";
import { cargarConfig, type Config } from "@/lib/publico";
import { enlaceWhatsapp } from "@/lib/telefono";
import { hora } from "@/lib/tiempo";
import { useTitulo } from "@/lib/useTitulo";
import { MARCA } from "@/lib/marca";
import { Telefono } from "./Telefono";

const EJEMPLO = "Casa Oliva";
/** Lo que se lleva a la página del alta. */
export type Empezado = { nombre: string; color: string };

const SECCION = "mx-auto max-w-6xl px-6 max-[350px]:px-4 lg:px-10";
const H2 = "titulo text-[min(3.7rem,14.4vw)] leading-none lg:text-[5.6rem]";
const BAJADA = "text-lg text-[#c9c9c9] lg:text-[1.35rem]";

/** La página que lee un peluquero que todavía no la usa. Los nombres de los ejemplos son inventados. */
export function Venta() {
  const [nombre, setNombre] = useState(""), [color, setColor] = useState(FRANJA_DE_SIEMPRE);
  const [config, setConfig] = useState<Config | null>(null);
  useFranja({ color });
  useTitulo(`${MARCA}: turnos para peluquerías y barberías`);
  useEffect(() => { cargarConfig().then(setConfig); }, []);
  // El contacto llega después que la página: si el link venía a eso, se baja recién ahí.
  useEffect(() => { if (config && location.hash === "#contacto") document.getElementById("contacto")?.scrollIntoView(); }, [config]);
  const alta = (texto: string, className?: string) => <Link to="/registro" state={{ nombre: nombre.trim(), color } satisfies Empezado} className={cx(estiloBoton(), className)}>{texto}</Link>;
  return (
    <div className="overflow-x-clip">
      <div className="relative flex min-h-svh flex-col">
        <span className="absolute inset-x-0 top-0 h-[min(133vw,80svh)] lg:hidden"><Portada fundido="60%" /></span>
        <span className="absolute inset-y-0 right-0 w-[58%] max-lg:hidden"><Portada fundido="80%" posicion="50% 40%" /><span className="absolute inset-y-0 left-0 w-1/2 bg-linear-to-r from-fondo to-transparent" /></span>
        <header className={cx(SECCION, "relative flex w-full items-center justify-between pt-5 lg:pt-8")}>
          <Marca className="lg:text-[2.6rem]" />
          <Link to="/ingresar" className="-mr-3 inline-flex min-h-12 items-center px-3 text-lg font-semibold underline-offset-[6px] hover:underline">Entrar</Link>
        </header>
        <section className={cx(SECCION, "relative mt-auto w-full animate-aparecer pb-8 pt-52 lg:pb-12 lg:pt-12")}>
          <h1 className="titulo text-[min(5.3rem,21.2vw)] leading-[0.86] lg:text-[min(9.6rem,10.8vw,14.4svh)]">Vos cortá. <br />Los turnos <br />se anotan <br />solos.</h1>
          <p className={cx(BAJADA, "mt-5 lg:mt-7 lg:max-w-lg")}>Tus clientes eligen día y hora desde el celular, sin escribirte.</p>
          {alta("Crear mi página gratis", "mt-6 w-full sm:w-auto sm:px-9 lg:mt-8")}
          <p className="mt-3.5 text-suave max-sm:text-center">Un mes gratis. No pide tarjeta.</p>
        </section>
      </div>
      <main>
        <Tuya nombre={nombre} setNombre={setNombre} color={color} setColor={setColor} />
        <Prueba />
        <Dia />
        <Aparte />
        <Precio config={config}>{alta("Crear mi página", "mt-8 w-full sm:w-auto sm:px-12")}</Precio>
        <Preguntas config={config} />
      </main>
      <Final config={config} />
    </div>
  );
}

/** El teléfono muestra la página de quien está leyendo. */
function Tuya({ nombre, setNombre, color, setColor }: { nombre: string; setNombre: (s: string) => void; color: string; setColor: (s: string) => void }) {
  const quien = nombre.trim() || EJEMPLO;
  return (
    <section aria-label="Cómo quedaría tu página" className={cx(SECCION, "pt-20 lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-24 lg:pt-36")}>
      <div>
        <h2 className={H2}>Así queda la tuya</h2>
        <p className={cx(BAJADA, "mt-4 lg:mt-6")}>Con tu nombre, tu foto y tu poste.</p>
        <Campo etiqueta="Probá con el nombre de tu peluquería" value={nombre} maxLength={40} autoComplete="organization" autoCapitalize="words" enterKeyHint="done" placeholder={EJEMPLO} onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} className="mt-7 lg:max-w-md" />
        <Colores sueltos valor={color} cambiar={setColor} className="mt-3 lg:max-w-md" />
        <p className="mt-4 text-suave [overflow-wrap:anywhere]">Tu link: <span className="font-semibold text-tinta">{location.host}/{enlaceDe(quien) || enlaceDe(EJEMPLO)}</span></p>
      </div>
      <Telefono nombre={quien} className="mx-auto mt-10 max-[350px]:-mx-3.5 lg:mt-0" />
    </section>
  );
}

const TARDE = [{ de: 930, nombre: "Julián Peralta" }, { de: 1065, nombre: "Gonzalo Vidal" }, { de: 1155, nombre: "Tadeo Lamas", fijo: true }];
const LIBRES = [975, 1020, 1110, 1200];
const HOJA = "rounded-hoja bg-panel p-5 lg:p-9";
/** Se saca un turno de mentira y se ve cómo entra en la agenda. */
function Prueba() {
  const [elegida, setElegida] = useState<number | null>(null);
  const filas = [...TARDE.map((t) => ({ ...t, vos: false })), ...(elegida === null ? [] : [{ de: elegida, nombre: "Vos", fijo: false, vos: true }])].sort((a, b) => a.de - b.de);
  return (
    <section className={cx(SECCION, "pt-24 lg:pt-44")}>
      <h2 className={H2}>Sacate un turno</h2>
      <p className={cx(BAJADA, "mt-4 lg:mt-6")}>Tocá una hora, como si fueras el cliente.</p>
      <div className="mt-7 grid gap-3 lg:mt-12 lg:grid-cols-2 lg:gap-5">
        <div className={HOJA}>
          <p className="flex items-center gap-3 rounded-canto bg-realce px-4.5 py-3.5"><span className="flex-1 leading-snug"><span className="block text-[19px] font-bold">Corte</span><span className="block text-[15px] text-suave">45 minutos</span></span><span className="titulo text-[2.05rem]">{plata(18000)}</span></p>
          <h3 className="titulo pb-4 pt-7 text-[2.1rem]">Mañana a la tarde</h3>
          <div role="radiogroup" aria-label="Hora" className="grid grid-cols-4 gap-2 max-[350px]:grid-cols-2">
            {LIBRES.map((h) => <button key={h} type="button" role="radio" aria-checked={h === elegida} onClick={() => setElegida(h)} className={cx("numero min-h-15 rounded-campo text-[1.35rem] transition-[scale,background-color] active:scale-95", h === elegida ? "bg-tinta text-fondo" : "bg-realce hover:brightness-125")}>{hora(h)}</button>)}
          </div>
          <p aria-live="polite" className={cx("mt-5 min-h-12", elegida === null ? "text-suave" : "font-semibold")}>{elegida === null ? "Tu cliente pone su nombre, su celular y listo. No se baja nada." : `Listo. Tenés turno mañana a las ${hora(elegida)}.`}</p>
        </div>
        <div className={HOJA}>
          <h3 className="titulo text-[2.1rem]">Y esto ves vos</h3>
          <ul className="lista mt-2">
            {filas.map((f) => (
              <li key={f.vos ? "vos" : f.de} className={cx("flex min-h-19 items-center gap-3", f.vos && "blanca -mx-2.5 animate-aparecer rounded-canto !border-0 px-2.5")}>
                <span className="titulo w-22 shrink-0 text-[2.05rem] tracking-normal">{hora(f.de)}</span>
                <span className="min-w-0 flex-1 leading-snug"><span className="block text-[19px] font-bold">{f.nombre}</span><span className="block text-[15px] text-suave">{f.vos ? "Recién, por tu página" : f.fijo ? "Viene todas las semanas" : "Corte"}</span></span>
                {f.vos && <Poste ancho={12} alto={38} gira className="mr-2" />}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

const MOMENTOS: [string, string[]][] = [
  ["Mientras cortás", ["Sacan turno a cualquier hora, también de noche o un domingo.", "Dos turnos nunca se pisan.", "El que no puede venir cancela solo, y esa hora vuelve a quedar libre."]],
  ["Al cerrar el día", ["Les recordás el turno a los de mañana por WhatsApp, con un toque cada uno.", "El que viene todos los viernes ya tiene su lugar guardado.", "Cerrás un feriado o tus vacaciones en un momento."]],
  ["A fin de mes", ["Ves cuánto hiciste y qué días se te llenan.", "Sabés quién hace rato que no viene, y le escribís.", "Los turnos no se borran, y te los podés llevar en una planilla."]],
];
function Dia() {
  return (
    <section aria-label="Para qué sirve" className={cx(SECCION, "space-y-16 pt-24 lg:space-y-0 lg:pt-40")}>
      {MOMENTOS.map(([cuando, cosas]) => (
        <div key={cuando} className="lg:grid lg:grid-cols-2 lg:gap-16 lg:border-t lg:py-14">
          <h2 className={H2}>{cuando}</h2>
          <ul className="lista mt-4 lg:mt-0">{cosas.map((c) => <li key={c} className="py-4.5 text-[19px] font-semibold leading-snug lg:text-[1.35rem] lg:first:pt-1">{c}</li>)}</ul>
        </div>
      ))}
    </section>
  );
}

function Aparte() {
  return (
    <section className={cx(SECCION, "grid items-center gap-14 pt-24 lg:grid-cols-[24rem_1fr] lg:gap-24 lg:pt-36")}>
      <img src="/cartel.webp" alt="Cartel con el nombre de la peluquería, un poste de barbería y un código para sacar turno" width={720} height={1018} loading="lazy" className="mx-auto w-full max-w-72 -rotate-3 rounded-[10px] shadow-2xl shadow-black outline outline-[#3d3d3d] lg:max-w-none" />
      <div>
        <h2 className={H2}>Un cartel para tu espejo</h2>
        <p className={cx(BAJADA, "mt-4 lg:mt-6")}>Viene armado con tu nombre y tu código. Lo imprimís, lo pegás, y el que está esperando ya saca el próximo.</p>
        <h2 className={cx(H2, "mt-20")}>Cada uno con lo suyo</h2>
        <p className={cx(BAJADA, "mt-4 lg:mt-6")}>Tu página, tu agenda y tu contraseña. Aunque trabajen varios en el mismo local, nadie ve los turnos ni los números de otro.</p>
      </div>
    </section>
  );
}

function Precio({ config, children }: { config: Config | null; children: ReactNode }) {
  return (
    <section className="blanca mt-28 lg:mt-44">
      <div className="franjas h-3 lg:h-4" aria-hidden="true" />
      <div className={cx(SECCION, "py-14 lg:py-24")}>
        <h2 className="titulo text-[min(8rem,31.4vw)] leading-[0.88] lg:text-[min(12.2rem,15vw)]">Un mes <br className="lg:hidden" />gratis</h2>
        <p className="mt-6 max-w-xl text-lg lg:mt-8 lg:text-[1.35rem]">{config?.precio ? `Después son ${plata(config.precio)} por mes, con todo incluido.` : "Probala con tus clientes de verdad."} Si no te sirve, no pagás nada.</p>
        {config?.precio && config.cobra && <p className="mt-3 max-w-xl text-suave">Se paga con Mercado Pago y lo cancelás cuando quieras.</p>}
        {children}
      </div>
    </section>
  );
}

const PREGUNTAS: [string, string][] = [
  ["¿Mis clientes tienen que bajarse algo?", "No. Abren tu link, eligen la hora y dejan su nombre y su celular."],
  ["¿Y los que me siguen escribiendo por WhatsApp?", "Los anotás vos en dos toques, y tu página deja de ofrecer esa hora."],
  ["¿Qué pasa si dos eligen el mismo horario?", "Se lo queda el primero. Al otro le avisa en el momento y le muestra los que siguen libres."],
  ["¿Cuánto tardo en armarla?", "Unos dos minutos: el nombre, cuánto sale el corte y qué días atendés. Lo demás lo cambiás cuando quieras."],
  ["¿Anda en mi celular?", "Sí, en iPhone, en Android y en la computadora. La podés dejar en la pantalla de inicio, como una app."],
  ["¿Y si dejo de usarla?", "Tus turnos y tus clientes quedan guardados. Antes de irte te los podés bajar en una planilla."],
];
function Preguntas({ config }: { config: Config | null }) {
  const lista: typeof PREGUNTAS = config?.precio && config.cobra ? [...PREGUNTAS.slice(0, -1), ["¿Cómo se paga?", `El primer mes no pagás nada y no te pedimos tarjeta. Si te sirve, te suscribís desde tu panel con Mercado Pago: son ${plata(config.precio)} por mes, se cobran solos y lo cancelás ahí mismo cuando quieras.`], ...PREGUNTAS.slice(-1)] : PREGUNTAS;
  return (
    <section className={cx(SECCION, "pt-24 lg:grid lg:grid-cols-[1fr_1.35fr] lg:gap-16 lg:pt-36")}>
      <h2 className={H2}>Antes de arrancar</h2>
      <div className="lista mt-5 lg:mt-0">
        {lista.map(([p, r]) => (
          <details key={p} className="group">
            <summary className="flex min-h-18 list-none items-center gap-4 py-4 text-[19px] [&::-webkit-details-marker]:hidden"><span className="flex-1 font-bold leading-snug">{p}</span><ChevronDown className="size-6 shrink-0 text-suave transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
            <p className="pb-6 pr-10 text-lg text-suave">{r}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function Final({ config }: { config: Config | null }) {
  const hay = config?.whatsapp || config?.instagram;
  const boton = cx(estiloBoton("gris"), "w-full sm:w-auto sm:px-8");
  return (
    <footer className={cx(SECCION, "pb-10 pt-24 lg:pt-36")}>
      {hay && (
        <section id="contacto" className="scroll-mt-10 pb-20">
          <h2 className={H2}>¿Te quedó alguna duda?</h2>
          <p className={cx(BAJADA, "mt-4 lg:mt-6")}>Escribinos y te responde alguien del equipo.</p>
          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
            {config.whatsapp && <a href={enlaceWhatsapp(config.whatsapp, `Hola, quiero preguntarles por ${MARCA}.`)} target="_blank" rel="noreferrer" className={boton}><MessageCircle className="size-6" aria-hidden="true" /> Por WhatsApp</a>}
            {config.instagram && <a href={`https://instagram.com/${config.instagram}`} target="_blank" rel="noreferrer" className={boton}><Instagram className="size-6" /> Por Instagram</a>}
          </div>
        </section>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-8 border-t pt-6"><Marca /><Link to="/ingresar" className="inline-flex min-h-12 items-center font-semibold underline-offset-[6px] hover:underline">Entrar a mi panel</Link></div>
    </footer>
  );
}
