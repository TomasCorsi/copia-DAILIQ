/**
 * Wrapper silencioso sobre Badging API. iOS aún no la expone en Safari/PWA
 * pero Chrome/Edge/Android sí. Nunca tira si el navegador no la soporta.
 */
export async function setAppBadge(count: number): Promise<void> {
  if (typeof navigator === "undefined") return;
  const nav = navigator as any;
  try {
    if (typeof nav.setAppBadge === "function") {
      await nav.setAppBadge(Math.max(0, Math.floor(count)));
    }
  } catch { /* ignore */ }
}

export async function clearAppBadge(): Promise<void> {
  if (typeof navigator === "undefined") return;
  const nav = navigator as any;
  try {
    if (typeof nav.clearAppBadge === "function") {
      await nav.clearAppBadge();
    } else if (typeof nav.setAppBadge === "function") {
      await nav.setAppBadge(0);
    }
  } catch { /* ignore */ }
}