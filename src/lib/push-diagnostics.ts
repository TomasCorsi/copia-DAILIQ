export type SwReport = {
  registered: boolean;
  ready: boolean;
  scope: string | null;
  scriptURL: string | null;
  installing: string | null;
  waiting: string | null;
  active: string | null;
};

export type BrowserPushSubscriptionReport = {
  endpoint: string;
  p256dh: string;
  auth: string;
  expirationTime: number | null;
  applicationServerKey: string;
};

export type PushEnvironmentReport = {
  https: boolean;
  manifest: { ok: boolean; url: string | null; error: string | null; name?: string; display?: string; scope?: string; start_url?: string };
  installed: boolean;
  ios: boolean;
  notificationPermission: NotificationPermission | "unsupported";
  pushManager: boolean;
  serviceWorker: SwReport;
  subscription: BrowserPushSubscriptionReport | null;
};

function abToB64Url(buf: ArrayBuffer | null): string {
  if (!buf) return "";
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function emptySwReport(): SwReport {
  return { registered: false, ready: false, scope: null, scriptURL: null, installing: null, waiting: null, active: null };
}

export function extractSubscription(sub: PushSubscription | null): BrowserPushSubscriptionReport | null {
  if (!sub) return null;
  return {
    endpoint: sub.endpoint,
    p256dh: abToB64Url(sub.getKey("p256dh")),
    auth: abToB64Url(sub.getKey("auth")),
    expirationTime: sub.expirationTime ?? null,
    applicationServerKey: abToB64Url(sub.options?.applicationServerKey ?? null),
  };
}

export async function collectPushEnvironmentReport(): Promise<PushEnvironmentReport> {
  const manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')?.href ?? null;
  let manifest: PushEnvironmentReport["manifest"] = { ok: false, url: manifestLink, error: "manifest no encontrado" };
  if (manifestLink) {
    try {
      const res = await fetch(manifestLink, { cache: "no-store" });
      const json = await res.json();
      const ok = !!json?.name && json?.display === "standalone" && Array.isArray(json?.icons) && json.icons.length > 0;
      manifest = { ok, url: manifestLink, error: ok ? null : "manifest incompleto", name: json.name, display: json.display, scope: json.scope, start_url: json.start_url };
    } catch (err: any) {
      manifest = { ok: false, url: manifestLink, error: err?.message ?? String(err) };
    }
  }

  let serviceWorker = emptySwReport();
  let subscription: BrowserPushSubscriptionReport | null = null;
  if ("serviceWorker" in navigator) {
    const reg = await navigator.serviceWorker.getRegistration("/").catch(() => null);
    if (reg) {
      const ready = await Promise.race([
        navigator.serviceWorker.ready.then(() => true).catch(() => false),
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 1500)),
      ]);
      serviceWorker = {
        registered: true,
        ready,
        scope: reg.scope,
        scriptURL: reg.active?.scriptURL ?? reg.waiting?.scriptURL ?? reg.installing?.scriptURL ?? null,
        installing: reg.installing?.state ?? null,
        waiting: reg.waiting?.state ?? null,
        active: reg.active?.state ?? null,
      };
      subscription = extractSubscription(await reg.pushManager.getSubscription().catch(() => null));
    }
  }

  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as any).standalone === true;
  const ua = navigator.userAgent || "";
  return {
    https: window.isSecureContext && window.location.protocol === "https:",
    manifest,
    installed: !!standalone,
    ios: /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1),
    notificationPermission: "Notification" in window ? Notification.permission : "unsupported",
    pushManager: "PushManager" in window,
    serviceWorker,
    subscription,
  };
}

export async function createBrowserPushSubscriptionOnly(): Promise<BrowserPushSubscriptionReport> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    throw new Error("Service Worker / PushManager no disponible");
  }
  if (!("Notification" in window) || Notification.permission !== "granted") {
    throw new Error(`Notification.permission=${"Notification" in window ? Notification.permission : "unsupported"}`);
  }
  const keyRes = await fetch("/api/public/vapid-public-key", { cache: "no-store" });
  const keyJson = await keyRes.json();
  if (!keyRes.ok || !keyJson?.ok || !keyJson.key) {
    throw new Error(`vapid-public-key HTTP ${keyRes.status}: ${keyJson?.error ?? "sin clave"}`);
  }
  const reg = await navigator.serviceWorker.ready;
  const existing = await reg.pushManager.getSubscription();
  const sub = existing ?? (await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(keyJson.key),
  }));
  const report = extractSubscription(sub);
  if (!report) throw new Error("pushManager.getSubscription devolvió null tras subscribe");
  return report;
}