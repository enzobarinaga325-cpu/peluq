import { useCallback, useEffect, useRef, useState, type DependencyList } from "react";

/** Carga simple para la página del cliente: datos, error y volver a probar. Ignora respuestas que llegan tarde. */
export function useCarga<T>(pedir: () => Promise<T>, deps: DependencyList) {
  const [estado, setEstado] = useState<{ datos?: T; error?: Error; cargando: boolean }>({ cargando: true });
  const vuelta = useRef(0);
  const cargar = useCallback(() => {
    const n = ++vuelta.current;
    setEstado((e) => ({ ...e, error: undefined, cargando: true }));
    pedir().then(
      (datos) => { if (n === vuelta.current) setEstado({ datos, cargando: false }); },
      (error: Error) => { if (n === vuelta.current) setEstado({ error, cargando: false }); },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { setEstado({ cargando: true }); cargar(); return () => { vuelta.current++; }; }, [cargar]);
  return { ...estado, cargar, setDatos: (f: (d: T) => T) => setEstado((e) => (e.datos === undefined ? e : { ...e, datos: f(e.datos) })) };
}
