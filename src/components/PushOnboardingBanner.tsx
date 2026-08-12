import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Bell, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { getCurrentSubscription } from "@/lib/push";
import {
  savePushSubscription,
  verifyPushSubscription,
  sendTestPush,
} from "@/lib/push.functions";
import { runPushSubscriptionFlow } from "@/lib/push-flow";
import { pushRequiresInstall, isIOS } from "@/lib/pwa-install";

const DISMISS_KEY = "push:banner-dismissed";

type Mode = "hidden" | "activate" | "install" | "test";

export function PushOnboardingBanner() {
  const { user } = useAuth();
  const [mode, setMode] = useState<Mode>("hidden");
  const [busy, setBusy] = useState(false);

  const saveSub = useServerFn(savePushSubscription);
  const verifySub = useServerFn(verifyPushSubscription);
  const testPush = useServerFn(sendTestPush);

  useEffect(() => {
    if (!user?.id) return;
    if (typeof window === "undefined") return;
    if (!("Notification" in window)) return;
    try {
      if (localStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      /* ignore */
    }

    let cancelled = false;
    (async () => {
      // iOS sin instalar: invitar a instalar como PWA
      if (pushRequiresInstall()) {
        if (!cancelled) setMode("install");
        return;
      }
      // Si ya hay permiso y suscripción, no mostramos nada
      if (Notification.permission === "denied") return;
      const sub = await getCurrentSubscription();
      if (cancelled) return;
      if (sub && Notification.permission === "granted") return;
      setMode("activate");
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
    setMode("hidden");
  }

  async function handleActivate() {
    if (busy) return;
    setBusy(true);
    const result = await runPushSubscriptionFlow({
      saveSub,
      verifySub,
      log: () => {},
      autoOnly: false,
    });
    setBusy(false);
    if (result.ok) {
      toast.success("Notificaciones activadas");
      setMode("test");
      return;
    }
    if (
      result.stage === "permission" &&
      typeof Notification !== "undefined" &&
      Notification.permission === "denied"
    ) {
      toast.error("Activálas desde los ajustes del dispositivo");
      dismiss();
    } else {
      toast.error("No se pudieron activar las notificaciones");
    }
  }

  async function handleTest() {
    if (busy) return;
    setBusy(true);
    try {
      const r = await testPush({});
      if (r.sent > 0) toast.success("Te enviamos una notificación de prueba");
      else toast.error("No se pudo enviar la prueba");
    } catch (e: any) {
      toast.error(e?.message ?? "Falló el envío de prueba");
    }
    setBusy(false);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
    setTimeout(() => setMode("hidden"), 600);
  }

  if (mode === "hidden") return null;

  const isInstall = mode === "install";
  const isTest = mode === "test";

  return (
    <div className="relative mb-4 flex items-start gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--blob-pink)] text-[var(--ink)]">
        <Bell className="h-4 w-4" strokeWidth={2} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">
          {isInstall
            ? "Instalá la app para recibir avisos"
            : isTest
              ? "¡Listo! Notificaciones activadas"
              : "Activá las notificaciones"}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {isInstall
            ? "Tocá Compartir y luego “Añadir a pantalla de inicio” para activar las notificaciones."
            : isTest
              ? "Probá ahora mismo enviándote una notificación de ejemplo."
              : "Recibí recordatorios de hábitos, eventos y mensajes de tu pareja."}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {isInstall ? (
            <>
              <Button size="sm" variant="outline" onClick={dismiss}>
                Entendido
              </Button>
              {isIOS() && (
                <span className="text-[11px] text-muted-foreground">
                  Solo disponible en Safari
                </span>
              )}
            </>
          ) : isTest ? (
            <>
              <Button size="sm" onClick={handleTest} disabled={busy}>
                <Send className="mr-1.5 h-3.5 w-3.5" />
                Enviar prueba
              </Button>
              <Button size="sm" variant="ghost" onClick={dismiss} disabled={busy}>
                Después
              </Button>
            </>
          ) : (
            <>
              <Button size="sm" onClick={handleActivate} disabled={busy}>
                {busy ? "Activando…" : "Activar"}
              </Button>
              <Button size="sm" variant="ghost" onClick={dismiss} disabled={busy}>
                Ahora no
              </Button>
            </>
          )}
        </div>
      </div>
      <button
        type="button"
        aria-label="Cerrar"
        onClick={dismiss}
        className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full text-muted-foreground hover:bg-muted"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}