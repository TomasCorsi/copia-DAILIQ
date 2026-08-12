import type { QueryClient } from "@tanstack/react-query";
import { persistQueryClient } from "@tanstack/react-query-persist-client";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";

// Sube esta versión cuando cambie el shape de cualquier query cacheada,
// para invalidar caches viejos en dispositivos ya instalados.
const BUSTER = "dailyq-v1";
const KEY = "dailyq-rq-cache";

let started = false;
let unsubscribe: (() => void) | null = null;
let currentPersister: ReturnType<typeof createSyncStoragePersister> | null = null;

export function startQueryPersistence(queryClient: QueryClient) {
  if (started || typeof window === "undefined") return;
  started = true;
  try {
    const persister = createSyncStoragePersister({
      storage: window.localStorage,
      key: KEY,
      throttleTime: 1000,
    });
    currentPersister = persister;
    const [unsub] = persistQueryClient({
      queryClient,
      persister,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 días
      buster: BUSTER,
      dehydrateOptions: {
        shouldDehydrateQuery: (q) => q.state.status === "success",
        shouldDehydrateMutation: (m) => m.state.status !== "success",
      },
    });
    unsubscribe = unsub;
  } catch (err) {
    console.warn("Query persistence failed to start", err);
  }
}

export async function clearPersistedQueryCache() {
  try {
    unsubscribe?.();
    if (currentPersister) {
      await currentPersister.removeClient();
    } else if (typeof window !== "undefined") {
      window.localStorage.removeItem(KEY);
    }
  } catch (err) {
    console.warn("Failed to clear persisted cache", err);
  }
}