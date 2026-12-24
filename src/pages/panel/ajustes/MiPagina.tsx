import { useRef, useState, type FormEvent } from "react";
import { Camera, RotateCw, Trash2 } from "lucide-react";
import { Avatar, Boton, Campo, MensajeError, Portada } from "@/components/ui";
import { Colores } from "@/components/Colores";
import { Nombre } from "@/components/Nombre";
import { Poste } from "@/components/Poste";
import { avisar } from "@/components/Avisos";
import { NoSePudo, refrescarBase } from "@/lib/datos";
import { FRANJAS, FRANJA_DE_SIEMPRE } from "@/lib/franja";
import { girada } from "@/lib/foto";
import { borrarFoto, guardarBarbero, subirFoto } from "@/lib/fotos";
import { enlaceDe } from "@/lib/formato";
import { celular, telefonoLindo } from "@/lib/telefono";
import { useTitulo } from "@/lib/useTitulo";
import { Cuerpo, Encabezado } from "../Encabezado";
import { useAccion, usePanel } from "../contexto";

const SUBTITULO = "titulo text-[2.1rem]";

export function MiPagina() {
  useTitulo("Mi página");
  const { base: { barbero } } = usePanel();
  return (
    <>
      <Encabezado titulo="Mi página" volver="/panel/ajustes" />
      <Cuerpo className="grid items-start gap-11 lg:grid-cols-2 lg:gap-x-16">
        <div className="grid min-w-0 gap-11">
          <section>
            <h2 className={SUBTITULO}>La portada</h2>
            <p className="mb-4 mt-1.5 text-suave">Una foto tuya, del local o de un corte. Se pone sola en blanco y negro.</p>
            <div className="relative flex h-68 items-end gap-4 overflow-hidden rounded-[18px] p-5">
              <Portada url={barbero.background_url} fundido="58%" />
              <Nombre como="p" texto={barbero.name} tope={64} alto={130} className="relative" />
              <Poste ancho={22} alto={84} gira className="relative" />
            </div>
            <Botones tipo="portada" campo="background_url" />
          </section>
          <section className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-5">
            <Avatar nombre={barbero.name} url={barbero.logo_url} className="size-24" />
            <div><h2 className={SUBTITULO}>Tu logo</h2><p className="mt-1.5 text-suave">Va en un círculo, arriba de todo.</p></div>
            <div className="col-span-2"><Botones tipo="logo" campo="logo_url" /></div>
          </section>
          <Color />
        </div>
        <Datos key={barbero.id} />
      </Cuerpo>
    </>
  );
}

