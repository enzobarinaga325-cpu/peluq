import { useSyncExternalStore } from "react";
import { cx } from "./ui";

type Aviso = { id: number; texto: string; mal?: boolean; accion?: { texto: string; hacer: () => void } };
let avisos: Aviso[] = [];
const oyentes = new Set<() => void>();
const poner = (a: Aviso[]) => { avisos = a; oyentes.forEach((f) => f()); };
const sacar = (id: number) => poner(avisos.filter((a) => a.id !== id));

/** Cartelito que confirma lo que se hizo, o avisa que falló. */
export function avisar(texto: string, o: Omit<Aviso, "id" | "texto"> = {}) {
  const id = Date.now() + Math.random();
  poner([...avisos.slice(-1), { id, texto, ...o }]);
  setTimeout(() => sacar(id), o.accion || o.mal ? 7000 : 3500);
}

export function Avisos() {
  const lista = useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f); }, () => avisos);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 px-4 lg:bottom-6">
      {lista.map((a) => (
        <div key={a.id} className={cx("pointer-events-auto flex w-full max-w-md animate-subir items-center gap-3 rounded-canto px-4.5 py-3.5 font-semibold shadow-xl shadow-black/60", a.mal ? "bg-mal text-fondo" : "bg-tinta text-fondo")}>
          <span className="flex-1">{a.texto}</span>
          {a.accion && <button type="button" onClick={() => { a.accion!.hacer(); sacar(a.id); }} className="min-h-9 shrink-0 font-bold underline underline-offset-4">{a.accion.texto}</button>}
        </div>
      ))}
    </div>
  );
}
