// Guarded SW registration per Lovable PWA skill.
// Never registers in dev, preview, or inside Lovable iframes.

const SW_URL = "/sw.js";

function shouldRegister(): boolean {
  if (typeof window === "undefined") return false;
  if (!import.meta.env.PROD) return false;
  if (window.top !== window.self) return false;
  const url = new URL(window.location.href);
  if (url.searchParams.get("sw") === "off") return false;
  const h = window.location.hostname;
  if (h.startsWith("id-preview--") || h.startsWith("preview--")) return false;
  if (h === "lovableproject.com" || h.endsWith(".lovableproject.com")) return false;
  if (h === "lovableproject-dev.com" || h.endsWith(".lovableproject-dev.com")) return false;
  if (h === "beta.lovable.dev" || h.endsWith(".beta.lovable.dev")) return false;
  return true;
}

async function unregisterAppSW() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  const regs = await navigator.serviceWorker.getRegistrations().catch(() => []);
  for (const r of regs) {
    const url = r.active?.scriptURL ?? r.installing?.scriptURL ?? r.waiting?.scriptURL ?? "";
    if (url.endsWith(SW_URL)) await r.unregister().catch(() => {});
  }
}

export async function registerAppServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  if (!shouldRegister()) {
    await unregisterAppSW();
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration("/");
    const existingUrl =
      existing?.active?.scriptURL ??
      existing?.installing?.scriptURL ??
      existing?.waiting?.scriptURL ??
      null;
    // Recover from a stale or "no-script" registration (e.g. a previous
    // vite-plugin-pwa worker that no longer exists at build output).
    if (existing && (!existingUrl || !existingUrl.endsWith(SW_URL))) {
      await existing.unregister().catch(() => {});
    }
    const refreshed = await navigator.serviceWorker.getRegistration("/");
    const reg = refreshed ?? (await navigator.serviceWorker.register(SW_URL, { scope: "/" }));
    // Esperar a que el SW quede activo antes de seguir (necesario en iOS PWA
    // recién instalada: pushManager.subscribe falla si no hay SW activo).
    if (!reg.active) {
      await new Promise<void>((resolve) => {
        const sw = reg.installing ?? reg.waiting;
        if (!sw) return resolve();
        const onState = () => {
          if (sw.state === "activated") {
            sw.removeEventListener("statechange", onState);
            resolve();
          }
        };
        sw.addEventListener("statechange", onState);
        setTimeout(() => resolve(), 8000);
      });
    }
    return reg;
  } catch (err) {
    console.warn("SW registration failed", err);
    return null;
  }
}

/** Espera a tener un SW listo (registration con `active`). Devuelve null si
 * el entorno actual no soporta SW o si no se logra en `timeoutMs`. */
export async function waitForServiceWorker(timeoutMs = 10_000): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing?.active) return existing;
  // Disparar registro si todavía no se hizo.
  const reg = await registerAppServiceWorker();
  if (reg?.active) return reg;
  try {
    const ready = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);
    return (ready as ServiceWorkerRegistration | null) ?? null;
  } catch {
    return null;
  }
}