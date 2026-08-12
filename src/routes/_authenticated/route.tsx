import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { getMyCouple } from "@/lib/couples.functions";
import { getMinistryProfile } from "@/lib/data.functions";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session?.user) {
      throw redirect({ to: "/auth" });
    }
    return { user: data.session.user };
  },
  loader: ({ context }) => {
    // Datos casi-estáticos compartidos por varias secciones:
    // se piden una sola vez y quedan en caché por mucho tiempo.
    const qc = context.queryClient;
    qc.prefetchQuery({
      queryKey: ["my-couple"],
      queryFn: () => getMyCouple(),
      staleTime: 5 * 60_000,
    });
    qc.prefetchQuery({
      queryKey: ["ministry_profile"],
      queryFn: () => getMinistryProfile(),
      staleTime: Infinity,
    });
  },
  component: AppShell,
  errorComponent: ({ error }) => (
    <div className="grid min-h-screen place-items-center p-6 text-center">
      <div>
        <h1 className="text-lg font-semibold">Algo salió mal</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error.message}</p>
      </div>
    </div>
  ),
  notFoundComponent: () => <div className="p-6">Página no encontrada</div>,
});