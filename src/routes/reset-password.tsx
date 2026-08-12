import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Restablecer contraseña — DAILYQ" },
      { name: "description", content: "Creá una nueva contraseña para volver a entrar a tu cuenta de DAILYQ." },
      { property: "og:title", content: "Restablecer contraseña — DAILYQ" },
      { property: "og:description", content: "Creá una nueva contraseña para volver a entrar a tu cuenta de DAILYQ." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://our-life-nest.lovable.app/reset-password" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Restablecer contraseña — DAILYQ" },
      { name: "twitter:description", content: "Creá una nueva contraseña para volver a entrar a tu cuenta de DAILYQ." },
    ],
    links: [{ rel: "canonical", href: "https://our-life-nest.lovable.app/reset-password" }],
  }),
  ssr: false,
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setReady(Boolean(data.session)));
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") setReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      toast.error("Las contraseñas no coinciden");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success("Contraseña actualizada");
      navigate({ to: "/dashboard", replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-background p-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-xl bg-accent text-accent-foreground text-xl font-bold">
            N
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Nueva contraseña</h1>
          <p className="mt-1 text-sm text-muted-foreground">Define una contraseña para entrar con correo.</p>
        </div>

        <form onSubmit={submit} className="space-y-3 rounded-2xl border border-border bg-card p-6 shadow-sm">
          {!ready && (
            <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">
              Abre esta pantalla desde el enlace que llegó a tu correo.
            </p>
          )}
          <div>
            <Label htmlFor="password">Contraseña</Label>
            <Input id="password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="confirm">Repetir contraseña</Label>
            <Input id="confirm" type="password" required minLength={6} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>
          <Button type="submit" className="w-full" disabled={!ready || loading}>
            Guardar contraseña
          </Button>
          <Button type="button" variant="outline" className="w-full" onClick={() => navigate({ to: "/auth", replace: true })}>
            Volver a entrar
          </Button>
        </form>
      </div>
    </div>
  );
}