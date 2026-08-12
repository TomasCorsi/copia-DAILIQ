import { waitForServiceWorker } from "@/lib/register-sw";

// Client-side Web Push helpers. Public key is safe to ship in the browser.
export const VAPID_PUBLIC_KEY =
  "BArdcE8dwg7r8DgmGGZLBDqzRJn1T3sLm0FRZ3Pt8k9KPuzoOxrMwXlcjVKWyomagmLgUF6M0kdOQ5f8VtDdarA";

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

export type PushSubPayload = {
  endpoint: string;
  p256dh: string;
  auth: string;
  user_agent?: string;
};

export async function getPushRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  return await waitForServiceWorker(2_000);
}

export async function getCurrentSubscription(): Promise<PushSubscription | null> {
  const reg = await getPushRegistration();
  if (!reg) return null;
  return await reg.pushManager.getSubscription();
}

export async function subscribeToPush(): Promise<PushSubPayload | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    throw new Error("Tu navegador no soporta notificaciones push");
  }
  if (Notification.permission === "default") {
    const p = await Notification.requestPermission();
    if (p !== "granted") throw new Error("Permiso de notificaciones denegado");
  } else if (Notification.permission !== "granted") {
    throw new Error("Permisos bloqueados en el navegador");
  }
  // Asegura que exista un SW registrado y activo antes de suscribir.
  // En iOS/PWA recién instalada `navigator.serviceWorker.ready` puede
  // quedarse colgado para siempre si nadie llamó a `.register()` aún.
  const reg =
    (await waitForServiceWorker(15_000)) ??
    (await navigator.serviceWorker.ready);
  if (!reg) throw new Error("No se pudo iniciar el Service Worker");
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    });
  }
  return {
    endpoint: sub.endpoint,
    p256dh: abToB64Url(sub.getKey("p256dh")),
    auth: abToB64Url(sub.getKey("auth")),
    user_agent: navigator.userAgent,
  };
}

export async function unsubscribeFromPush(): Promise<string | null> {
  const sub = await getCurrentSubscription();
  if (!sub) return null;
  const endpoint = sub.endpoint;
  await sub.unsubscribe().catch(() => {});
  return endpoint;
}