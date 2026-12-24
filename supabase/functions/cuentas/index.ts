// Altas y contraseñas de Zenka. Necesita la migración supabase_zenka.sql.
//   alta:  pública. Crea la cuenta, la peluquería y 30 días de prueba.
//   crear: lo mismo, hecho por quien administra Zenka.
//   clave: quien administra Zenka le pone una contraseña nueva a un peluquero.
// Se publica sin verificación de JWT (el alta la hace alguien que todavía no tiene cuenta): los permisos se controlan acá.
const BASE = Deno.env.get("SUPABASE_URL")!;
const SERVICIO = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, x-client-info, apikey, content-type", "access-control-allow-methods": "POST, OPTIONS" };
const POR_CONEXION = 5, POR_DIA = 60;

/** Un error que se le muestra tal cual a la persona. */
class Aviso extends Error {
  codigo: string; estado: number;
  constructor(mensaje: string, codigo: string, estado = 400) { super(mensaje); this.codigo = codigo; this.estado = estado; }
}
const responder = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, "content-type": "application/json" } });

async function base(ruta: string, method = "GET", cuerpo?: unknown, token = SERVICIO) {
  const r = await fetch(BASE + ruta, { method, headers: { apikey: SERVICIO, authorization: `Bearer ${token}`, "content-type": "application/json", prefer: "return=representation,count=exact" }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
  const texto = await r.text();
  let datos: any = null;
  try { datos = texto ? JSON.parse(texto) : null; } catch { /* no era JSON */ }
  return { ok: r.ok, estado: r.status, datos, total: Number(r.headers.get("content-range")?.split("/")[1]) || 0 };
}

async function soloAdministracion(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const yo = token ? await base("/auth/v1/user", "GET", undefined, token) : null;
  const perfil = yo?.ok && yo.datos?.id ? await base(`/rest/v1/staff_profiles?user_id=eq.${yo.datos.id}&select=role`) : null;
  if (perfil?.datos?.[0]?.role !== "owner") throw new Aviso("Esto lo hace solo quien administra Zenka.", "permiso", 403);
}

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
function datosDe(b: any) {
  const d = {
    nombre: texto(b.nombre, 60), telefono: texto(b.telefono, 25), mail: texto(b.mail, 200).toLowerCase(), clave: typeof b.clave === "string" ? b.clave : "",
    servicio: texto(b.servicio, 60), precio: Math.round(Number(b.precio)) || 0, minutos: Math.round(Number(b.minutos)) || 45,
    dias: (Array.isArray(b.dias) ? b.dias : []).filter((x: unknown) => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 6), desde: texto(b.desde, 5) || "09:00", hasta: texto(b.hasta, 5) || "20:00",
  };
  if (d.nombre.length < 2) throw new Aviso("Falta el nombre de la peluquería.", "nombre");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.mail)) throw new Aviso("Ese mail no parece completo.", "mail");
  if (d.clave.length < 8 || d.clave.length > 72) throw new Aviso("La contraseña tiene que tener entre 8 y 72 letras o números.", "clave");
  if (d.precio < 0 || d.precio > 10_000_000 || d.minutos < 5 || d.minutos > 480) throw new Aviso("Revisá el precio y cuánto tarda.", "servicio");
  if (!/^\d\d:\d\d$/.test(d.desde) || !/^\d\d:\d\d$/.test(d.hasta) || d.desde >= d.hasta) throw new Aviso("La hora de cierre tiene que ser después de la de apertura.", "horario");
  return d;
}

