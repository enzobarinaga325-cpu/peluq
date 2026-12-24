/** ¿Este aparato puede mandar archivos con el menú de compartir? En la compu es mejor bajarlos. */
export const comparteArchivos = (a: File) => matchMedia("(pointer: coarse)").matches && !!navigator.canShare?.({ files: [a] });

/** En el celular abre el menú de compartir; en la compu, lo baja. */
export async function mandarArchivo(a: File) {
  if (comparteArchivos(a)) {
    try { return await navigator.share({ files: [a] }); } catch (e) { if ((e as Error).name === "AbortError") return; }
  }
  const url = URL.createObjectURL(a);
  Object.assign(document.createElement("a"), { href: url, download: a.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Copia un texto. Devuelve false si el navegador no deja. */
export async function copiar(texto: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(texto); return true; } catch { return false; }
}

/** Manda un link con el menú del teléfono; si no hay, lo copia. */
export async function mandarLink(url: string, titulo: string): Promise<"compartido" | "copiado" | "nada"> {
  if (matchMedia("(pointer: coarse)").matches && typeof navigator.share === "function") {
    try { await navigator.share({ title: titulo, url }); return "compartido"; } catch (e) { if ((e as Error).name === "AbortError") return "nada"; }
  }
  return (await copiar(url)) ? "copiado" : "nada";
}
