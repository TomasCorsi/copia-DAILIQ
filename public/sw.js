/* Service Worker for DAILYQ push notifications.
 * Plain handcrafted worker — no Workbox / no PWA precaching here.
 * Lives at /sw.js so the app can always register a real, active worker. */

const SW_VERSION = "dailyq-push-v1";

self.addEventListener("install", () => {
  // Activate as soon as possible so pushManager.subscribe() can succeed
  // immediately after the first registration.
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: "Nuevo aviso", body: event.data ? event.data.text() : "" };
  }
  const title = payload.title || "Recordatorio";
  console.log("[sw push] ✔ Push recibida", { title, body: payload.body || "", data: payload });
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
  event.waitUntil((async () => {
    const endpoint = await getCurrentEndpoint();
    await reportPushLifecycle(endpoint, "received", payload).catch((err) => {
      console.warn("[sw push] no se pudo registrar recepción", err);
    });
    try {
      await self.registration.showNotification(title, options);
      // Badging API: si el payload trae un contador explícito lo usamos;
      // si no, incrementamos 1 con tolerancia a navegadores sin soporte.
      try {
        if (typeof self.navigator !== "undefined" && typeof self.navigator.setAppBadge === "function") {
          const n = typeof payload.badge_count === "number" ? payload.badge_count : 1;
          await self.navigator.setAppBadge(n);
        }
      } catch (_e) { /* ignore */ }
      console.log("[sw push] showNotification OK", { title, body: options.body, data: options.data });
    } catch (err) {
      await reportPushLifecycle(endpoint, "received", payload, err).catch(() => {});
      console.error("[sw push] showNotification falló", err);
      throw err;
    }
  })());
});

self.addEventListener("notificationclose", (event) => {
  event.waitUntil((async () => {
    try {
      const endpoint = await getCurrentEndpoint();
      await reportPushLifecycle(endpoint, "close", {
        title: event.notification.title,
        body: event.notification.body,
        tag: event.notification.tag,
      }).catch(() => {});
    } catch { /* ignore */ }
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil((async () => {
    const endpoint = await getCurrentEndpoint();
    await reportPushLifecycle(endpoint, "click", {
      title: event.notification.title,
      body: event.notification.body,
      url,
      tag: event.notification.tag,
    }).catch(() => {});
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) {
      try {
        await c.focus();
        if ("navigate" in c) await c.navigate(url);
        return;
      } catch {}
    }
    await self.clients.openWindow(url);
  })());
});

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function getCurrentEndpoint() {
  try {
    const sub = await self.registration.pushManager.getSubscription();
    return sub && sub.endpoint ? sub.endpoint : null;
  } catch {
    return null;
  }
}

function sourceFromPayload(payload) {
  const entity = payload && payload.entity;
  if (entity === "event") return "event";
  if (entity === "habit") return "habit";
  if (payload && typeof payload.tag === "string" && payload.tag.startsWith("push-test-")) return "test";
  return "unknown";
}

async function reportPushLifecycle(endpoint, direction, payload, error) {
  if (!endpoint) return;
  await fetch("/api/public/hooks/push-received", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      endpoint,
      direction,
      source: sourceFromPayload(payload),
      error: error ? String(error && error.message ? error.message : error) : null,
      payload: payload || {},
    }),
  });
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
      // Pedir la clave VAPID actual al backend (única fuente de verdad).
      const keyRes = await fetch("/api/public/vapid-public-key", { cache: "no-store" });
      const keyJson = await keyRes.json();
      if (!keyJson || !keyJson.ok || !keyJson.key) return;
      const newSub = await self.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyJson.key),
      });
      await fetch("/api/public/hooks/rotate-push-subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oldEndpoint,
          endpoint: newSub.endpoint,
          p256dh: abToB64Url(newSub.getKey("p256dh")),
          auth: abToB64Url(newSub.getKey("auth")),
          application_server_key: keyJson.key,
        }),
      });
    } catch (_e) {
      // best-effort
    }
  })());
});

// Tiny ping for diagnostics: the page can post {type: 'PING'} and we reply
// with the version so the UI can confirm the worker is really alive.
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "PING") {
    event.source && event.source.postMessage({ type: "PONG", version: SW_VERSION });
  }
});