// La suscripción mensual de Zenka con Mercado Pago. Necesita supabase_suscripcion.sql.
//
// La plata va directo a la cuenta de Mercado Pago que conecta quien administra Zenka: por acá no pasa.
// Cada peluquero tiene su propio link de pago (un "plan" en Mercado Pago) con los días gratis que le quedan. Así no hace falta
// pedirle el mail de su cuenta, y se sabe de quién es cada suscripción. Lo que se guarda sale siempre de preguntarle a
// Mercado Pago, nunca de lo que diga el navegador.
//
//   el peluquero:      empezar (le da el link), revisar, baja
//   quien administra:  estado, conectar, desconectar, todos, administrar
//   todos los días:    diaria (la llama la base, ver supabase_suscripcion_tarea.sql)
//
// Se publica sin verificación de JWT, como "cuentas": los permisos se controlan acá.
const BASE = Deno.env.get("SUPABASE_URL")!;
const SERVICIO = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SITIO = Deno.env.get("SITIO") ?? "https://zenka.pages.dev";
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, x-client-info, apikey, content-type", "access-control-allow-methods": "POST, OPTIONS" };

/** Un error que se le muestra tal cual a la persona. */
class Aviso extends Error {
  codigo: string; estado: number; detalle: string;
  constructor(mensaje: string, codigo: string, estado = 400, detalle = "") { super(mensaje); this.codigo = codigo; this.estado = estado; this.detalle = detalle; }
}
const responder = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, "content-type": "application/json" } });

