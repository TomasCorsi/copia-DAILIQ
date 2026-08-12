import { Link, Outlet, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { useQueryClient, onlineManager } from "@tanstack/react-query";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import { Home, Dumbbell, Calendar as CalendarIcon, Flame, Plus, X, Target, Heart, Wallet, StickyNote } from "lucide-react";
import { useEffect, useState } from "react";
import { useThemeToggle } from "@/hooks/useAuth";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { useHaptics } from "@/hooks/useHaptics";
import { useAutoPushSubscribe } from "@/hooks/useAutoPushSubscribe";
import { registerAppServiceWorker } from "@/lib/register-sw";
import { cn } from "@/lib/utils";
import { fabActionsFor } from "@/lib/fab-actions";
import { RouteHeader } from "@/components/RouteHeader";
import { AvatarButton, AvatarMenu } from "@/components/AvatarMenu";
import { DailyQLogo } from "@/components/DailyQLogo";
import { CommandPalette, CommandPaletteTrigger } from "@/components/CommandPalette";
import { ThemeToggleButton } from "@/components/ThemeToggleButton";
import { StyleToggleButton } from "@/components/StyleToggleButton";
import { PageTransition } from "@/components/blob/PageTransition";
import { OfflineBadge } from "@/components/OfflineBadge";
import { PushOnboardingBanner } from "@/components/PushOnboardingBanner";

const primaryNav = [
  // Apuntamos directo a /dashboard para evitar el round-trip de redirect
  // que tiene la ruta "/" (beforeLoad → redirect) en cada click de "Inicio".
  { to: "/dashboard", label: "Inicio", icon: Home, exact: true },
  { to: "/habitos", label: "Hábitos", icon: Flame },
  { to: "/metas", label: "Metas", icon: Target },
  { to: "/economia", label: "Economía", icon: Wallet },
  { to: "/ministerio", label: "Ministerio", icon: Heart },
  { to: "/ejercicio", label: "Ejercicio", icon: Dumbbell },
  { to: "/calendario", label: "Calendario", icon: CalendarIcon },
  { to: "/notas", label: "Notas", icon: StickyNote },
];

// Mobile bottom-nav: 4 secciones fijas (las otras viven en el sheet del +).
const bottomNavOrder = [
  { to: "/dashboard", shortLabel: "Inicio" },
  { to: "/habitos", shortLabel: "Hábitos" },
  { to: "/calendario", shortLabel: "Eventos" },
  { to: "/ejercicio", shortLabel: "Rutina" },
];
const bottomNav = bottomNavOrder.map((b) => {
  const n = primaryNav.find((p) => p.to === b.to)!;
  return { ...n, label: b.shortLabel };
});
const extraNav = primaryNav.filter((n) => !bottomNavOrder.some((b) => b.to === n.to));

export function AppShell() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const { theme } = useThemeToggle();
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const haptics = useHaptics();

  useRealtimeSync();
  useAutoPushSubscribe();

  useEffect(() => {
    // Registramos el Service Worker para que las Web Push funcionen; el alta
    // propiamente dicha la hace useAutoPushSubscribe cuando el permiso ya fue
    // concedido, o el usuario la controla desde Ajustes.
    registerAppServiceWorker().catch(() => {});
  }, []);

  // Prefetch contextual en idle: precargamos solo las rutas más probables
  // a partir de la ruta actual, en lugar de todo el menú. Reduce ancho de
  // banda y CPU en idle, manteniendo navegación instantánea.
  const router = useRouter();
  const queryClient = useQueryClient();
  useEffect(() => {
    const NEXT: Record<string, string[]> = {
      "/dashboard": ["/habitos", "/economia", "/calendario"],
      "/habitos": ["/dashboard", "/calendario", "/metas"],
      "/calendario": ["/dashboard", "/habitos", "/metas"],
      "/ejercicio": ["/dashboard", "/habitos"],
      "/economia": ["/dashboard", "/metas"],
      "/notas": ["/dashboard", "/metas"],
      "/metas": ["/dashboard", "/habitos"],
      "/ministerio": ["/dashboard", "/calendario"],
      "/ajustes": ["/dashboard"],
    };
    const fallback = ["/dashboard", "/habitos", "/economia"];
    const next = NEXT[pathname] ?? fallback;
    const idle = (cb: () => void) => {
      const w = window as any;
      if (typeof w.requestIdleCallback === "function") w.requestIdleCallback(cb, { timeout: 2000 });
      else setTimeout(cb, 800);
    };
    idle(() => {
      for (const to of next) router.preloadRoute({ to } as any).catch(() => {});
    });
  }, [router, pathname]);

  // Background sync: al volver online reanuda mutaciones pausadas (offline).
  useEffect(() => {
    const onOnline = () => {
      onlineManager.setOnline(true);
      queryClient.resumePausedMutations().catch(() => {});
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [queryClient]);

  // Close FAB on route change
  useEffect(() => {
    setFabOpen(false);
  }, [pathname]);

  const isActive = (to: string, exact?: boolean) =>
    exact ? pathname === to || pathname === "/" : pathname === to || pathname.startsWith(to + "/");

  const fab = fabActionsFor(pathname);

  function quickAction() {
    haptics.light();
    if (fab.primary.to !== pathname) navigate({ to: fab.primary.to });
    setFabOpen(false);
    // dispatch a global event the active route can listen to ("open new <thing>")
    window.dispatchEvent(new CustomEvent("quick-create"));
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-sidebar p-4 md:flex">
        <div
          onClick={() => setAvatarOpen(true)}
          className="mb-8 flex cursor-pointer items-center gap-3 px-2 pt-2 text-left"
        >
          <AvatarButton />
          <div className="flex items-center gap-2">
            <DailyQLogo variant="mark" className="h-7 w-auto" />
            <p className="font-display text-lg leading-none tracking-[0.04em]">DAILYQ</p>
          </div>
        </div>
        <LayoutGroup id="desktop-nav">
          <nav className="flex flex-1 flex-col gap-1">
            {primaryNav.map((n) => {
              const active = isActive(n.to, n.exact);
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  className={cn(
                    "relative flex items-center gap-3 rounded-full px-4 py-2.5 text-sm transition-colors",
                    active
                      ? "text-[var(--ink)] font-semibold"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-active"
                      className="absolute inset-0 -z-10 rounded-full bg-[var(--blob-yellow)]"
                      transition={{ type: "spring", stiffness: 340, damping: 30 }}
                    />
                  )}
                  <n.icon className="h-4 w-4" strokeWidth={1.6} />
                  {n.label}
                </Link>
              );
            })}
          </nav>
        </LayoutGroup>
        <button
          onClick={() => setSearchOpen(true)}
          className="mt-3 flex items-center gap-2 rounded-full bg-muted px-4 py-2.5 text-sm text-muted-foreground transition hover:bg-muted/70"
        >
          Buscar…{" "}
          <span className="ml-auto rounded bg-background px-1.5 py-0.5 text-[10px]">⌘K</span>
        </button>
        <div className="mt-2 flex justify-end">
          <StyleToggleButton />
          <ThemeToggleButton className="ml-2" />
        </div>
      </aside>

      {/* Mobile header — dynamic per route */}
      <RouteHeader
        left={<AvatarButton size="sm" onClick={() => setAvatarOpen(true)} />}
        right={
          <>
            <StyleToggleButton />
            <ThemeToggleButton />
            <CommandPaletteTrigger onOpen={() => setSearchOpen(true)} />
          </>
        }
      />

      <main className="pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-10 md:pl-64">
        <div className="mx-auto w-full max-w-5xl px-4 py-4 md:px-8 md:py-10">
          {/* Sin AnimatePresence mode="wait" para que el cambio de ruta
              no espere al exit animation. Un fade muy corto suaviza la
              entrada sin bloquear nada. */}
          {/* Sin key={pathname}: el remount completo en cada navegación
              destruye scroll, foco, formularios abiertos y estado interno.
              TanStack Router ya swappea el contenido del Outlet al cambiar
              la ruta matched. */}
          <PageTransition>
            <PushOnboardingBanner />
            <Outlet />
          </PageTransition>
        </div>
      </main>

      {/* Floating bottom nav (mobile) */}
      <div className="fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
        <AnimatePresence>
          {fabOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 -z-10 bg-background/40 backdrop-blur-sm"
              onClick={() => setFabOpen(false)}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {fabOpen && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 300, damping: 24 }}
              className="mx-auto mb-3 max-w-sm rounded-[var(--radius-blob)] bg-[var(--ink)] p-3 text-background blob-shadow"
            >
              <button
                onClick={quickAction}
                className="flex w-full items-center gap-3 rounded-2xl bg-[var(--blob-pink)] px-4 py-3 text-left text-[var(--ink)]"
              >
                <fab.primary.icon className="h-5 w-5" strokeWidth={1.8} />
                <span className="font-semibold">Nuevo {fab.primary.label.toLowerCase()}</span>
                <span className="ml-auto text-xs opacity-70">en esta vista</span>
              </button>
              <p className="mt-3 px-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-background/50">
                Otras secciones
              </p>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {extraNav.map((n) => (
                  <Link
                    key={n.to}
                    to={n.to}
                    onClick={() => {
                      haptics.light();
                      setFabOpen(false);
                    }}
                    className="flex flex-col items-center gap-1.5 rounded-2xl bg-white/5 px-2 py-3 text-[11px] font-medium transition hover:bg-white/10"
                  >
                    <n.icon className="h-5 w-5" strokeWidth={1.6} />
                    {n.label}
                  </Link>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <LayoutGroup id="mobile-nav">
          <nav className="relative flex items-center justify-between rounded-full bg-[var(--ink)] px-2 py-2 text-background blob-shadow">
            {bottomNav.slice(0, 2).map((n) => (
              <MobileTab
                key={n.to}
                to={n.to}
                icon={<n.icon className="h-[18px] w-[18px]" strokeWidth={1.7} />}
                label={n.label}
                active={isActive(n.to, n.exact)}
              />
            ))}

            {/* Center FAB */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              animate={{ rotate: fabOpen ? 45 : 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 18 }}
              onClick={() => {
                haptics.medium();
                setFabOpen((v) => !v);
              }}
              className="relative -mt-8 grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-xl ring-4 ring-background"
              aria-label="Acciones rápidas"
            >
              {fabOpen ? (
                <X className="h-6 w-6" strokeWidth={2.4} />
              ) : (
                <Plus className="h-6 w-6" strokeWidth={2.4} />
              )}
            </motion.button>

            {bottomNav.slice(2, 4).map((n) => (
              <MobileTab
                key={n.to}
                to={n.to}
                icon={<n.icon className="h-[18px] w-[18px]" strokeWidth={1.7} />}
                label={n.label}
                active={isActive(n.to, n.exact)}
              />
            ))}
          </nav>
        </LayoutGroup>
      </div>

      <AvatarMenu open={avatarOpen} onOpenChange={setAvatarOpen} />
      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
      <OfflineBadge />

      {/* Tiny status dot to remind theme is on (a11y / dev) */}
      <span className="sr-only">Tema actual: {theme}</span>
    </div>
  );
}

function MobileTab({
  to,
  icon,
  label,
  active,
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      to={to}
      aria-label={label}
      className={cn(
        "relative flex h-11 w-11 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-full text-[10px] transition",
        active ? "text-[var(--nav-active-foreground)]" : "text-background/70 hover:text-background",
      )}
    >
      {active && (
        <motion.span
          layoutId="mobile-nav-pill"
          className="absolute inset-0 rounded-full bg-[var(--nav-active)] shadow-[0_8px_20px_-12px_oklch(0.14_0.01_60_/_0.55)]"
          transition={{ type: "spring", stiffness: 340, damping: 28 }}
        />
      )}
      <span className="relative z-10 grid place-items-center">{icon}</span>
    </Link>
  );
}
