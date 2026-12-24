// Cloudflare Pages Function: /turno.ics?f=2026-12-26&h=10:15&m=45&con=Nacho&en=San+Martín+450
// Arma el archivo para que el iPhone ofrezca agregar el turno al calendario. No lleva datos del cliente.
const limpio = (s, n) => String(s || "").replace(/[\r\n]+/g, " ").slice(0, n).replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1");
const dos = (n) => String(n).padStart(2, "0");
/** El formato pide renglones cortos: los largos siguen abajo, con un espacio adelante. */
const doblar = (s) => s.match(/.{1,24}/gu).join("\r\n ");

export function onRequest({ request }) {
  const q = new URL(request.url).searchParams;
  const f = (q.get("f") || "").match(/^(\d{4})-(\d{2})-(\d{2})$/), h = (q.get("h") || "").match(/^(\d{2}):(\d{2})$/);
  const m = Math.min(Math.max(Number(q.get("m")) || 30, 5), 600);
  if (!f || !h) return new Response("Faltan datos del turno", { status: 400 });
  // Argentina está siempre a 3 horas de la hora universal.
  const inicio = new Date(Date.UTC(+f[1], +f[2] - 1, +f[3], +h[1] + 3, +h[2]));
  const utc = (d) => `${d.getUTCFullYear()}${dos(d.getUTCMonth() + 1)}${dos(d.getUTCDate())}T${dos(d.getUTCHours())}${dos(d.getUTCMinutes())}00Z`;
  const con = limpio(q.get("con"), 80), en = limpio(q.get("en"), 120);
  const lineas = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Zenka//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
    `UID:${utc(inicio)}-${encodeURIComponent(con).replace(/%/g, "").slice(0, 40)}@zenka`, `DTSTAMP:${utc(new Date())}`, `DTSTART:${utc(inicio)}`, `DTEND:${utc(new Date(+inicio + m * 60000))}`,
    `SUMMARY:Turno${con ? ` con ${con}` : ""}`, ...(en ? [`LOCATION:${en}`] : []),
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Turno", "TRIGGER:-PT2H", "END:VALARM", "END:VEVENT", "END:VCALENDAR", "",
  ];
  return new Response(lineas.map((l) => l && doblar(l)).join("\r\n"), { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": 'inline; filename="turno.ics"', "cache-control": "no-store" } });
}
