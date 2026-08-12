import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Heart, Check, X } from "lucide-react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Blob } from "@/components/blob/Blob";
import { acceptCoupleInvitation } from "@/lib/couples.functions";

export const Route = createFileRoute("/_authenticated/pareja/aceptar")({
  validateSearch: z.object({ token: z.string().optional() }),
  component: AcceptPage,
});

function AcceptPage() {
  const { token } = useSearch({ from: "/_authenticated/pareja/aceptar" });
  const navigate = useNavigate();
  const qc = useQueryClient();
  const accept = useServerFn(acceptCoupleInvitation);
  const [state, setState] = useState<"idle" | "loading" | "ok" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function go() {
    if (!token) return;
    setState("loading");
    try {
      await accept({ data: { token } });
      qc.invalidateQueries({ queryKey: ["my-couple"] });
      setState("ok");
      setTimeout(() => navigate({ to: "/pareja" }), 1500);
    } catch (e: any) {
      setError(e.message ?? "Error");
      setState("error");
    }
  }

  useEffect(() => { if (token && state === "idle") go(); /* eslint-disable-line */ }, [token]);

  return (
    <div className="relative grid min-h-[80vh] place-items-center px-4">
      <Blob className="pointer-events-none absolute -top-10 left-1/4 h-56 w-56 opacity-50" color="var(--blob-pink)" seed={1} />
      <Blob className="pointer-events-none absolute bottom-10 right-10 h-40 w-40 opacity-50" color="var(--blob-yellow)" seed={2} />
      <div className="relative z-10 max-w-md rounded-3xl border border-[var(--ink)]/10 bg-card p-8 text-center">
        {!token ? (
          <p className="text-sm text-muted-foreground">Faltó el código en el link.</p>
        ) : state === "loading" || state === "idle" ? (
          <>
            <div className="mx-auto grid h-14 w-14 animate-pulse place-items-center rounded-full bg-[var(--blob-pink)]/40">
              <Heart className="h-7 w-7" />
            </div>
            <p className="mt-4">Conectando…</p>
          </>
        ) : state === "ok" ? (
          <>
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[var(--blob-sage)]/60">
              <Check className="h-7 w-7" />
            </div>
            <h2 className="mt-4 font-display text-2xl">¡Conectados!</h2>
            <p className="mt-1 text-sm text-muted-foreground">Llevándote a la página de la pareja…</p>
          </>
        ) : (
          <>
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-destructive/15 text-destructive">
              <X className="h-7 w-7" />
            </div>
            <h2 className="mt-4 font-display text-2xl">No se pudo conectar</h2>
            <p className="mt-1 text-sm text-muted-foreground">{error}</p>
            <Button className="mt-5" onClick={() => navigate({ to: "/dashboard" })}>Volver</Button>
          </>
        )}
      </div>
    </div>
  );
}