async function base(ruta: string, method = "GET", cuerpo?: unknown, token = SERVICIO, prefer = "return=representation") {
  const r = await fetch(BASE + ruta, { method, headers: { apikey: SERVICIO, authorization: `Bearer ${token}`, "content-type": "application/json", prefer }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
  const texto = await r.text();
  let datos: any = null;
  try { datos = texto ? JSON.parse(texto) : null; } catch { /* no era JSON */ }
  return { ok: r.ok, estado: r.status, datos };
}
/** Lo mismo, cuando no tiene sentido seguir si la base dijo que no. */
async function seguro(ruta: string, method = "GET", cuerpo?: unknown, prefer?: string) {
  const r = await base(ruta, method, cuerpo, SERVICIO, prefer);
  if (!r.ok) throw new Error(`base ${method} ${ruta.split("?")[0]}: ${r.estado} ${r.datos?.code ?? ""}`);
  return r.datos;
}

/** Le pide algo a Mercado Pago. En el registro queda qué falló, nunca la clave ni los datos de quien paga. */
async function mp(clave: string, ruta: string, method = "GET", cuerpo?: unknown): Promise<any> {
  let r: Response;
  try {
    r = await fetch("https://api.mercadopago.com" + ruta, { method, headers: { authorization: `Bearer ${clave}`, "content-type": "application/json" }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo), signal: AbortSignal.timeout(12_000) });
  } catch { throw new Aviso("Mercado Pago no contestó. Probá de nuevo en un rato.", "mp_caido", 502); }
  const datos = await r.json().catch(() => null);
  if (r.ok) return datos;
  const que = String(datos?.code ?? datos?.error ?? "").slice(0, 80);
  console.error(`mercado pago ${method} ${ruta.split("?")[0].replace(/\/[\w-]{20,}/, "/…")}: ${r.status} ${que} ${String(datos?.message ?? "").slice(0, 160)}`);
  if (r.status === 401 || r.status === 403) throw new Aviso("Por ahora no se puede pagar con Mercado Pago. Probá más tarde o escribinos.", "mp_clave", 502, que);
  if (r.status === 404) throw new Aviso("Mercado Pago no encontró esa suscripción.", "mp_no_esta", 502, que);
  throw new Aviso("Mercado Pago no pudo hacerlo. Probá de nuevo en un rato.", r.status >= 500 || r.status === 429 ? "mp_caido" : "mp_no", 502, que);
}

type Secretos = { mp_token?: string; mp_user?: string; mp_cuenta?: string; mp_desde?: string; mp_error?: string; mp_muestra?: string; tarea_clave?: string };
const secretos = async (): Promise<Secretos> => Object.fromEntries(((await seguro("/rest/v1/app_secrets?select=key,value")) as { key: string; value: string }[]).map((f) => [f.key, f.value]));
const guardarSecretos = (d: Record<string, string>) => seguro("/rest/v1/app_secrets", "POST", Object.entries(d).map(([key, value]) => ({ key, value, updated_at: new Date().toISOString() })), "resolution=merge-duplicates");

/** La cuenta que cobra: su clave y su número. */
type Cuenta = { clave: string; id: string };
async function cuentaDe(): Promise<Cuenta> {
  const { mp_token, mp_user } = await secretos();
  if (!mp_token || !mp_user) throw new Aviso("Todavía no se puede pagar por acá.", "sin_mp", 409);
  return { clave: mp_token, id: mp_user };
}

// Argentina está tres horas atrás de la hora universal, todo el año.
const dia = (iso?: string | null) => { const t = iso ? new Date(iso).getTime() : NaN; return Number.isNaN(t) ? null : new Date(t - 3 * 36e5).toISOString().slice(0, 10); };
const hoy = () => dia(new Date().toISOString())!;
const diasHasta = (f?: string | null) => (f ? Math.round((Date.parse(f.slice(0, 10)) - Date.parse(hoy())) / 864e5) : 0);

type Fila = { id: string; employee_id: string; account: string; status: string; plan_id: string | null; link: string | null; free_days: number; amount: number; preapproval_id: string | null; created_at: string; checked_at: string | null };
type Suscripcion = { id: string; status: string; preapproval_plan_id?: string; date_created?: string; next_payment_date?: string; init_point?: string; summarized?: { semaphore?: string; last_charged_date?: string; last_charged_amount?: number } };
type Cobro = { debit_date?: string; transaction_amount?: number | string; payment?: { status?: string } };
const filasDe = (peluquero: string): Promise<Fila[]> => seguro(`/rest/v1/subscriptions?employee_id=eq.${peluquero}&order=created_at.desc&limit=8`);
const deMercadoPago = (u: unknown) => (typeof u === "string" && /^https:\/\/([\w-]+\.)*mercadopago\.com(\.ar)?\//.test(u) ? u : null);

/** Cambia una suscripción en Mercado Pago. Si contesta que no se puede, se fija si ya estaba así (la pudo cancelar el peluquero desde su cuenta). */
async function pasarA(clave: string, s: Suscripcion, a: "authorized" | "paused" | "cancelled") {
  if (s.status === a) return;
  try { await mp(clave, `/preapproval/${s.id}`, "PUT", { status: a }); } catch (e) {
    const ahora = e instanceof Aviso && (e.codigo === "mp_no" || e.codigo === "mp_no_esta") ? await mp(clave, `/preapproval/${s.id}`).catch(() => null) : null;
    if (ahora?.status !== a && !(a === "paused" && ahora?.status === "cancelled")) throw e;
  }
  s.status = a;
}

/** El último mes que pagó de verdad. Viene resumido; si no, se busca cobro por cobro. Lo que se devuelve al comprobar la tarjeta no cuenta. */
async function ultimoPago(clave: string, s: Suscripcion, minimo: number) {
  const r = s.summarized;
  if (r?.last_charged_date && Number(r.last_charged_amount) >= minimo) return { fecha: dia(r.last_charged_date), monto: Number(r.last_charged_amount) };
  if (s.status === "authorized") return null; // mientras anda, no hace falta saberlo
  const { results } = await mp(clave, `/authorized_payments/search?preapproval_id=${s.id}&limit=15`);
  const pagos = ((results ?? []) as Cobro[]).filter((c) => c.payment?.status === "approved" && Number(c.transaction_amount) >= minimo).map((c) => ({ fecha: dia(c.debit_date), monto: Number(c.transaction_amount) }));
  return pagos.sort((a, b) => (b.fecha ?? "").localeCompare(a.fecha ?? ""))[0] ?? null;
}

/**
 * Le pregunta a Mercado Pago cómo está un peluquero y lo guarda. Devuelve las suscripciones que todavía le pueden cobrar.
 * Nadie paga doble: si quedó suscripto dos veces, sigue la primera y se cancela la otra. Y a quien no paga nunca se le cancelan todas.
 */
async function mirar({ clave, id: cuenta }: Cuenta, peluquero: string, recien?: string): Promise<Suscripcion[]> {
  const filas = (await filasDe(peluquero)).filter((f) => f.plan_id && f.account === cuenta);
  if (!filas.length) return [];
  const [{ free_forever: gratis }, nueva] = await Promise.all([planDe(peluquero), recien ? mp(clave, `/preapproval/${recien}`).catch(() => null) : null]);
  const vistas = await Promise.all(filas.map(async (f) => {
    const [lista, una] = await Promise.all([
      mp(clave, `/preapproval/search?preapproval_plan_id=${f.plan_id}&limit=50`),
      f.preapproval_id ? mp(clave, `/preapproval/${f.preapproval_id}`).catch((e) => { if (e.codigo === "mp_no_esta") return null; throw e; }) : null,
    ]);
    // La búsqueda puede venir atrasada: vale más la que se pidió por su número. Y se comprueba que sean de este link.
    const todas = new Map<string, Suscripcion>();
    for (const s of [...(lista?.results ?? []), una, nueva] as (Suscripcion | null)[]) if (s?.id && s.status !== "pending" && s.preapproval_plan_id === f.plan_id) todas.set(s.id, s);
    return [...todas.values()].map((s) => ({ f, s }));
  }));
  const todas = vistas.flat(), edad = (x: { s: Suscripcion }) => Date.parse(x.s.date_created ?? "") || 0;
  const andan = todas.filter((x) => x.s.status === "authorized").sort((a, b) => edad(a) - edad(b)), sigue = gratis ? undefined : andan[0];
  for (const x of gratis ? todas.filter((y) => y.s.status === "authorized" || y.s.status === "paused") : andan.slice(1)) await pasarA(clave, x.s, "cancelled");

  const p_filas = await Promise.all(filas.map(async (f) => {
    const suyas = todas.filter((x) => x.f === f).sort((a, b) => edad(b) - edad(a));
    const s = (sigue?.f === f ? sigue : suyas.find((x) => x.s.status === "paused") ?? suyas[0])?.s;
    const pago = s ? await ultimoPago(clave, s, Number(f.amount) / 2) : null, anda = s?.status === "authorized";
    return {
      id: f.id, status: s ? (anda || s.status === "paused" ? s.status : "cancelled") : f.status === "link" && sigue ? "old" : f.status,
      preapproval_id: s?.id ?? null, card_link: deMercadoPago(s?.init_point), next_charge: anda ? dia(s!.next_payment_date) : null,
      last_charge: pago?.fecha ?? null, last_amount: pago?.monto ?? null, failing: anda && ["yellow", "red"].includes(s!.summarized?.semaphore ?? ""),
    };
  }));
  await seguro("/rest/v1/rpc/anotar_cobros", "POST", { p_employee: peluquero, p_filas });
  return todas.filter((x) => x.s.status === "authorized" || x.s.status === "paused").map((x) => x.s);
}

const planDe = async (peluquero: string) => {
  const [plan] = await seguro(`/rest/v1/plans?employee_id=eq.${peluquero}&select=*`);
  if (!plan) throw new Aviso("No encontramos tu plan. Escribinos.", "plan", 404);
  return plan as { status: string; free_forever: boolean; trial_ends_at: string | null; paid_until: string | null; pause_reason: string | null };
};

async function precioDe(): Promise<number> {
  const [fijado] = await seguro("/rest/v1/app_config?key=eq.precio_mensual&select=value"), precio = Math.round(Number(fijado?.value));
  if (!(precio > 0)) throw new Aviso("Falta cargar el precio de la suscripción.", "sin_precio", 409);
  return precio;
}
/** Lo que ve quien paga: todos los meses, en pesos, y los días gratis que le queden. */
const pedidoDe = (nombre: string, precio: number, gratis: number) => ({
  reason: `Zenka: ${nombre}`.slice(0, 60).trim(), back_url: `${SITIO}/panel/ajustes/cuenta`,
  auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: precio, currency_id: "ARS", ...(gratis ? { free_trial: { frequency: gratis, frequency_type: "days" } } : {}) },
});

const ESPERA = () => new Aviso("Ya se está preparando. Probá de nuevo en unos segundos.", "espera", 409);
/** El link para suscribirse, con lo gratis que le quede: el primer cobro cae cuando se le termina. */
async function empezar(peluquero: string) {
  let plan = await planDe(peluquero);
  if (plan.free_forever) throw new Aviso("Tu página no paga nunca.", "gratis", 409);
  if (plan.status === "suspended" && plan.pause_reason !== "unpaid") throw new Aviso("Tu página está en pausa. Escribinos y la vemos.", "en_pausa", 409);
  const cuenta = await cuentaDe(), { clave } = cuenta;
  const [[yo], precio] = await Promise.all([seguro(`/rest/v1/employees?id=eq.${peluquero}&select=name`), precioDe()]);

  const tiene = await mirar(cuenta, peluquero);
  if (tiene.some((s) => s.status === "authorized")) return { ya: true };
  // La que Mercado Pago frenó por falta de pago se cierra: con la nueva empieza de cero y no se le cobra dos veces.
  for (const s of tiene) { await pasarA(clave, s, "cancelled"); await seguro(`/rest/v1/subscriptions?preapproval_id=eq.${s.id}`, "PATCH", { status: "cancelled" }); }

  plan = await planDe(peluquero); // recién ahora está anotado el último mes que pagó
  const gratis = Math.max(0, diasHasta(plan.trial_ends_at), diasHasta(plan.paid_until));
  const nombre = String(yo?.name ?? "").replace(/[^\p{L}\p{N} .,&'-]/gu, "").replace(/\s+/g, " ").trim();
  const pedido = pedidoDe(nombre || "tu página de turnos", precio, gratis);
  const abierta = (await filasDe(peluquero)).find((f) => f.status === "link");
  if (abierta && !abierta.plan_id && Date.now() - Date.parse(abierta.created_at) < 60_000) throw ESPERA();
  if (abierta?.plan_id && abierta.link && abierta.account === cuenta.id) {
    if (abierta.free_days === gratis && Number(abierta.amount) === precio) return { link: abierta.link };
    // A un link se le pueden cambiar los días gratis y el precio, pero no sacarle lo gratis del todo: ahí va uno nuevo.
    const cambiado = (gratis > 0) === (abierta.free_days > 0) && await mp(clave, `/preapproval_plan/${abierta.plan_id}`, "PUT", pedido).then(() => true, (e) => { if (e.codigo === "mp_no" || e.codigo === "mp_no_esta") return false; throw e; });
    if (cambiado) {
      await seguro(`/rest/v1/subscriptions?id=eq.${abierta.id}`, "PATCH", { free_days: gratis, amount: precio });
      return { link: abierta.link };
    }
  }
  if (abierta) await seguro(`/rest/v1/subscriptions?id=eq.${abierta.id}`, "PATCH", { status: "old" });

  const lugar = await base("/rest/v1/subscriptions", "POST", { employee_id: peluquero, account: cuenta.id, amount: precio, free_days: gratis });
  if (lugar.datos?.code === "23505") throw ESPERA();
  if (!lugar.ok) throw new Error(`lugar para el link: ${lugar.estado} ${lugar.datos?.code ?? ""}`);
  const { id } = lugar.datos[0];
  try {
    const nuevo = await mp(clave, "/preapproval_plan", "POST", pedido), link = deMercadoPago(nuevo?.init_point);
    if (!nuevo?.id || !link) throw new Error("Mercado Pago no devolvió el link");
    await seguro(`/rest/v1/subscriptions?id=eq.${id}`, "PATCH", { plan_id: nuevo.id, link });
    await base("/rest/v1/app_secrets?key=eq.mp_error", "DELETE");
    return { link };
  } catch (e) {
    await base(`/rest/v1/subscriptions?id=eq.${id}`, "DELETE");
    // Que se vea en la administración: si no, nadie se entera de que no se puede cobrar.
    if (e instanceof Aviso && e.codigo !== "mp_caido") await guardarSecretos({ mp_error: /regulations/.test(e.detalle) ? "identidad" : "rechazo" });
    throw e;
  }
}

/** No se le cobra más. La página sigue andando hasta que se termine lo que ya tenía. */
async function baja(peluquero: string) {
  const cuenta = await cuentaDe(), suyas = await mirar(cuenta, peluquero);
  for (const s of suyas) await pasarA(cuenta.clave, s, "cancelled");
  if (suyas.length) await mirar(cuenta, peluquero);
  return { ok: true };
}

/** Una suscripción de muestra, con lo que ve cualquier peluquero nuevo. Crearla comprueba que la cuenta de verdad pueda cobrar. */
async function muestraDe(clave: string, guardada?: string) {
  const pedido = pedidoDe("tu página de turnos", await precioDe(), 30);
  const vieja = guardada ? await mp(clave, `/preapproval_plan/${guardada}`, "PUT", pedido).catch((e) => { if (e.codigo === "mp_no" || e.codigo === "mp_no_esta") return null; throw e; }) : null;
  const plan = vieja ?? await mp(clave, "/preapproval_plan", "POST", pedido), link = deMercadoPago(plan?.init_point);
  if (!plan?.id || !link) throw new Error("Mercado Pago no devolvió el link");
  return { id: String(plan.id), link };
}
async function muestra() {
  const [{ clave }, { mp_muestra }] = await Promise.all([cuentaDe(), secretos()]), { id, link } = await muestraDe(clave, mp_muestra);
  if (id !== mp_muestra) await guardarSecretos({ mp_muestra: id });
  return { link };
}

async function conectar(b: any) {
  const clave = typeof b.clave === "string" ? b.clave.trim() : "";
  const deJuguete = () => new Aviso("Esa es la clave de prueba. En Credenciales elegí Producción y copiá esa.", "clave");
  if (/^TEST-/.test(clave)) throw deJuguete();
  if (/^APP_USR-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(clave)) throw new Aviso("Esa es la Public Key. Copiá la que dice Access Token.", "clave");
  if (!/^APP_USR-[\w-]{30,}$/.test(clave)) throw new Aviso("Ese no parece el Access Token: empieza con APP_USR y es bien largo.", "clave");
  const noVa = (que: string) => (e: Error) => { throw e instanceof Aviso && e.codigo === "mp_clave" ? new Aviso(que, "clave") : e; };
  const yo = await mp(clave, "/users/me").catch(noVa("Mercado Pago no reconoce esa clave. Copiala entera de nuevo."));
  if (yo?.tags?.includes?.("test_user") || /^TESTUSER/i.test(yo?.nickname ?? "")) throw deJuguete(); // las nuevas también empiezan con APP_USR
  if (yo?.site_id !== "MLA") throw new Aviso("Esa cuenta de Mercado Pago no es de Argentina.", "clave");
  await mp(clave, "/preapproval/search?limit=1").catch(noVa("Esa cuenta todavía no puede cobrar suscripciones. Fijate en Mercado Pago si falta validar tu identidad."));
  const antes = await secretos();
  if (antes.mp_user && antes.mp_user !== String(yo.id)) await sinNadiePagando(`Ya hay peluqueros pagando en la otra cuenta (${antes.mp_cuenta}).`);
  const { id: mp_muestra } = await muestraDe(clave, antes.mp_user === String(yo.id) ? antes.mp_muestra : undefined).catch((e) => {
    if (e instanceof Aviso && e.codigo.startsWith("mp_") && e.codigo !== "mp_caido") throw new Aviso(/regulations/.test(e.detalle) ? "A tu cuenta de Mercado Pago le falta validar la identidad. Hacelo desde la app de Mercado Pago y volvé a conectarla." : "Mercado Pago no deja cobrar suscripciones con esa cuenta. Fijate si te dejó algún aviso en la app.", "clave");
    throw e;
  });
  const cuenta = [yo.nickname, yo.email].filter(Boolean).join(", ").slice(0, 120) || `Cuenta ${yo.id}`;
  await guardarSecretos({ mp_token: clave, mp_user: String(yo.id), mp_cuenta: cuenta, mp_muestra, mp_desde: antes.mp_desde ?? hoy(), tarea_url: `${BASE}/functions/v1/suscripcion`, tarea_clave: antes.tarea_clave ?? (crypto.randomUUID() + crypto.randomUUID()).replaceAll("-", "") });
  await seguro("/rest/v1/app_secrets?key=eq.mp_error", "DELETE");
  await seguro("/rest/v1/app_config", "POST", [{ key: "mercado_pago", value: "si" }], "resolution=merge-duplicates");
  return { cuenta, anda: true, error: null };
}
async function sinNadiePagando(texto: string) {
  const vivas = await seguro("/rest/v1/subscriptions?status=in.(authorized,paused)&select=id&limit=1");
  if (vivas.length) throw new Aviso(`${texto} Primero hay que cancelar esas suscripciones.`, "pagando", 409);
}
async function desconectar() {
  await sinNadiePagando("Hay peluqueros pagando en esta cuenta.");
  await seguro("/rest/v1/app_config", "POST", [{ key: "mercado_pago", value: "" }], "resolution=merge-duplicates");
  await seguro("/rest/v1/app_secrets?key=in.(mp_token,mp_user,mp_cuenta,mp_desde,mp_error,mp_muestra,tarea_url,tarea_clave)", "DELETE");
  return { cuenta: null, anda: false, error: null };
}
async function estado() {
  const s = await secretos();
  if (!s.mp_token) return { cuenta: null, anda: false, error: null };
  // Si Mercado Pago no contesta no quiere decir que la clave esté mal.
  const anda = await mp(s.mp_token, "/users/me").then(() => true, (e) => e.codigo !== "mp_clave");
  return { cuenta: s.mp_cuenta, anda, error: s.mp_error ?? null };
}

/** Revisa a todos, de a cinco, y pone en pausa a quien no siguió pagando. Si de alguno no se pudo saber, a ese no se lo toca. */
async function todos() {
  const { mp_token, mp_user, mp_error } = await secretos();
  if (!mp_token || !mp_user) return { revisados: 0, sin_respuesta: 0, pausados: 0 };
  const cuenta = { clave: mp_token, id: mp_user }, hace = dia(new Date(Date.now() - 120 * 864e5).toISOString());
  const filas = await seguro(`/rest/v1/subscriptions?select=employee_id&plan_id=not.is.null&or=(status.in.(authorized,paused),created_at.gt.${hace})`);
  const quienes = [...new Set((filas as { employee_id: string }[]).map((f) => f.employee_id))], sinRespuesta: string[] = [];
  for (let i = 0; i < quienes.length; i += 5) await Promise.all(quienes.slice(i, i + 5).map((q) => mirar(cuenta, q).catch((e) => { sinRespuesta.push(q); if (!(e instanceof Aviso)) console.error(e); })));
  // Si ahora nadie se puede suscribir (la clave no anda, o Mercado Pago rechaza a la cuenta), no es culpa de los peluqueros: no se pausa a nadie.
  const sano = !mp_error && await mp(mp_token, "/users/me").then(() => true, () => false);
  const pausados = sano ? await seguro("/rest/v1/rpc/pausar_impagos", "POST", { p_menos: sinRespuesta }) : 0;
  return { revisados: quienes.length - sinRespuesta.length, sin_respuesta: sinRespuesta.length, pausados };
}

const QUE = ["gratis", "cobrar", "pausar", "activar", "pago", "dias"];
/** Lo que hace a mano quien administra. Primero Mercado Pago y después la base: si lo primero falla, no queda nadie en pausa pagando. */
async function administrar(peluquero: string, que: string) {
  if (!QUE.includes(que)) throw new Aviso("No se entendió el pedido.", "accion");
  const { mp_token, mp_user } = await secretos(), cuenta = { clave: mp_token ?? "", id: mp_user ?? "" };
  const suyas = mp_token && ["gratis", "pausar", "activar"].includes(que) ? await mirar(cuenta, peluquero) : [];
  for (const s of suyas) await pasarA(cuenta.clave, s, que === "gratis" ? "cancelled" : que === "pausar" ? "paused" : "authorized");
  await seguro("/rest/v1/rpc/administrar_plan", "POST", { p_employee: peluquero, p_que: que });
  if (suyas.length) await mirar(cuenta, peluquero);
  return { ok: true };
}

async function quien(req: Request): Promise<{ role: string; employee_id: string | null }> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const yo = token ? await base("/auth/v1/user", "GET", undefined, token) : null;
  const perfil = yo?.ok && yo.datos?.id ? await seguro(`/rest/v1/staff_profiles?user_id=eq.${yo.datos.id}&select=role,employee_id`) : null;
  if (!perfil?.[0]) throw new Aviso("Entrá de nuevo a tu cuenta.", "permiso", 401);
  return perfil[0];
}

async function atender(req: Request, b: any) {
  if (b?.accion === "diaria") {
    const { tarea_clave } = await secretos();
    if (!tarea_clave || req.headers.get("x-zenka-tarea") !== tarea_clave) throw new Aviso("Esto lo hace solo el servidor.", "permiso", 403);
    return todos();
  }
  const yo = await quien(req), manda = yo.role === "owner";
  switch (b?.accion) {
    case "empezar": case "revisar": case "baja": {
      const peluquero = manda ? String(b.employee_id ?? "") : yo.employee_id;
      if (!peluquero || !/^[0-9a-f-]{36}$/i.test(peluquero)) throw new Aviso("No encontramos ese peluquero.", "peluquero", 404);
      if (b.accion === "baja") return baja(peluquero);
      if (b.accion === "revisar") { await mirar(await cuentaDe(), peluquero, /^[\w-]{16,64}$/.test(b.recien) ? b.recien : undefined); return { ok: true }; }
      if (manda) throw new Aviso("La suscripción la hace cada peluquero desde su panel.", "permiso", 403);
      return empezar(peluquero);
    }
    case "estado": case "conectar": case "desconectar": case "muestra": case "todos": case "administrar":
      if (!manda) throw new Aviso("Esto lo hace solo quien administra Zenka.", "permiso", 403);
      if (b.accion === "administrar") {
        if (!/^[0-9a-f-]{36}$/i.test(String(b.employee_id))) throw new Aviso("No encontramos ese peluquero.", "peluquero", 404);
        return administrar(b.employee_id, String(b.que));
      }
      return b.accion === "estado" ? estado() : b.accion === "conectar" ? conectar(b) : b.accion === "desconectar" ? desconectar() : b.accion === "muestra" ? muestra() : todos();
    default: throw new Aviso("No se entendió el pedido.", "accion");
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return responder({ error: "No se puede." }, 405);
  try {
    return responder(await atender(req, await req.json().catch(() => null)));
  } catch (e) {
    if (e instanceof Aviso) return responder({ error: e.message, codigo: e.codigo }, e.estado);
    console.error(e);
    return responder({ error: "No se pudo. Probá de nuevo en un rato.", codigo: "servidor" }, 500);
  }
});
