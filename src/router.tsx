import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // Cache agresivo entre navegaciones + offline-first: si no hay red,
        // sirve del cache persistido y la query no se queda colgada.
        staleTime: 60_000,
        gcTime: 24 * 60 * 60_000,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
        retry: 2,
        networkMode: "offlineFirst",
      },
      mutations: {
        // Las mutaciones que ocurren sin red quedan en "paused" y se
        // reintentan al volver online (gracias a la persistencia).
        networkMode: "offlineFirst",
        retry: 3,
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 15000),
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Precargar al hover / tap: las queries de la próxima ruta arrancan
    // antes de que se complete el click.
    defaultPreload: "intent",
    defaultPreloadDelay: 30,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
