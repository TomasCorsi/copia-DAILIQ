/**
 * Flujo único de suscripción push con traza paso a paso.
 * Lo usan tanto el auto-registro (useAutoPushSubscribe) como el botón
 * manual de /ajustes, para que el panel "Registro de diagnóstico" muestre
 * exactamente en qué paso falla — sin catches silenciosos.
 */

export type DiagLevel = "info" | "warn" | "error";
export type DiagLogger = (
  stage: string,
  level: DiagLevel,
  message?: string,
  endpoint?: string | null,
) => void;

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function abToB64Url(buf: ArrayBuffer | null): string {
  if (!buf) return "";
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function fetchServerVapidKey(): Promise<string> {
  const res = await fetch("/api/public/vapid-public-key", { cache: "no-store" });
  if (!res.ok) throw new Error(`vapid endpoint HTTP ${res.status}`);
  const j = (await res.json()) as { ok: boolean; key?: string; error?: string };
  if (!j.ok || !j.key) throw new Error(`vapid endpoint: ${j.error ?? "no key"}`);
  return j.key;
}

function describeError(err: unknown): string {
  if (!err) return "unknown";
  if (err instanceof Error) {
    const name = err.name && err.name !== "Error" ? `${err.name}: ` : "";
    return `${name}${err.message}`;
  }
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

export type PushFlowDeps = {
  saveSub: (args: {
    data: {
      endpoint: string;
      p256dh: string;
      auth: string;
        expirationTime?: number | null;
      user_agent?: string;
      application_server_key?: string;
    };
  }) => Promise<{ ok: boolean; id: string; endpoint: string }>;
  verifySub: (args: { data: { endpoint: string } }) => Promise<{ found: boolean; row: any }>;
  savePerm?: (args: {
    data: { permission: NotificationPermission | "unsupported" };
  }) => Promise<unknown>;
  log: DiagLogger;
  /** Si es true, NO se pide permiso si está en "default" — sólo se reporta y aborta.
   *  El auto-registro pasa true; el botón manual pasa false. */
  autoOnly?: boolean;
};

export type PushFlowResult =
  | { ok: true; endpoint: string }
  | { ok: false; stage: string; message: string };

/**
 * Ejecuta el flujo completo:
 *  1. Soporte navegador
 *  2. Notification.permission
 *  3. (opcional) Notification.requestPermission
 *  4. navigator.serviceWorker.register('/sw.js')
 *  5. Esperar a SW activo
 *  6. pushManager.getSubscription() inicial
 *  7. pushManager.subscribe() si hace falta
 *  8. pushManager.getSubscription() final
 *  9. Construir endpoint/p256dh/auth
 * 10. savePushSubscription() (con respuesta visible)
 * 11. verifyPushSubscription() (confirma fila en DB)
 */
export async function runPushSubscriptionFlow(deps: PushFlowDeps): Promise<PushFlowResult> {
  const { log, saveSub, verifySub, savePerm, autoOnly } = deps;

  // 1) Soporte
  if (typeof window === "undefined") {
    log("env", "error", "window indefinido (SSR)");
    return { ok: false, stage: "env", message: "SSR" };
  }
  const supported =
    "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (!supported) {
    log("supported", "error", "Navegador sin Service Worker / PushManager / Notification API");
    if (savePerm) await savePerm({ data: { permission: "unsupported" } }).catch(() => {});
    return { ok: false, stage: "supported", message: "Navegador no soportado" };
  }
  log("supported", "info", "navegador soporta SW + Push + Notification");

  // 2/3) Permiso
  let perm: NotificationPermission = Notification.permission;
  log("permission", perm === "granted" ? "info" : "warn", `estado actual: ${perm}`);
  if (perm === "default" && !autoOnly) {
    try {
      perm = await Notification.requestPermission();
      log("permission", perm === "granted" ? "info" : "warn", `requestPermission → ${perm}`);
    } catch (err) {
      log("permission", "error", `requestPermission lanzó: ${describeError(err)}`);
      return { ok: false, stage: "permission", message: describeError(err) };
    }
  }
  if (savePerm) await savePerm({ data: { permission: perm } }).catch(() => {});
  if (perm !== "granted") {
    log("abort", "warn", `flujo abortado: permiso ${perm}`);
    return { ok: false, stage: "permission", message: `permiso ${perm}` };
  }

  // 4) Registrar SW
  let reg: ServiceWorkerRegistration;
  try {
    const existing = await navigator.serviceWorker.getRegistration("/");
    const existingUrl =
      existing?.active?.scriptURL ??
      existing?.installing?.scriptURL ??
      existing?.waiting?.scriptURL ??
      null;
    // Si la registration anterior está rota ("sin script") o apunta a otro
    // worker (p.ej. uno generado por el plugin PWA que ya no existe), la
    // desregistramos y registramos /sw.js limpio.
    if (existing && (!existingUrl || !existingUrl.endsWith("/sw.js"))) {
      log(
        "register-sw",
        "warn",
        `registration inválida (${existingUrl ?? "sin script"}), desregistrando…`,
      );
      await existing.unregister().catch(() => {});
    }
    const refreshed = await navigator.serviceWorker.getRegistration("/");
    if (refreshed) {
      log("register-sw", "info", `registration ok: ${refreshed.active?.scriptURL ?? refreshed.installing?.scriptURL ?? "(pendiente)"}`);
      reg = refreshed;
    } else {
      log("register-sw", "info", "registrando /sw.js …");
      reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      log("register-sw", "info", "navigator.serviceWorker.register resolvió");
    }
  } catch (err) {
    log("register-sw", "error", describeError(err));
    return { ok: false, stage: "register-sw", message: describeError(err) };
  }

  // 5) Esperar SW activo (con timeout explícito, sin colgar para siempre)
  if (!reg.active) {
    try {
      await new Promise<void>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error("timeout esperando SW activo (15s)")), 15_000);
        const check = () => {
          if (reg.active) {
            clearTimeout(t);
            resolve();
          }
        };
        const sw = reg.installing ?? reg.waiting;
        if (sw) {
          sw.addEventListener("statechange", () => {
            if (sw.state === "activated") {
              clearTimeout(t);
              resolve();
            }
          });
        }
        // Fallback: navigator.serviceWorker.ready también resuelve
        navigator.serviceWorker.ready
          .then(() => {
            clearTimeout(t);
            resolve();
          })
          .catch(check);
      });
    } catch (err) {
      log("sw-ready", "error", describeError(err));
      return { ok: false, stage: "sw-ready", message: describeError(err) };
    }
  }
  log("sw-ready", "info", `SW activo: ${reg.active?.scriptURL ?? "(unknown)"}`);
  try {
    reg = await navigator.serviceWorker.ready;
    log("sw-ready", "info", `navigator.serviceWorker.ready OK · scope=${reg.scope}`);
  } catch (err) {
    log("sw-ready", "error", describeError(err));
    return { ok: false, stage: "sw-ready", message: describeError(err) };
  }

  // 6) Subscription existente
  let sub: PushSubscription | null;
  try {
    sub = await reg.pushManager.getSubscription();
    log("get-sub", "info", sub ? `subscription existente: ${sub.endpoint}` : "no había subscription previa");
  } catch (err) {
    log("get-sub", "error", describeError(err));
    return { ok: false, stage: "get-sub", message: describeError(err) };
  }

  // 6b) Obtener clave VAPID real del servidor (única fuente de verdad)
  let vapidKey: string;
  try {
    vapidKey = await fetchServerVapidKey();
    log("vapid-key", "info", `clave del servidor: ${vapidKey.slice(0, 12)}…`);
  } catch (err) {
    log("vapid-key", "error", describeError(err));
    return { ok: false, stage: "vapid-key", message: describeError(err) };
  }

  // 6c) Si hay subscription previa con OTRA clave, descartarla
  if (sub) {
    const existingKey = abToB64Url(sub.options?.applicationServerKey ?? null);
    if (existingKey && existingKey !== vapidKey) {
      log(
        "stale-sub",
        "warn",
        `subscription previa usa otra clave VAPID (${existingKey.slice(0, 12)}…), descartando`,
        sub.endpoint,
      );
      try {
        await sub.unsubscribe();
      } catch (err) {
        log("stale-sub", "warn", `unsubscribe falló: ${describeError(err)}`);
      }
      sub = null;
    }
  }

  // 7) Crear subscription si hace falta
  if (!sub) {
    try {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });
      log("subscribe", "info", `pushManager.subscribe ok: ${sub.endpoint}`, sub.endpoint);
    } catch (err) {
      log("subscribe", "error", describeError(err));
      return { ok: false, stage: "subscribe", message: describeError(err) };
    }
  }

  // 8) Confirmar con getSubscription
  try {
    const finalSub = await reg.pushManager.getSubscription();
    if (!finalSub) {
      log("get-sub-final", "error", "getSubscription devolvió null tras subscribe");
      return { ok: false, stage: "get-sub-final", message: "subscription perdida" };
    }
    sub = finalSub;
    log("get-sub-final", "info", `subscription confirmada: ${sub.endpoint}`, sub.endpoint);
  } catch (err) {
    log("get-sub-final", "error", describeError(err));
    return { ok: false, stage: "get-sub-final", message: describeError(err) };
  }

  // 9) Extraer claves
  const p256dh = abToB64Url(sub.getKey("p256dh"));
  const auth = abToB64Url(sub.getKey("auth"));
  if (!p256dh || !auth) {
    log("keys", "error", `p256dh=${p256dh ? "ok" : "MISSING"} auth=${auth ? "ok" : "MISSING"}`, sub.endpoint);
    return { ok: false, stage: "keys", message: "p256dh/auth vacíos" };
  }
  log("keys", "info", "p256dh y auth construidos", sub.endpoint);

  // 10) Guardar en backend
  let saved: { ok: boolean; id: string; endpoint: string };
  try {
    saved = await saveSub({
      data: {
        endpoint: sub.endpoint,
        p256dh,
        auth,
        expirationTime: sub.expirationTime ?? null,
        user_agent: navigator.userAgent,
        application_server_key: vapidKey,
      },
    });
    log("save", "info", `backend guardó id=${saved.id}`, saved.endpoint);
  } catch (err) {
    log("save", "error", describeError(err), sub.endpoint);
    return { ok: false, stage: "save", message: describeError(err) };
  }

  // 11) Verificar en DB
  try {
    const v = await verifySub({ data: { endpoint: sub.endpoint } });
    if (!v.found) {
      log("verify", "error", "fila NO encontrada en push_subscriptions tras guardar", sub.endpoint);
      return { ok: false, stage: "verify", message: "fila no encontrada" };
    }
    log("verify", "info", `fila confirmada en DB (id=${v.row?.id})`, sub.endpoint);
  } catch (err) {
    log("verify", "error", describeError(err), sub.endpoint);
    return { ok: false, stage: "verify", message: describeError(err) };
  }

  log("done", "info", "flujo completo OK", sub.endpoint);
  return { ok: true, endpoint: sub.endpoint };
}