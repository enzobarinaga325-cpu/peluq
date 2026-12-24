import { useState, type FormEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { CircleAlert, CircleCheck, Eye } from "lucide-react";
import { Boton, Campo, MensajeError, cx, estiloBoton } from "@/components/ui";
import { avisar } from "@/components/Avisos";
import { suscripcion } from "@/lib/cuentas";
import { consultas, mensajeDe } from "@/lib/datos";
import { MARCA } from "@/lib/marca";

const PANEL = "https://www.mercadopago.com.ar/developers/panel/app";
type Cuenta = { cuenta: string | null; anda: boolean; error: "identidad" | "rechazo" | null };
/** Qué cuenta cobra las suscripciones y si está bien. La clave no vuelve nunca del servidor. */
export const useCobro = (hay: boolean) => useQuery({ queryKey: ["mercado-pago"], enabled: hay, staleTime: 5 * 60_000, queryFn: () => suscripcion<Cuenta>({ accion: "estado" }) });
/** Algo que hay que arreglar para poder seguir cobrando. */
export const problemaDe = (c?: Cuenta) => (!c?.cuenta ? null
  : !c.anda ? "Mercado Pago ya no reconoce tu clave, así que nadie se puede suscribir. Pegá una nueva."
  : c.error === "identidad" ? "A tu cuenta de Mercado Pago le falta validar la identidad. Hasta que lo hagas en la app, nadie se puede suscribir."
  : c.error ? "Mercado Pago rechazó la última suscripción que se quiso hacer. Fijate si te dejó algún aviso en la app." : null);

export function MercadoPago({ listo }: { listo: () => void }) {
  const { data, isPending, isError, refetch } = useCobro(true);
  const [cambiar, setCambiar] = useState(false), [ocupado, setOcupado] = useState<"muestra" | "sacar" | null>(null), [error, setError] = useState<string | null>(null);
  const hacer = async (que: "muestra" | "sacar", f: () => Promise<void>) => { if (ocupado) return; setOcupado(que); setError(null); try { await f(); } catch (e) { setError(mensajeDe(e)); } setOcupado(null); };
  const quedo = (c: Cuenta) => { consultas.setQueryData(["mercado-pago"], c); setCambiar(false); listo(); };
  const problema = problemaDe(data), pegar = !data?.cuenta || !data.anda || cambiar;
  return (
    <section id="mercado-pago" className="mt-14 scroll-mt-6">
      <h2 className="titulo text-[2.1rem]">Cobrar con Mercado Pago</h2>
      {isPending ? <p className="mt-1.5 text-suave">Mirando tu cuenta.</p>
        : isError ? <><p className="mt-1.5 text-suave">No pudimos preguntar cómo está. Fijate si tenés señal.</p><Boton v="gris" className="mt-4 w-full" onClick={() => refetch()}>Probar de nuevo</Boton></>
        : (
          <>
            {data.cuenta && (
              <div className="mt-4 rounded-canto bg-panel p-5">
                <p className={cx("flex items-start gap-2.5 font-semibold", problema ? "text-ojo" : "text-bien")}>{problema ? <CircleAlert className="mt-0.5 size-6 shrink-0" aria-hidden="true" /> : <CircleCheck className="mt-0.5 size-6 shrink-0" aria-hidden="true" />}{problema ?? "Conectado"}</p>
                <p className="mt-2 text-suave [overflow-wrap:anywhere]">La plata de cada suscripción va a <span className="font-semibold text-tinta">{data.cuenta}</span>.</p>
              </div>
            )}
            {pegar ? (
              <>
                {!data.cuenta && <p className="mt-1.5 text-suave">Cada peluquero nuevo paga su mes y la plata va directo a tu cuenta. Se conecta una sola vez, y desde la compu es más fácil.</p>}
                <Pasos />
                <Clave cambia={!!data.cuenta} quedo={quedo} volver={cambiar && data.anda ? () => setCambiar(false) : undefined} />
              </>
            ) : (
              <div className="mt-2.5 grid gap-2.5">
                <Boton v="gris" ocupado={ocupado === "muestra"} onClick={() => hacer("muestra", async () => { location.href = (await suscripcion<{ link: string }>({ accion: "muestra" })).link; await new Promise((ok) => setTimeout(ok, 6000)); })}><Eye className="size-5.5" aria-hidden="true" /> {ocupado === "muestra" ? "Abriendo Mercado Pago" : "Ver la pantalla de pago"}</Boton>
                <div className="flex flex-wrap gap-x-7">
                  <Boton v="texto" onClick={() => setCambiar(true)}>Cambiar la clave</Boton>
                  <Boton v="texto" ocupado={ocupado === "sacar"} onClick={() => hacer("sacar", async () => { quedo(await suscripcion<Cuenta>({ accion: "desconectar" })); avisar("Desconectaste Mercado Pago."); })}>Desconectar</Boton>
                </div>
              </div>
            )}
            {error && <div className="mt-3"><MensajeError>{error}</MensajeError></div>}
          </>
        )}
    </section>
  );
}

const Paso = ({ n, children }: { n: number; children: ReactNode }) => <li className="flex gap-4 py-4"><span aria-hidden="true" className="titulo w-6 shrink-0 text-[1.9rem]">{n}</span><div className="min-w-0 flex-1 leading-snug">{children}</div></li>;
const Pasos = () => (
  <ol className="lista mt-3">
    <Paso n={1}>Entrá a tus aplicaciones de Mercado Pago, con la cuenta donde querés recibir la plata.<div className="mt-3 flex"><a href={PANEL} target="_blank" rel="noreferrer" className={cx(estiloBoton("gris", true), "w-full sm:w-auto")}>Abrir Mercado Pago</a></div></Paso>
    <Paso n={2}>Tocá <b>Crear aplicación</b>, elegí <b>Suscripciones</b> y de nombre ponele {MARCA}.</Paso>
    <Paso n={3}>Adentro de esa aplicación, tocá <b>Credenciales</b>, elegí <b>Producción</b> y activalas. Si te pide un sitio web, poné {location.host}.</Paso>
    <Paso n={4}>Copiá el <b>Access Token</b> (no la Public Key) y pegalo acá abajo.</Paso>
  </ol>
);

function Clave({ cambia, quedo, volver }: { cambia: boolean; quedo: (c: Cuenta) => void; volver?: () => void }) {
  const [clave, setClave] = useState(""), [error, setError] = useState<string | null>(null), [ocupado, setOcupado] = useState(false);
  async function conectar(e: FormEvent) {
    e.preventDefault();
    if (ocupado) return;
    if (!clave.trim()) return setError("Pegá el Access Token.");
    setOcupado(true); setError(null);
    try { const c = await suscripcion<Cuenta>({ accion: "conectar", clave: clave.trim() }); setClave(""); quedo(c); avisar("Listo, ya podés cobrar."); } catch (x) { setError(mensajeDe(x)); }
    setOcupado(false);
  }
  return (
    <form onSubmit={conectar} noValidate className="mt-2 space-y-2.5">
      <Campo etiqueta="Access Token" type="password" name="access-token" autoComplete="off" autoCapitalize="none" spellCheck={false} value={clave} error={error} ayuda="Queda guardado en el servidor y no se vuelve a mostrar. No se lo pases a nadie." onChange={(e) => { setClave(e.target.value); setError(null); }} />
      <div className="flex gap-2.5 pt-2.5">{volver && <Boton v="gris" disabled={ocupado} onClick={volver}>Volver</Boton>}<Boton type="submit" className="flex-1" ocupado={ocupado}>{ocupado ? "Comprobando" : cambia ? "Guardar la clave" : "Conectar"}</Boton></div>
    </form>
  );
}
