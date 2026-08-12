# Guía: Web Push notifications en una PWA (TanStack Start + Supabase)

Esta guía documenta paso a paso cómo implementé notificaciones push reales
(que llegan con la app cerrada y el teléfono bloqueado, incluido iOS) en
esta aplicación. Está pensada para copiar el flujo a otra app del mismo
stack: **TanStack Start + Vite + React + Supabase (Lovable Cloud)** y un
Service Worker propio en `/public/sw.js`.

> Resumen del flujo
>
> 1. Generar par de llaves VAPID.
> 2. Crear tablas en la base (`push_subscriptions`, logs de diagnóstico).
> 3. Exponer la **public key** por HTTP y guardar la **private key** como secret.
> 4. Registrar un **Service Worker** (`/sw.js`) con handlers `push` y
>    `notificationclick` y `pushsubscriptionchange`.
> 5. Suscribir al navegador con `pushManager.subscribe(...)` y guardar la
>    suscripción en la base con un server function.
> 6. Enviar pushes desde el backend con `@mmmike/web-push` firmando con la
>    VAPID private key.
> 7. (Opcional) Cron que dispara recordatorios.
> 8. UI minimalista: un único `Switch` "Activar notificaciones" + botón de
>    prueba.

---

## 1. Generar las llaves VAPID

Las llaves VAPID identifican a tu servidor frente a los push services
(Apple, Google, Mozilla). La pública va al cliente, la privada solo al
servidor.

```bash
npx web-push generate-vapid-keys
```

Te devuelve algo así:

```
Public Key:  BArdcE8dwg7r8DgmGG...
Private Key: 7kFhJ2...
```

Guardalas como **secrets** en el backend:

- `VAPID_PUBLIC_KEY` = la pública
- `VAPID_PRIVATE_KEY` = la privada
- `VAPID_SUBJECT` = `mailto:tu@dominio.com` (Apple rechaza si no es mailto o https válido)

---

## 2. Tablas en la base

Migración SQL mínima (Postgres / Supabase). Recordá los `GRANT` y RLS.

```sql
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;

alter table public.push_subscriptions enable row level security;

create policy "owner reads" on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());
create policy "owner writes" on public.push_subscriptions
  for insert to authenticated with check (user_id = auth.uid());
create policy "owner deletes" on public.push_subscriptions
  for delete to authenticated using (user_id = auth.uid());
create policy "owner updates" on public.push_subscriptions
  for update to authenticated using (user_id = auth.uid());
```

Tablas opcionales útiles si querés debuggear en producción:

- `push_diagnostics` (stage, level, message, user_agent, endpoint, created_at)
- `push_delivery_log` (endpoint, status, status_text, body, created_at)
- `cron_runs` (job, started_at, finished_at, ok, detail) para auditar el cron.

---

## 3. Service Worker (`/public/sw.js`)

Tiene que estar servido desde el **root** (`/sw.js`) para que el scope sea
`/`. Iframes de preview / dev: **no** lo registres ahí, solo en producción.

```js
// public/sw.js
self.addEventListener("install", (e) => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch {}
  const title = data.title || "Notificación";
  const options = {
    body: data.body || "",
    icon: data.icon || "/icon-192.png",
    badge: "/badge.png",
    tag: data.tag,
    data: { url: data.url || "/", ...data },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) {
      if ("focus" in c) { c.navigate(url); return c.focus(); }
    }
    if (self.clients.openWindow) return self.clients.openWindow(url);
  })());
});

// Cuando el navegador rota el endpoint, avisar al backend para re-guardar.
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(fetch("/api/public/hooks/rotate-push-subscription", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      oldEndpoint: event.oldSubscription?.endpoint ?? null,
      newSubscription: event.newSubscription ?? null,
    }),
  }));
});
```

### Registro del SW (cliente)

`src/lib/register-sw.ts` (resumen):

- Nunca registrar en dev, preview o dentro del iframe de Lovable.
- Si hay un registro previo con script distinto a `/sw.js`, hacé `unregister()` para limpiar restos de vite-plugin-pwa.
- **Esperar a que el SW quede `activated`** antes de devolverlo: en iOS PWA recién instalada, `pushManager.subscribe` falla si no hay SW activo.

---

## 4. Endpoint público con la VAPID public key

`src/routes/api/public/vapid-public-key.ts`:

```ts
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/vapid-public-key")({
  server: {
    handlers: {
      GET: async () => {
        const key = process.env.VAPID_PUBLIC_KEY;
        if (!key) return new Response(JSON.stringify({ ok: false }), { status: 500 });
        return Response.json({ ok: true, key });
      },
    },
  },
});
```

En el cliente la podés hardcodear como constante (es pública) o pedirla por fetch.

---

## 5. Suscripción desde el cliente

`src/lib/push.ts` (helpers):

- `getCurrentSubscription()` — lee la suscripción actual del `pushManager`.
- `subscribeToPush()` — pide permiso (solo en un **gesto del usuario**),
  espera al SW activo y llama a `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })`. Devuelve `{ endpoint, p256dh, auth, user_agent }`.
- `unsubscribeFromPush()` — llama a `sub.unsubscribe()` y devuelve el endpoint para que el backend lo borre.

Convertir la VAPID public key (base64url) a `Uint8Array` antes de pasársela a `applicationServerKey`.

### Server function: guardar / borrar suscripción

`src/lib/push.functions.ts` expone, con `createServerFn` + `requireSupabaseAuth`:

