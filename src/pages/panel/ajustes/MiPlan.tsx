import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CreditCard, MessageCircle } from "lucide-react";
import { Boton, Hoja, MensajeError, cx, estiloBoton } from "@/components/ui";
import { avisar } from "@/components/Avisos";
import { Poste } from "@/components/Poste";
import { suscripcion } from "@/lib/cuentas";
import { consultas, mensajeDe, refrescarBase, type Base } from "@/lib/datos";
import { plata } from "@/lib/formato";
import { MARCA } from "@/lib/marca";
import { comoEsta, estadoDe } from "@/lib/plan";
import { enlaceWhatsapp } from "@/lib/telefono";
import { fechaLarga } from "@/lib/tiempo";
import type { Plan } from "@/lib/types";
import { usePanel, useAccion } from "../contexto";

/** Queda anotado al salir hacia Mercado Pago, para comprobar al volver si se suscribió. */
const SALIO = "suscribiendo";
const salio = { anotar: () => { try { sessionStorage.setItem(SALIO, "si"); } catch { /* nada */ } }, sacar: () => { try { const s = sessionStorage.getItem(SALIO); sessionStorage.removeItem(SALIO); return s !== null; } catch { return false; } } };
const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** Vuelve a preguntarle a Mercado Pago cómo está la suscripción: siempre al abrir, y con más ganas si recién vuelve de pagar. */
function useSuscripcion(id: string, tiene: boolean, activo: boolean) {
  const [params, setParams] = useSearchParams();
  const recien = params.get("preapproval_id") ?? undefined;
  const [confirmando, setConfirmando] = useState(false), [tarda, setTarda] = useState(false), [yendo, setYendo] = useState(false);
  const mirado = useRef(false);

  const comprobar = useCallback(async (veces: number, numero?: string) => {
    for (let i = 0; i < veces; i++) {
      if (i) await espera(2500);
      try { await suscripcion({ accion: "revisar", recien: numero }); await refrescarBase(id); } catch { continue; }
      if (consultas.getQueryData<Base>(["base", id])?.cobros.some((c) => c.status === "authorized")) return true;
    }
    return false;
  }, [id]);
  const alVolver = useCallback(async (numero?: string) => {
    setYendo(false); setConfirmando(true); setTarda(false);
    const esta = await comprobar(numero ? 5 : 2, numero);
    setConfirmando(false);
    if (esta) avisar("Listo, ya quedó tu suscripción."); else if (numero) setTarda(true);
  }, [comprobar]);

  useEffect(() => {
    if (!activo || mirado.current) return;
    mirado.current = true;
    if (recien) setParams({}, { replace: true });
    if (salio.sacar() || recien) alVolver(recien); else if (tiene) comprobar(1);
  }, [activo, recien, tiene, setParams, alVolver, comprobar]);
  // Con "atrás", o cerrando la ventana de Mercado Pago en la app de la pantalla de inicio, la página vuelve sin cargarse de nuevo.
  useEffect(() => {
    const volver = () => { if (document.visibilityState === "visible" && salio.sacar()) alVolver(); };
    const eventos = ["pageshow", "focus"] as const;
    eventos.forEach((e) => window.addEventListener(e, volver)); document.addEventListener("visibilitychange", volver);
    return () => { eventos.forEach((e) => window.removeEventListener(e, volver)); document.removeEventListener("visibilitychange", volver); };
  }, [alVolver]);
  return { confirmando, tarda, yendo, setYendo };
}

