import { lazy, Suspense, type ComponentType } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Cargando, Falla } from "@/components/ui";
import { Pagina } from "@/pages/publico/Pagina";
import { MisTurnos } from "@/pages/publico/MisTurnos";
import { primerPagina } from "@/lib/publico";
import { useCarga } from "@/lib/usoCarga";

/**
 * La página del cliente va en la primera carga; el panel y la venta se bajan al abrirlos.
 * Si se publicó una versión nueva con la app abierta, el archivo viejo ya no está: se recarga una vez.
 */
function alAbrir<M extends Record<string, unknown>>(pedir: () => Promise<M>, nombre: keyof M) {
  return lazy(() => pedir().then(
    (m) => { sessionStorage.removeItem("recargado"); return { default: m[nombre] as ComponentType }; },
    (e) => {
      if (sessionStorage.getItem("recargado")) throw e;
      sessionStorage.setItem("recargado", "1");
      location.reload();
      return new Promise<never>(() => {});
    },
  ));
}
const Venta = alAbrir(() => import("@/pages/venta/Venta"), "Venta");
const Ingresar = alAbrir(() => import("@/pages/venta/Ingresar"), "Ingresar");
const Registro = alAbrir(() => import("@/pages/venta/Registro"), "Registro");
const Panel = alAbrir(() => import("@/pages/panel/Panel"), "Panel");
const Gestion = alAbrir(() => import("@/pages/gestion/Gestion"), "Gestion");

/** En la dirección original, los clientes entran por el inicio: los lleva a la página de siempre. */
const DIRECCION_ORIGINAL = /^zenka\./;
function Inicio() {
  return DIRECCION_ORIGINAL.test(location.hostname) ? <InicioOriginal /> : <Venta />;
}
function InicioOriginal() {
  const { datos, error, cargar } = useCarga(primerPagina, []);
  if (error) return <Falla titulo="No hay conexión" probar={cargar}>No pudimos cargar los horarios. Fijate si tenés señal.</Falla>;
  if (datos) return <Navigate to={`/${datos}`} replace />;
  return datos === null ? <Venta /> : <Cargando />;
}

/** Las direcciones del panel anterior, por si quedaron guardadas en el teléfono. */
const ANTES: Record<string, string> = { "/admin/login": "/ingresar", "/admin/configuracion": "/panel/ajustes" };
function PanelAnterior() {
  return <Navigate to={ANTES[useLocation().pathname.replace(/\/$/, "")] ?? "/panel"} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<Cargando />}>
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/peluqueros" element={<Venta />} />
          <Route path="/ingresar" element={<Ingresar />} />
          <Route path="/registro" element={<Registro />} />
          <Route path="/panel/*" element={<Panel />} />
          <Route path="/gestion" element={<Gestion />} />
          <Route path="/admin/*" element={<PanelAnterior />} />
          <Route path="/:slug" element={<Pagina />} />
          <Route path="/:slug/mis-turnos" element={<MisTurnos />} />
          <Route path="*" element={<Falla titulo="No encontramos esta página">Puede que el link esté mal escrito.</Falla>} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