- `savePushSubscription({ endpoint, p256dh, auth, user_agent })` → upsert por `endpoint` asociado a `auth.uid()`.
- `deletePushSubscription({ endpoint })` → borra ese endpoint del usuario.
- `verifyPushSubscription({ endpoint })` → confirma que el endpoint actual sigue en la base; si no, re-suscribe.
- `sendTestPush({})` → manda un push de prueba a todos los endpoints del usuario actual.

> Importante: estos archivos van en `src/lib/*.functions.ts`, **no** dentro de `src/server/` (el template bloquea esa carpeta del bundle cliente, y un `useServerFn(...)` necesita importar el módulo desde el cliente).

---

## 6. Enviar push desde el backend

Librería: `@mmmike/web-push` (funciona en Cloudflare Workers / edge, a diferencia del `web-push` de Node que usa libs nativas).

```bash
bun add @mmmike/web-push
```

`src/lib/web-push.server.ts`:

```ts
import { sendPushNotification } from "@mmmike/web-push/send";

export async function sendWebPush(sub, payload) {
  const ok = await sendPushNotification(
    { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
    { ...payload, body: payload.body ?? "" },
    {
      publicKey: process.env.VAPID_PUBLIC_KEY!,
      privateKey: process.env.VAPID_PRIVATE_KEY!,
      subject: process.env.VAPID_SUBJECT!, // mailto:tu@dominio
    },
    { ttl: 60 * 60 * 12 }, // Apple/FCM rechazan exp > 24h, dejamos 12h
  );
  return ok;
}
```

Si el push service responde **404 o 410**, borrá esa suscripción de la base (el endpoint ya no existe).

`VAPID_SUBJECT` **debe** ser `mailto:foo@bar.com` o `https://dominio`. Apple devuelve 403 BadJwtToken si no.

---

## 7. Auto-suscripción al loguear

Hook `useAutoPushSubscribe()` que se monta una vez en `AppShell`:

- Si el navegador no tiene SW / PushManager → no hace nada.
- **iOS**: si la app **no** está instalada en pantalla de inicio, abortar (Web Push en iOS solo funciona con la PWA instalada). Detectar con `display-mode: standalone` o `navigator.standalone`.
- Si `Notification.permission === "granted"`, re-suscribe en silencio y guarda en la base (cubre el caso de endpoint rotado por el navegador).
- Si está en `"default"`, **no** abre el prompt automáticamente — esperar el gesto del usuario en `/ajustes`.

---

## 8. UI minimalista en Ajustes

Nada de "explicaciones técnicas". Solo:

- Un `<Switch>` "Notificaciones push". Al activarlo: `runPushSubscriptionFlow({ autoOnly: false })` → pide permiso → suscribe → guarda en base.
- Si está activo: botón "Enviar notificación de prueba" que llama a `sendTestPush`.
- Si `Notification.permission === "denied"`: un texto chico "Activálas desde los ajustes del dispositivo".

Eso es todo lo que ve el usuario.

---

## 9. Cron de recordatorios (opcional)

Endpoint público en `src/routes/api/public/hooks/send-event-reminders.ts`:

- Verifica un secret en header (ej. `x-cron-secret`).
- Lee eventos/hábitos próximos.
- Para cada usuario afectado, busca sus `push_subscriptions` y llama a `sendWebPush`.
- Limpia endpoints con 404/410.

Disparalo con `pg_cron` o un cron externo apuntando a:

```
https://project--<id>.lovable.app/api/public/hooks/send-event-reminders
```

---

## 10. Checklist para que funcione en iOS (lo que más rompe)

1. La PWA tiene que estar **instalada** vía Share → "Añadir a pantalla de inicio". En Safari sin instalar, Web Push **no existe**.
2. `Notification.requestPermission()` tiene que llamarse dentro de un **click / tap real** del usuario. Si lo llamás en `useEffect`, iOS lo ignora silenciosamente.
3. El SW tiene que estar `activated` antes de `pushManager.subscribe(...)`. No alcanza con `register()`.
4. `VAPID_SUBJECT` válido (`mailto:` o `https://`) o Apple devuelve 403.
5. TTL del JWT VAPID `< 24h`. Usamos 12h.
6. `manifest.webmanifest` con `display: "standalone"`, icono 192 y 512, `start_url` y `scope` razonables. Sin esto iOS no instala "como app".
7. Probar siempre con la **app cerrada y el teléfono bloqueado** — si llega así, está bien.

---

## 11. Estructura final de archivos

```
public/
  sw.js                       # Service Worker (push + click + rotate)
  manifest.webmanifest

src/
  lib/
    push.ts                   # helpers de browser (subscribe/unsubscribe)
    push-flow.ts              # orquesta permission→subscribe→save→verify
    push.functions.ts         # server fns: save/delete/verify/test
    web-push.server.ts        # firma y envía con @mmmike/web-push
    register-sw.ts            # registro guardado del SW
    pwa-install.ts            # detecta si iOS requiere instalar
  hooks/
    useAutoPushSubscribe.ts   # re-suscribe en silencio al loguear
  routes/
    api/public/
      vapid-public-key.ts
      hooks/
        rotate-push-subscription.ts
        send-event-reminders.ts
    _authenticated/
      ajustes.tsx             # Switch + botón de prueba

secrets:
  VAPID_PUBLIC_KEY
  VAPID_PRIVATE_KEY
  VAPID_SUBJECT=mailto:tu@dominio.com
```

Con esto deberías poder replicar el flujo completo en otra app.