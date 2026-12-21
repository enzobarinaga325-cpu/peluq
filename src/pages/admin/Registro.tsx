import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/AuthContext";
import { slugify } from "@/lib/slug";
import { Button, Card, Input, Label } from "@/components/ui";

export function Registro() {
  const { session, profile, loading, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!loading && session && profile) return <Navigate to="/admin" replace />;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      let hasSession = !!session;
      if (!hasSession) {
        if (password.length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres");
        const { data, error: signErr } = await supabase.auth.signUp({ email: email.trim(), password });
        if (signErr) throw new Error(signErr.message.includes("registered") ? "Ese email ya tiene una cuenta" : signErr.message);
        hasSession = !!data.session;
        if (!hasSession) {
          setInfo("Te mandamos un mail para confirmar tu cuenta. Confirmalo, ingresá y completá el alta desde acá.");
          return;
        }
      }
      const { error: rpcErr } = await supabase.rpc("register_salon", { p_name: name.trim(), p_slug: slug });
      if (rpcErr) throw new Error(rpcErr.message);
      await refreshProfile();
      navigate("/admin", { replace: true });
    } catch (err: any) {
      setError(err.message ?? "No se pudo crear la peluquería");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-10">
      <Card className="w-full max-w-sm">
        <h1 className="text-lg font-semibold">Creá tu peluquería</h1>
        <p className="mb-4 mt-1 text-sm text-zinc-500">30 días de prueba. Tus clientes reservan online con tu propio link.</p>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div>
            <Label>Nombre de la peluquería</Label>
            <Input required value={name} onChange={(e) => { setName(e.target.value); if (!slugEdited) setSlug(slugify(e.target.value)); }} />
          </div>
          <div>
            <Label>Tu link</Label>
            <Input required value={slug} onChange={(e) => { setSlugEdited(true); setSlug(slugify(e.target.value)); }} />
            <p className="mt-1 text-xs text-zinc-400">Tus clientes entran por /p/{slug || "tu-link"}</p>
          </div>
          {!session && (
            <>
              <div>
                <Label>Email</Label>
                <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <Label>Contraseña</Label>
                <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
            </>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
          {info && <p className="text-sm text-green-700">{info}</p>}
          <Button type="submit" disabled={busy} className="mt-2">{busy ? "Creando..." : "Crear mi peluquería"}</Button>
        </form>
        <p className="mt-4 text-center text-sm text-zinc-500">¿Ya tenés cuenta? <Link to="/admin/login" className="underline">Ingresar</Link></p>
      </Card>
    </div>
  );
}
