import type { ReactNode } from "react";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import { CalendarX2, ChevronRight, Clock, Copy, ExternalLink, Palette, QrCode, Scissors, Share2, Store, UserRound, type LucideIcon } from "lucide-react";
import { Avatar, Boton, cx, estiloBoton } from "@/components/ui";
import { Nombre } from "@/components/Nombre";
import { avisar } from "@/components/Avisos";
import { cuantos, plata } from "@/lib/formato";
import { comoEsta, estadoDe } from "@/lib/plan";
import { DIAS, SEMANA, hora, mayuscula, nombreDia } from "@/lib/tiempo";
import { useTitulo } from "@/lib/useTitulo";
import { DISENOS, disenoDe } from "@/lib/diseno";
import type { Base } from "@/lib/datos";
import { Cuerpo, Encabezado } from "./Encabezado";
import { usePanel } from "./contexto";
import { MiPagina } from "./ajustes/MiPagina";
import { Servicios } from "./ajustes/Servicios";
import { Horarios } from "./ajustes/Horarios";
import { PantallaDiseno } from "./ajustes/Diseno";
import { DiasCerrados } from "./ajustes/DiasCerrados";
import { Cartel } from "./ajustes/Cartel";
import { Cuenta } from "./ajustes/Cuenta";

export function Ajustes() {
  return (
    <Routes>
      <Route index element={<Indice />} />
      <Route path="pagina" element={<MiPagina />} />
      <Route path="diseno" element={<PantallaDiseno />} />
      <Route path="servicios" element={<Servicios />} />
      <Route path="horarios" element={<Horarios />} />
      <Route path="cerrados" element={<DiasCerrados />} />
      <Route path="cartel" element={<Cartel />} />
      <Route path="cuenta" element={<Cuenta />} />
      <Route path="*" element={<Navigate to="/panel/ajustes" replace />} />
    </Routes>
  );
}

export const enlaceCorto = (slug: string) => `${location.host}/${slug}`;
export async function compartir(nombre: string, slug: string) {
  const url = `${location.origin}/${slug}`;
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share({ title: `Turnos con ${nombre}`, url }); return; } catch (e) { if ((e as Error).name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(url); avisar("Copiaste tu link."); } catch { avisar(`Tu link es ${url}`); }
}

/** "Martes a sábado, 9:00 a 19:00": los días seguidos con el mismo horario van juntos. */
export function resumenHorarios(horarios: Base["horarios"]): string {
  const de = (d: number) => horarios.filter((h) => h.active && h.day_of_week === d).sort((a, b) => a.start_time.localeCompare(b.start_time)).map((h) => `${hora(h.start_time)} a ${hora(h.end_time)}`).join(" y ");
  const grupos: { a: number; b: number; t: string }[] = [];
  for (const d of SEMANA) {
    const t = de(d), u = grupos.at(-1);
    if (u && u.t === t) u.b = d; else grupos.push({ a: d, b: d, t });
  }
  const abiertos = grupos.filter((g) => g.t);
  if (!abiertos.length) return "Sin horarios cargados";
  const g = abiertos[0], dias = g.a === g.b ? DIAS[g.a] : `${DIAS[g.a]} a ${DIAS[g.b]}`;
  return `${mayuscula(dias)}, ${g.t}${abiertos.length > 1 ? " y más" : ""}`;
}

function Indice() {
  useTitulo("Ajustes");
  const { base: { barbero, servicios, horarios, excepciones, plan, cobros }, hoy } = usePanel();
  const activos = servicios.filter((s) => s.active);
  const cerrado = excepciones.find((e) => e.is_closed && e.date >= hoy);
  const pago = plan && estadoDe(plan, cobros, hoy);
  const fila = (a: string, Icono: LucideIcon, titulo: string, detalle: ReactNode) => (
    <li><Link to={`/panel/ajustes/${a}`} className="group flex min-h-20 items-center gap-4.5 py-3"><Icono className="size-6.5 shrink-0" aria-hidden="true" /><span className="min-w-0 flex-1 leading-snug"><span className="block text-[19px] font-bold">{titulo}</span><span className="block text-[15px] text-suave">{detalle}</span></span><ChevronRight className="size-5.5 shrink-0 text-suave group-hover:text-tinta" aria-hidden="true" /></Link></li>
  );
  return (
    <>
      <Encabezado titulo="Ajustes" />
      <Cuerpo ancho="max-w-3xl">
        <section aria-label="Tu página" className="rounded-[18px] bg-panel p-5">
          <div className="flex items-center gap-4"><Avatar nombre={barbero.name} url={barbero.logo_url} className="size-17" /><span className="min-w-0 flex-1"><Nombre como="p" texto={barbero.name} tope={34} alto={64} lugar={210} /><span className="mt-1.5 block text-[15px] text-suave [overflow-wrap:anywhere]">{enlaceCorto(barbero.slug)}</span></span></div>
          <div className="mt-5 grid grid-cols-2 gap-2 max-[350px]:grid-cols-1">
            <Boton chico className="px-2" onClick={() => compartir(barbero.name, barbero.slug)}><Share2 className="size-5.5 lg:hidden" aria-hidden="true" /><Copy className="hidden size-5.5 lg:block" aria-hidden="true" /> <span className="lg:hidden">Compartir</span><span className="hidden lg:inline">Copiar el link</span></Boton>
            <a href={`/${barbero.slug}`} target="_blank" rel="noreferrer" className={cx(estiloBoton("gris", true), "px-2")}><ExternalLink className="size-5.5 max-sm:hidden" aria-hidden="true" /> Ver mi página</a>
          </div>
        </section>
        <ul className="lista mt-4">
          {fila("pagina", Store, "Mi página", "Foto, logo, WhatsApp y dirección")}
          {fila("diseno", Palette, "Diseño", "diseno" in barbero ? `${DISENOS[disenoDe(barbero)].nombre}. Elegí entre ${Object.keys(DISENOS).length}` : "El color de tu poste")}
          {fila("servicios", Scissors, "Servicios y precios", activos.length === 1 ? `${mayuscula(activos[0].name)}, ${plata(activos[0].price)}` : activos.length ? cuantos(activos.length, "servicio", "servicios") : "Todavía no cargaste ninguno")}
          {fila("horarios", Clock, "Horarios", resumenHorarios(horarios))}
          {fila("cerrados", CalendarX2, "Días cerrados y vacaciones", cerrado ? `Próximo: ${nombreDia(cerrado.date, hoy)}` : "Ninguno por ahora")}
          {fila("cartel", QrCode, "Cartel con tu QR", "Para el espejo o la puerta")}
          {fila("cuenta", UserRound, "Mi cuenta", !pago || pago.como === "gratis" ? "Contraseña y salir" : comoEsta(pago))}
        </ul>
      </Cuerpo>
    </>
  );
}
