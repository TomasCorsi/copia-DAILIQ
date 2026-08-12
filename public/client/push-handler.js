/* Web Push handler imported by the generated service worker. */
self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = { title: "Nuevo aviso", body: event.data ? event.data.text() : "" }; }
  const title = payload.title || "Recordatorio";
  const options = {
    body: payload.body || "",
    icon: payload.icon || "/icon-192.png",
    badge: payload.badge || "/icon-192.png",
    tag: payload.tag,
    data: {
      url: payload.url || "/",
      entity: payload.entity || null,
      entityId: payload.entityId || null,
    },
    vibrate: [80, 40, 80],
    renotify: !!payload.tag,
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) {
      try { await c.focus(); if ("navigate" in c) await c.navigate(url); return; } catch {}
    }
    await self.clients.openWindow(url);
  })());
});

// Handle automatic rotation of the push subscription (FCM/APNS may rotate
// endpoints without user action). Re-subscribe with the same VAPID public key
// embedded at build time and notify the server through a public endpoint so
// the row in `push_subscriptions` is updated for the new endpoint.
const VAPID_PUBLIC_KEY =
  "BArdcE8dwg7r8DgmGGZLBDqzRJn1T3sLm0FRZ3Pt8k9KPuzoOxrMwXlcjVKWyomagmLgUF6M0kdOQ5f8VtDdarA";

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
function abToB64Url(buf) {
  if (!buf) return "";
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil((async () => {
    try {
      const oldEndpoint = (event.oldSubscription && event.oldSubscription.endpoint) || null;
      const newSub = await self.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
      await fetch("/api/public/hooks/rotate-push-subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oldEndpoint,
          endpoint: newSub.endpoint,
          p256dh: abToB64Url(newSub.getKey("p256dh")),
          auth: abToB64Url(newSub.getKey("auth")),
        }),
      });
    } catch (e) {
      // best-effort; nothing we can show the user from here
    }
  })());
});