import { dato, NoSePudo } from "./datos";
import { supabase } from "./supabase";

/** Con cuánto hay que oscurecer una foto para que se lea lo que va escrito encima: las claras más, las de noche nada. */
function luzPara(lienzo: HTMLCanvasElement): number {
  const chico = Object.assign(document.createElement("canvas"), { width: 32, height: 32 }), g = chico.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(lienzo, 0, 0, 32, 32);
  const { data } = g.getImageData(0, 0, 32, 32);
  let suma = 0;
  for (let i = 0; i < data.length; i += 4) suma += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
  return Math.round(Math.min(1.05, Math.max(0.45, 0.34 / Math.max(suma / 1024, 0.01))) * 100) / 100;
}

/** Achica la foto antes de subirla: las de un celular pesan varios megas y harían lenta la página. */
async function achicar(archivo: File, lado: number): Promise<{ foto: Blob; luz: number }> {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const escala = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
    const c = Object.assign(document.createElement("canvas"), { width: Math.round(img.naturalWidth * escala), height: Math.round(img.naturalHeight * escala) });
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff"; // un logo con fondo transparente quedaría negro
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise<Blob | null>((listo) => c.toBlob(listo, "image/jpeg", 0.86));
    if (b) return { foto: b, luz: luzPara(c) };
  } catch { /* se avisa abajo */ } finally { URL.revokeObjectURL(url); }
  throw new NoSePudo("Esa foto no se pudo abrir. Probá con otra.");
}

const CARPETA = "logos";
/** Sube una foto a la carpeta del peluquero y devuelve su dirección, con la luz que necesita si es la portada. */
export async function subirFoto(id: string, archivo: File, tipo: "logo" | "portada"): Promise<string> {
  const { foto, luz } = await achicar(archivo, tipo === "logo" ? 640 : 1500);
  const ruta = `${id}/${tipo}-${Date.now()}.jpg`;
  const { error } = await supabase.storage.from(CARPETA).upload(ruta, foto, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw new NoSePudo("La foto no se pudo subir. Fijate si tenés señal y probá de nuevo.");
  return supabase.storage.from(CARPETA).getPublicUrl(ruta).data.publicUrl + (tipo === "portada" ? `#luz=${luz}` : "");
}
/** Borra la foto anterior, solo si es de la carpeta propia. Si no se puede, no pasa nada. */
export function borrarFoto(id: string, url: string | null) {
  const ruta = url?.split("#")[0].split(`/${CARPETA}/`)[1];
  if (ruta?.startsWith(`${id}/`)) supabase.storage.from(CARPETA).remove([decodeURIComponent(ruta)]).catch(() => {});
}
export const guardarBarbero = (id: string, datos: Record<string, unknown>) => dato(supabase.from("employees").update(datos).eq("id", id).select("id"));
