/**
 * Mini-store en memoria para preservar estado de UI entre navegaciones.
 * - Sobrevive al desmonte/remonte de cualquier ruta (vive a nivel module).
 * - No persiste a disco (al recargar parte limpio, intencional).
 * - Suscripción granular vía useSyncExternalStore: solo re-renderiza
 *   los componentes que leen la key específica.
 *
 * Uso:
 *   const [month, setMonth] = useUIState("economia.month", () => startOfMonth(new Date()));
 */
import { useCallback, useSyncExternalStore } from "react";

type Listener = () => void;
const store = new Map<string, unknown>();
const listeners = new Map<string, Set<Listener>>();

function emit(key: string) {
  const set = listeners.get(key);
  if (!set) return;
  for (const l of set) l();
}

function subscribe(key: string, l: Listener) {
  let set = listeners.get(key);
  if (!set) {
    set = new Set();
    listeners.set(key, set);
  }
  set.add(l);
  return () => {
    set!.delete(l);
    if (set!.size === 0) listeners.delete(key);
  };
}

export function useUIState<T>(key: string, initial: T | (() => T)) {
  const getSnapshot = useCallback(() => {
    if (!store.has(key)) {
      const v = typeof initial === "function" ? (initial as () => T)() : initial;
      store.set(key, v);
    }
    return store.get(key) as T;
  }, [key, initial]);

  const sub = useCallback((l: Listener) => subscribe(key, l), [key]);

  const value = useSyncExternalStore(sub, getSnapshot, getSnapshot);

  const setValue = useCallback(
    (next: T | ((prev: T) => T)) => {
      const prev = store.get(key) as T;
      const v =
        typeof next === "function" ? (next as (p: T) => T)(prev) : next;
      if (Object.is(prev, v)) return;
      store.set(key, v);
      emit(key);
    },
    [key],
  );

  return [value, setValue] as const;
}

/** Limpia todo el store de UI. Llamar al cerrar sesión. */
export function resetUIState() {
  store.clear();
  for (const set of listeners.values()) for (const l of set) l();
  listeners.clear();
}