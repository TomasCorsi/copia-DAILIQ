/**
 * Helpers para detectar si la app corre como PWA instalada (standalone) y
 * el sistema operativo, sin tocar el DOM en SSR.
 */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.matchMedia?.("(display-mode: standalone)").matches) return true;
  } catch { /* ignore */ }
  // iOS Safari expone navigator.standalone
  const navAny = typeof navigator !== "undefined" ? (navigator as any) : null;
  return !!(navAny && navAny.standalone === true);
}

export function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  // iPadOS 13+ se reporta como Mac con touch
  return navigator.platform === "MacIntel" && (navigator as any).maxTouchPoints > 1;
}

export function isAndroid(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android/i.test(navigator.userAgent || "");
}

/** En iOS, Web Push sólo funciona desde una PWA instalada en pantalla de inicio. */
export function pushRequiresInstall(): boolean {
  return isIOS() && !isStandalone();
}