export function MiPlan({ plan }: { plan: Plan }) {
  const { id, hoy, soporte, base: { barbero, cobros, config } } = usePanel();
  const e = estadoDe(plan, cobros, hoy), { como, cobro, hasta, quedan } = e;
  const { confirmando, tarda, yendo, setYendo } = useSuscripcion(id, cobros.some((c) => c.status !== "old" && c.status !== "cancelled"), config.cobra && !soporte && !plan.free_forever);
  const [error, setError] = useState<string | null>(null), [cancelando, setCancelando] = useState(false);
  const precio = config.precio ? plata(config.precio) : null, aMano = como === "pausa" && plan.pause_reason !== "unpaid";
  const puede = config.cobra && precio !== null && !aMano, tranquilo = como === "gratis" || como === "suscripto" || como === "pago";

  async function suscribirme() {
    if (yendo) return;
    setYendo(true); setError(null);
    try {
      const { link } = await suscripcion<{ link?: string }>({ accion: "empezar" });
      if (link) { salio.anotar(); location.href = link; return; }
      await refrescarBase(id);
    } catch (x) { setError(mensajeDe(x)); }
    setYendo(false);
  }

  if (confirmando) {
    return <section role="status" className="flex items-center gap-5 rounded-[18px] bg-panel p-5"><Poste ancho={16} alto={56} gira /><h2 className="titulo text-[2.1rem]">Confirmando tu suscripción</h2></section>;
  }
  const cuando = cobro?.next_charge && cobro.next_charge >= hoy ? fechaLarga(cobro.next_charge) : null;
  const texto = como === "suscripto" ? (cuando ? `El ${cobro!.last_charge ? "próximo" : "primer"} cobro es el ${cuando}: ${plata(cobro!.amount)}.` : `Son ${plata(cobro!.amount)} por mes, con Mercado Pago.`)
    : como === "falla" ? "Mercado Pago lo va a intentar de nuevo en estos días. Fijate que la tarjeta tenga plata, o poné otra."
    : como === "pausa" ? "Los clientes no pueden sacar turno. Tu agenda y tus clientes siguen guardados."
    : como === "pago" ? "No tenés una suscripción andando, así que después no se te cobra nada más."
    : como === "vencido" && puede ? `Tu página sigue abierta hasta el ${fechaLarga(e.tope!)}. Para que no se corte, suscribite.`
    : como === "prueba" && puede ? `Usás todo sin pagar. Suscribirte es opcional: si después querés seguir, son ${precio} por mes.`
    : precio ? `Después son ${precio} por mes, con todo incluido.` : "Tenés todo incluido. Cuando quieras seguir, escribinos.";
  const letraChica = `${como === "pausa" ? `Son ${precio} por mes y tu página se abre sola en el momento.` : como === "prueba" && quedan > 0 ? `Si te suscribís ahora, el primer cobro es recién el ${fechaLarga(hasta!)}.` : quedan > 0 ? `El ${como === "pago" ? "próximo" : "primer"} cobro es recién el ${fechaLarga(hasta!)}${como === "pago" ? `: ${precio} por mes` : ""}.` : `Son ${precio} por mes.`} Se paga con Mercado Pago y lo cancelás cuando quieras.`;

  return (
    <section className={cx("overflow-hidden rounded-[18px]", tranquilo ? "bg-panel" : "blanca")}>
      <div className="franjas h-2.5" aria-hidden="true" />
      <div className="p-5">
        <h2 className="titulo text-[2.3rem]">{comoEsta(e)}</h2>
        {como !== "gratis" && <p className="mt-2 text-suave">{texto}</p>}
        {tarda && !cobro && <p role="alert" className="mt-4 font-semibold">Mercado Pago todavía no nos confirmó tu suscripción. A veces tarda unos minutos: no la hagas de nuevo y volvé a entrar más tarde.</p>}
        {!soporte && (
          <>
            {cobro && (
              <div className="mt-5 grid gap-1.5 sm:max-w-md">
                {cobro.card_link && <a href={cobro.card_link} target="_blank" rel="noreferrer" className={estiloBoton(como === "falla" ? "lleno" : "gris")}><CreditCard className="size-5.5" aria-hidden="true" /> Cambiar la tarjeta</a>}
                <Boton v="texto" onClick={() => setCancelando(true)}>Cancelar la suscripción</Boton>
              </div>
            )}
            {!cobro && como !== "gratis" && (puede ? (
              <>
                <Boton v={como === "prueba" ? "gris" : "lleno"} className="mt-5 w-full sm:max-w-md" ocupado={yendo} onClick={suscribirme}>{yendo ? "Abriendo Mercado Pago" : como === "pausa" ? "Suscribirme y activarla" : "Suscribirme"}</Boton>
                {error ? <div className="mt-3"><MensajeError>{error}</MensajeError></div> : <p className="mt-3 text-[15px] leading-snug text-suave sm:max-w-md">{letraChica}</p>}
              </>
            ) : config.whatsapp && <a href={enlaceWhatsapp(config.whatsapp, `Hola, quiero ${como === "pausa" ? "activar" : "seguir con"} ${MARCA} en ${barbero.name}.`)} target="_blank" rel="noreferrer" className={cx(estiloBoton(), "mt-5 w-full sm:max-w-md")}><MessageCircle className="size-5.5" aria-hidden="true" /> {como === "pausa" ? "Activarla" : "Quiero seguir"}</a>)}
          </>
        )}
      </div>
      <Baja abierta={cancelando} cerrar={() => setCancelando(false)} hasta={quedan > 0 ? hasta : null} />
    </section>
  );
}

function Baja({ abierta, cerrar, hasta }: { abierta: boolean; cerrar: () => void; hasta: string | null }) {
  const { id } = usePanel(), { ocupado, hacer } = useAccion(), [error, setError] = useState<string | null>(null);
  const cancelar = () => { setError(null); hacer(async () => { await suscripcion({ accion: "baja" }); await refrescarBase(id); cerrar(); avisar("Cancelaste la suscripción. No se te cobra más."); }, setError); };
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo="¿Cancelar la suscripción?">
      <p className="text-suave">No se te cobra más. {hasta && `Tu página sigue abierta hasta el ${fechaLarga(hasta)}. `}Tus turnos y tus clientes quedan guardados.</p>
      <div className="mt-4"><MensajeError>{error}</MensajeError></div>
      <div className="mt-2 grid gap-2.5"><Boton v="peligro" ocupado={ocupado} onClick={cancelar}>{ocupado ? "Cancelando" : "Sí, cancelarla"}</Boton><Boton v="gris" disabled={ocupado} onClick={cerrar}>No, seguir igual</Boton></div>
    </Hoja>
  );
}
