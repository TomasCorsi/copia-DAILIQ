import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Blob } from "@/components/blob/Blob";
import { DailyQLogo } from "@/components/DailyQLogo";
import { motion } from "framer-motion";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Iniciar sesión — DAILYQ" },
      { name: "description", content: "Ingresá o creá tu cuenta en DAILYQ para organizar tus hábitos, metas y rutina diaria." },
      { property: "og:title", content: "Iniciar sesión — DAILYQ" },
      { property: "og:description", content: "Ingresá o creá tu cuenta en DAILYQ para organizar tus hábitos, metas y rutina diaria." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://our-life-nest.lovable.app/auth" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Iniciar sesión — DAILYQ" },
      { name: "twitter:description", content: "Ingresá o creá tu cuenta en DAILYQ para organizar tus hábitos, metas y rutina diaria." },
    ],
    links: [{ rel: "canonical", href: "https://our-life-nest.lovable.app/auth" }],
  }),
  ssr: false,
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted && data.session?.user) navigate({ to: "/dashboard", replace: true });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) navigate({ to: "/dashboard", replace: true });
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [navigate]);

  async function handleEmail(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        toast.success("Te envié un enlace para crear una contraseña.");
        setMode("signin");
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { name: name.trim(), full_name: name.trim() },
          },
        });
        if (error) throw error;
        if (data.session?.user) {
          navigate({ to: "/dashboard", replace: true });
        } else {
          toast.success("Si ya existe con Google, entra con Google o crea una contraseña desde Recuperar contraseña.");
          setMode("signin");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: "/dashboard", replace: true });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setLoading(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
      extraParams: { prompt: "select_account" },
    });
    if (result.error) {
      toast.error(result.error.message ?? "Error con Google");
      setLoading(false);
      return;
    }
    if (!result.redirected) navigate({ to: "/dashboard", replace: true });
  }

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-background p-6">
      {/* Floating ambient blobs */}
      <Blob className="absolute -top-24 -left-20 h-72 w-72 opacity-80" color="var(--blob-yellow)" seed={0} />
      <Blob className="absolute top-12 -right-24 h-80 w-80 opacity-80" color="var(--blob-pink)" seed={1} durationMs={10000} />
      <Blob className="absolute -bottom-28 left-1/3 h-72 w-72 opacity-70" color="var(--blob-sage)" seed={2} durationMs={12000} />
      <Blob className="absolute bottom-10 -right-10 h-44 w-44 opacity-70" color="var(--blob-lavender)" seed={1} durationMs={9000} />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 w-full max-w-sm"
      >
        <div className="mb-8 flex flex-col items-center text-center">
          <DailyQLogo variant="lockup" className="h-36 w-auto" />
          <h1 className="sr-only">Bienvenido a DAILYQ — iniciá sesión o creá tu cuenta</h1>
        </div>

        <form onSubmit={handleEmail} className="space-y-3 rounded-[var(--radius-blob)] bg-card/90 p-6 blob-shadow backdrop-blur">
          <div>
            <Label htmlFor="email">Correo</Label>
            <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {mode !== "forgot" && (
            <div>
              <Label htmlFor="password">Contraseña</Label>
              <Input id="password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
          )}
          {mode === "signup" && (
            <div>
              <Label htmlFor="name">Nombre</Label>
              <Input id="name" type="text" required minLength={2} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" />
            </div>
          )}
          <Button type="submit" className="w-full bg-foreground text-background hover:bg-foreground/90" disabled={loading}>
            {mode === "forgot" ? "Enviar enlace" : mode === "signup" ? "Crear cuenta" : "Entrar"}
          </Button>
          <div className="relative my-2">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-border" /></div>
            <div className="relative flex justify-center text-xs"><span className="bg-card px-2 text-muted-foreground">o</span></div>
          </div>
          <Button type="button" variant="outline" className="w-full" onClick={handleGoogle} disabled={loading}>
            Continuar con Google
          </Button>
          <button
            type="button"
            onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
            className="block w-full text-center text-xs text-muted-foreground hover:text-foreground"
          >
            {mode === "signin" ? "¿Primera vez? Crear cuenta" : "Ya tengo cuenta"}
          </button>
          {mode !== "forgot" && (
            <button
              type="button"
              onClick={() => setMode("forgot")}
              className="block w-full text-center text-xs text-muted-foreground hover:text-foreground"
            >
              Recuperar o crear contraseña
            </button>
          )}
        </form>
      </motion.div>
    </div>
  );
}