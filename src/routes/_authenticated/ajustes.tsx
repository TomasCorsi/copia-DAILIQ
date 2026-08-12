import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/useAuth";
import { Bell, Send } from "lucide-react";
import { toast } from "sonner";
import {
  unsubscribeFromPush,
  getCurrentSubscription,
} from "@/lib/push";
import {
  savePushSubscription,
  deletePushSubscription,
  sendTestPush,
  verifyPushSubscription,
} from "@/lib/push.functions";
import { runPushSubscriptionFlow } from "@/lib/push-flow";

export const Route = createFileRoute("/_authenticated/ajustes")({
  head: () => ({
    meta: [
      { title: "Ajustes — DAILYQ" },
      { name: "description", content: "Configurá notificaciones, perfil y preferencias de tu cuenta DAILYQ." },
      { property: "og:title", content: "Ajustes — DAILYQ" },
      { property: "og:description", content: "Configurá notificaciones, perfil y preferencias de tu cuenta DAILYQ." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://our-life-nest.lovable.app/ajustes" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Ajustes — DAILYQ" },
      { name: "twitter:description", content: "Configurá notificaciones, perfil y preferencias de tu cuenta DAILYQ." },
    ],
    links: [{ rel: "canonical", href: "https://our-life-nest.lovable.app/ajustes" }],
  }), component: SettingsPage });

function SettingsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("default");
  const [pushOn, setPushOn] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [currentEndpoint, setCurrentEndpoint] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [nameSaving, setNameSaving] = useState(false);
  const [nameLoaded, setNameLoaded] = useState(false);

  const saveSub = useServerFn(savePushSubscription);
  const verifySub = useServerFn(verifyPushSubscription);
  const delSub = useServerFn(deletePushSubscription);
  const testPush = useServerFn(sendTestPush);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("Notification" in window)) {
      setPerm("unsupported");
      return;
    }
    setPerm(Notification.permission);
    getCurrentSubscription().then((s) => {
      setCurrentEndpoint(s?.endpoint ?? null);
      setPushOn(!!s);
    });
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    supabase
      .from("profiles")
      .select("display_name")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        setDisplayName(data?.display_name ?? "");
        setNameLoaded(true);
      });
  }, [user?.id]);

  async function saveName() {
    if (!user?.id) return;
    const value = displayName.trim();
    if (value.length < 2) {
      toast.error("Ingresá tu nombre");
      return;
    }
    setNameSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: value })
      .eq("id", user.id);
    setNameSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Nombre actualizado");
    queryClient.invalidateQueries({ queryKey: ["couple"] });
    queryClient.invalidateQueries({ queryKey: ["profile"] });
  }

  const log = (
    stage: string,
    level: "info" | "warn" | "error",
    message?: string,
    endpoint?: string | null,
  ) => {
    const prefix = level === "error" ? "[push error]" : level === "warn" ? "[push warn]" : "[push]";
    // eslint-disable-next-line no-console
    console[level === "error" ? "error" : "log"](prefix, stage, message ?? "", endpoint ?? "");
  };

  async function handleToggle(next: boolean) {
    if (pushBusy || perm === "unsupported") return;
    setPushBusy(true);

    if (next) {
      const result = await runPushSubscriptionFlow({
        saveSub,
        verifySub,
        log,
        autoOnly: false,
      });

      const sub = await getCurrentSubscription();
      setPushOn(!!sub);
      setCurrentEndpoint(sub?.endpoint ?? null);

      if (result.ok) {
        toast.success("Notificaciones activadas");
      } else {
        if (typeof window !== "undefined" && "Notification" in window) {
          setPerm(Notification.permission);
        }
        if (result.stage === "permission" && Notification.permission === "denied") {
          toast.error("Activá las notificaciones desde los ajustes del dispositivo");
        } else {
          toast.error("No se pudieron activar las notificaciones");
        }
      }
    } else {
      const endpoint = await unsubscribeFromPush();
      if (endpoint) {
        await delSub({ data: { endpoint } }).catch(() => {});
      }
      setPushOn(false);
      setCurrentEndpoint(null);
      toast("Notificaciones desactivadas en este dispositivo");
    }

    setPushBusy(false);
  }

  async function handleTest() {
    try {
      const r = await testPush({});
      if (r.sent > 0) {
        toast.success(`Push enviado a ${r.sent} dispositivo(s)`);
      } else if (r.attempts === 0) {
        toast.error("No hay dispositivos suscritos");
      } else {
        const first = r.results?.[0];
        const detail = first
          ? `${first.host} respondió ${first.status}${first.statusText ? ` ${first.statusText}` : ""}`
          : "el proveedor rechazó el envío";
        toast.error(`Push no entregado: ${detail}`);
      }
    } catch (e: any) {
      toast.error(e?.message ?? "Falló el envío de prueba");
    }
  }

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    const { clearPersistedQueryCache } = await import("@/lib/query-persist");
    await clearPersistedQueryCache();
    const { resetUIState } = await import("@/lib/ui-state");
    resetUIState();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="stagger-in space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Ajustes</h1>
      </header>

      <section className="rounded-2xl border border-border bg-card p-5">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">Cuenta</p>
        <p className="mt-2 text-sm">{user?.email}</p>
        <Button className="mt-4" variant="outline" onClick={handleSignOut}>
          Cerrar sesión
        </Button>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">Tu perfil</p>
        <p className="mt-2 text-xs text-muted-foreground">
          Así te ve tu pareja en hábitos y metas compartidas.
        </p>
        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder={nameLoaded ? "Tu nombre" : "Cargando…"}
            disabled={!nameLoaded}
            maxLength={60}
            className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <Button onClick={saveName} disabled={nameSaving || !nameLoaded}>
            Guardar
          </Button>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">Notificaciones</p>
        <div className="mt-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-medium">Notificaciones push</p>
            <p className="text-xs text-muted-foreground">
              {perm === "unsupported"
                ? "No disponible en este navegador"
                : pushOn
                  ? "Activadas en este dispositivo"
                  : "Desactivadas"}
            </p>
          </div>
          <Switch
            checked={pushOn}
            onCheckedChange={handleToggle}
            disabled={pushBusy || perm === "unsupported"}
            aria-label="Activar notificaciones push"
          />
        </div>

        {perm === "denied" && !pushOn && (
          <p className="mt-3 text-xs text-muted-foreground">
            Las notificaciones están bloqueadas. Activálas desde los ajustes del dispositivo.
          </p>
        )}

        {pushOn && (
          <Button onClick={handleTest} variant="outline" className="mt-4" disabled={pushBusy}>
            <Send className="mr-2 h-4 w-4" />
            Enviar notificación de prueba
          </Button>
        )}
      </section>
    </div>
  );
}
