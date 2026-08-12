import { useEffect, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { savePushSubscription, verifyPushSubscription } from "@/lib/push.functions";
import {
  updateNotifPermission,
  logPushDiagnostic,
} from "@/lib/notifications.functions";
import { useAuth } from "@/hooks/useAuth";
import { runPushSubscriptionFlow } from "@/lib/push-flow";
import { pushRequiresInstall } from "@/lib/pwa-install";

const ASKED_KEY = "push:asked";

/**
 * Auto-subscribe the current device to Web Push as soon as the user is
 * authenticated. Every stage logs a diagnostic row so the "Notificaciones"
 * panel in /ajustes shows exactly where the flow stops on each device.
 */
export function useAutoPushSubscribe() {
  const { user } = useAuth();
  const ran = useRef(false);
  const saveSub = useServerFn(savePushSubscription);
  const verifySub = useServerFn(verifyPushSubscription);
  const savePerm = useServerFn(updateNotifPermission);
  const logDiag = useServerFn(logPushDiagnostic);

  useEffect(() => {
    if (!user?.id) return;
    if (ran.current) return;
    ran.current = true;

    const ua = typeof navigator !== "undefined" ? navigator.userAgent : null;
    const log = (
      stage: string,
      level: "info" | "warn" | "error",
      message?: string,
      endpoint?: string | null,
    ) => {
      const prefix = level === "error" ? "❌" : level === "warn" ? "⚠️" : "✅";
      // eslint-disable-next-line no-console
      console[level === "error" ? "error" : "log"](`[push] ${prefix} ${stage}`, message ?? "");
      void logDiag({
        data: { stage, level, message: message ?? null, user_agent: ua, endpoint: endpoint ?? null },
      }).catch(() => {});
    };

    // iOS sólo permite Web Push desde la PWA instalada en pantalla de inicio.
    // Si estamos en Safari iOS sin instalar, registramos el motivo y abortamos
    // sin tirar el prompt de permisos (que no existiría igual).
    if (pushRequiresInstall()) {
      log("install-required", "warn", "iOS sin instalar: el usuario debe añadir a pantalla de inicio");
      return;
    }

    void runPushSubscriptionFlow({
      saveSub,
      verifySub,
      savePerm,
      log,
      // auto: si el permiso está en "default" no abrimos el prompt del SO
      // sin que el usuario lo pida; sólo lo registramos y abortamos.
      autoOnly: !!localStorage.getItem(ASKED_KEY) ? true : true,
    });
    // Recordamos que ya intentamos al menos una vez por dispositivo.
    try { localStorage.setItem(ASKED_KEY, "1"); } catch { /* ignore */ }
  }, [user?.id, saveSub, verifySub, savePerm, logDiag]);
}