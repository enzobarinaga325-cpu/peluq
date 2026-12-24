// Cuando alguien pega el link de un peluquero en WhatsApp o Instagram, que aparezcan su nombre y su foto.
// Solo trabaja para los robots que arman esa vista previa: las personas reciben la página directo, sin esperar nada.
const ROBOTS = /WhatsApp|facebookexternalhit|Facebot|Twitterbot|TelegramBot|Slackbot|Discordbot|LinkedInBot|SkypeUriPreview|Pinterestbot|redditbot/i;
const seguro = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

async function datosDe(slug, env, origen) {
  if (slug === "peluqueros" || slug === "registro") return { titulo: "Zenka: turnos para peluquerías y barberías", texto: "Tus clientes eligen día y hora desde el celular. 30 días gratis.", foto: `${origen}/compartir.jpg` };
  if (!/^[a-z0-9-]{3,40}$/.test(slug) || !env.VITE_SUPABASE_URL) return null;
  const r = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/employees?slug=eq.${slug}&active=is.true&select=name,logo_url,background_url&limit=1`, { headers: { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY }, signal: AbortSignal.timeout(2500) });
  const [b] = r.ok ? await r.json() : [];
  return b ? { titulo: `Sacá turno con ${b.name}`, texto: "Elegí día y horario, dejá tu nombre y listo.", foto: (b.background_url || b.logo_url || `${origen}/sacar-turno.jpg`).split("#")[0] } : null;
}

export async function onRequestGet({ request, env, params, next }) {
  const pagina = await next();
  if (!ROBOTS.test(request.headers.get("user-agent") || "") || !(pagina.headers.get("content-type") || "").includes("text/html")) return pagina;
  const url = new URL(request.url), d = await datosDe(String(params.slug).toLowerCase(), env, url.origin).catch(() => null);
  if (!d) return pagina;
  let html = await pagina.text();
  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${seguro(d.titulo)}</title>`);
  for (const [k, v] of [["og:title", d.titulo], ["og:description", d.texto], ["og:image", d.foto], ["og:url", url.origin + url.pathname]]) html = html.replace(new RegExp(`(<meta property="${k}" content=")[^"]*`), (_, antes) => antes + seguro(v));
  const headers = new Headers(pagina.headers);
  headers.delete("content-length"); headers.delete("etag");
  return new Response(html, { status: pagina.status, headers });
}