const CHICO = "flex-auto gap-2 px-2.5 max-[350px]:[&>svg]:hidden";
function Botones({ tipo, campo }: { tipo: "logo" | "portada"; campo: "logo_url" | "background_url" }) {
  const { id, base: { barbero } } = usePanel();
  const { ocupado, hacer } = useAccion();
  const entrada = useRef<HTMLInputElement>(null);
  const url = barbero[campo];
  const guardar = (valor: string | null, texto: string) => async () => { await guardarBarbero(id, { [campo]: valor }); await refrescarBase(id); avisar(texto); };
  const elegir = (a: File | undefined) => a && hacer(async () => { const nueva = await subirFoto(id, a, tipo); await guardar(nueva, "Quedó la foto nueva.")(); borrarFoto(id, url); });
  return (
    <div className="mt-3 flex gap-2">
      <Boton v="gris" chico className={CHICO} ocupado={ocupado} onClick={() => entrada.current?.click()}><Camera className="size-5" aria-hidden="true" /> {ocupado ? "Guardando" : url ? "Cambiar" : "Elegir una foto"}</Boton>
      {url && <Boton v="gris" chico className={CHICO} disabled={ocupado} onClick={() => hacer(guardar(girada(url), "Giraste la foto."))}><RotateCw className="size-5" aria-hidden="true" /> Girar</Boton>}
      {url && <Boton v="gris" chico className={CHICO} disabled={ocupado} onClick={() => hacer(async () => { await guardar(null, "Sacaste la foto.")(); borrarFoto(id, url); })}><Trash2 className="size-5" aria-hidden="true" /> Sacar</Boton>}
      <input ref={entrada} type="file" accept="image/*" className="hidden" aria-label={tipo === "logo" ? "Elegir tu logo" : "Elegir la foto de portada"} onChange={(e) => { elegir(e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  );
}

/** Se elige y se ve al instante, porque el panel usa el mismo color que la página. */
function Color() {
  const { id, base: { barbero } } = usePanel();
  const { ocupado, hacer } = useAccion();
  const actual = barbero.color && FRANJAS[barbero.color] ? barbero.color : FRANJA_DE_SIEMPRE;
  return (
    <section>
      <h2 className={SUBTITULO}>Tu poste</h2>
      <p className="mb-4 mt-1.5 text-suave">Es el único color de tu página. Elegí el que va con tu local.</p>
      <Colores valor={actual} ocupado={ocupado} cambiar={(k) => k !== actual && hacer(async () => { await guardarBarbero(id, { color: k }); await refrescarBase(id); })} />
    </section>
  );
}

function Datos() {
  const { id, base: { barbero } } = usePanel();
  const { ocupado, hacer } = useAccion();
  const antes = { name: barbero.name, slug: barbero.slug, phone: barbero.phone ? telefonoLindo(barbero.phone) : "", address: barbero.address ?? "", instagram: barbero.instagram ?? "" };
  const [d, setD] = useState(antes);
  const [error, setError] = useState<string | null>(null);
  const poner = (k: keyof typeof d) => (e: { target: { value: string } }) => { setD({ ...d, [k]: k === "slug" ? e.target.value.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9ñáéíóúü-]/g, "") : e.target.value }); setError(null); };
  const cambio = (Object.keys(d) as (keyof typeof d)[]).some((k) => d[k] !== antes[k]);
  function guardar(e: FormEvent) {
    e.preventDefault();
    const slug = enlaceDe(d.slug), tel = d.phone.trim() ? celular(d.phone) : null, insta = d.instagram.trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "").replace(/^@/, "").split(/[/?]/)[0];
    const falta = d.name.trim().length < 2 ? "Falta el nombre." : slug.length < 3 ? "El link tiene que tener al menos 3 letras." : d.phone.trim() && !tel ? "Ese WhatsApp no está completo. Ponelo con característica, sin 0 ni 15." : insta && !/^[\w.]{1,30}$/.test(insta) ? "Ese Instagram no parece un usuario." : null;
    setError(falta);
    if (falta) return;
    hacer(async () => {
      try { await guardarBarbero(id, { name: d.name.trim().replace(/\s+/g, " "), slug, phone: tel, address: d.address.trim() || null, instagram: insta || null }); }
      catch (e) { throw e instanceof NoSePudo && e.codigo === "23505" ? new NoSePudo("Ese link ya lo usa otro peluquero. Probá con uno distinto.") : e; }
      await refrescarBase(id);
      setD({ name: d.name.trim().replace(/\s+/g, " "), slug, phone: tel ? telefonoLindo(tel) : "", address: d.address.trim(), instagram: insta });
      avisar("Guardado.");
    }, setError);
  }
  return (
    <form onSubmit={guardar} noValidate>
      <h2 className={SUBTITULO}>Tus datos</h2>
      <div className="mb-5 mt-4 space-y-2.5">
        <Campo etiqueta="Nombre" value={d.name} maxLength={60} autoComplete="organization" onChange={poner("name")} />
        <Campo etiqueta="WhatsApp" type="tel" inputMode="tel" autoComplete="tel" maxLength={25} value={d.phone} onChange={poner("phone")} />
        <Campo etiqueta="Dirección" value={d.address} maxLength={120} autoComplete="street-address" placeholder="San Martín 450, Rufino" onChange={poner("address")} />
        <Campo etiqueta="Instagram" value={d.instagram} maxLength={60} autoCapitalize="none" autoComplete="off" placeholder="tu.usuario" onChange={poner("instagram")} />
        <Campo etiqueta="Link" value={d.slug} maxLength={40} autoCapitalize="none" autoComplete="off" spellCheck={false} antes={<span className="text-suave">{location.host}/</span>} ayuda={d.slug !== antes.slug ? "El link anterior va a seguir llevando a tu página." : undefined} onChange={poner("slug")} />
      </div>
      <MensajeError>{error}</MensajeError>
      <Boton type="submit" className="mt-3 w-full" disabled={!cambio} ocupado={ocupado}>{ocupado ? "Guardando" : "Guardar"}</Boton>
    </form>
  );
}