async function crear(d: ReturnType<typeof datosDe>) {
  const u = await base("/auth/v1/admin/users", "POST", { email: d.mail, password: d.clave, email_confirm: true });
  if (!u.ok) {
    const codigo = u.datos?.error_code ?? u.datos?.code ?? "";
    if (codigo === "email_exists" || /already/i.test(u.datos?.msg ?? "")) throw new Aviso("Ese mail ya tiene una cuenta. Entrá con tu contraseña.", "mail_usado", 409);
    if (codigo === "weak_password") throw new Aviso("Esa contraseña es muy fácil de adivinar. Probá con otra.", "clave");
    if (codigo === "validation_failed" || codigo === "email_address_invalid") throw new Aviso("Ese mail no parece completo.", "mail");
    throw new Error(`alta de usuario: ${u.estado} ${codigo}`);
  }
  const p = await base("/rest/v1/rpc/crear_peluquero", "POST", { p_user: u.datos.id, p_nombre: d.nombre, p_telefono: d.telefono, p_servicio: d.servicio, p_precio: d.precio, p_minutos: d.minutos, p_dias: d.dias, p_desde: d.desde, p_hasta: d.hasta });
  if (!p.ok || !p.datos?.[0]) {
    // Sin peluquería la cuenta no sirve: se saca para que pueda probar de nuevo con el mismo mail.
    await base(`/auth/v1/admin/users/${u.datos.id}`, "DELETE");
    throw new Error(`alta de peluquería: ${p.estado} ${p.datos?.code ?? ""}`);
  }
  return p.datos[0] as { id: string; slug: string };
}

async function alta(req: Request, b: any) {
  if (b.web) throw new Aviso("No se pudo crear. Probá de nuevo.", "robot"); // casilla que solo completa un robot
  const d = datosDe(b);
  if (d.telefono.replace(/\D/g, "").length < 8) throw new Aviso("Ese WhatsApp no está completo.", "telefono");
  if (!d.dias.length) throw new Aviso("Elegí al menos un día.", "dias");
  // La conexión se guarda mezclada con la clave del servidor: no se puede saber de quién es.
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "sin-dato";
  const mezcla = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + SERVICIO)));
  const origen = Array.from(mezcla.slice(0, 16), (x) => x.toString(16).padStart(2, "0")).join("");
  const ayer = encodeURIComponent(new Date(Date.now() - 864e5).toISOString());
  const [suyas, todas] = await Promise.all([base(`/rest/v1/signups?select=id&limit=1&created_at=gt.${ayer}&origin=eq.${origen}`), base(`/rest/v1/signups?select=id&limit=1&created_at=gt.${ayer}`)]);
  if (suyas.total >= POR_CONEXION || todas.total >= POR_DIA) throw new Aviso("Se crearon muchas páginas seguidas. Probá mañana o escribinos.", "muchas", 429);
  const nueva = await crear(d);
  await base("/rest/v1/signups", "POST", { origin: origen });
  return nueva;
}

async function clave(b: any) {
  if (typeof b.clave !== "string" || b.clave.length < 8 || b.clave.length > 72) throw new Aviso("La contraseña tiene que tener entre 8 y 72 letras o números.", "clave");
  if (!/^[0-9a-f-]{36}$/i.test(String(b.employee_id))) throw new Aviso("No encontramos ese peluquero.", "peluquero", 404);
  const { datos } = await base(`/rest/v1/staff_profiles?employee_id=eq.${b.employee_id}&role=eq.staff&select=user_id&order=created_at&limit=1`);
  if (!datos?.[0]) throw new Aviso("Ese peluquero todavía no tiene cuenta.", "peluquero", 404);
  const r = await base(`/auth/v1/admin/users/${datos[0].user_id}`, "PUT", { password: b.clave });
  if (!r.ok) throw r.datos?.error_code === "weak_password" ? new Aviso("Esa contraseña es muy fácil de adivinar. Probá con otra.", "clave") : new Error(`clave: ${r.estado}`);
  return { mail: r.datos?.email ?? null };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return responder({ error: "No se puede." }, 405);
  try {
    const b = await req.json().catch(() => null);
    if (b?.accion === "alta") return responder(await alta(req, b));
    if (b?.accion !== "crear" && b?.accion !== "clave") throw new Aviso("No se entendió el pedido.", "accion");
    await soloAdministracion(req);
    return responder(b.accion === "crear" ? await crear(datosDe({ dias: [2, 3, 4, 5, 6], ...b })) : await clave(b));
  } catch (e) {
    if (e instanceof Aviso) return responder({ error: e.message, codigo: e.codigo }, e.estado);
    console.error(e);
    return responder({ error: "No se pudo. Probá de nuevo en un rato.", codigo: "servidor" }, 500);
  }
});
