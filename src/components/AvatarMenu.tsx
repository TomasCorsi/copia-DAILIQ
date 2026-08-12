import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Moon, Sun, LogOut, Settings, Trophy, Heart, Target, User, Venus, Mars, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, useThemeToggle, useStyleToggle } from "@/hooks/useAuth";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export function AvatarButton({ size = "md", onClick }: { size?: "sm" | "md"; onClick?: () => void }) {
  const { user } = useAuth();
  const initial = (user?.email ?? "N").charAt(0).toUpperCase();
  const wrap = size === "sm" ? "h-10 w-10" : "h-11 w-11";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Cuenta"
      className={cn("relative grid shrink-0 place-items-center", wrap)}
    >
      <span className="absolute inset-0 rounded-full border-2 border-dashed border-[var(--ink)]/40" />
      <span className="grid h-[80%] w-[80%] place-items-center rounded-full bg-[var(--blob-yellow)] font-display text-base text-[var(--ink)]">
        {initial}
      </span>
    </button>
  );
}

export function AvatarMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { user } = useAuth();
  const { theme, toggle } = useThemeToggle();
  const { style, toggle: toggleStyle } = useStyleToggle();
  const navigate = useNavigate();
  const qc = useQueryClient();

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    const { clearPersistedQueryCache } = await import("@/lib/query-persist");
    await clearPersistedQueryCache();
    const { resetUIState } = await import("@/lib/ui-state");
    resetUIState();
    await supabase.auth.signOut();
    onOpenChange(false);
    navigate({ to: "/auth", replace: true });
  }

  function go(to: string) { onOpenChange(false); navigate({ to }); }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="rounded-t-[var(--radius-blob)] border-0 bg-background px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6"
      >
        <SheetHeader className="text-left">
          <SheetTitle className="sr-only">Menú de cuenta</SheetTitle>
          <div className="flex items-center gap-3">
            <AvatarButton />
            <div className="min-w-0">
              <p className="truncate font-display text-2xl leading-none">
                {user?.email?.split("@")[0] ?? "Nuestro"}
              </p>
              <p className="mt-1 truncate text-xs text-muted-foreground">{user?.email}</p>
            </div>
          </div>
        </SheetHeader>

        <div className="mt-6 grid grid-cols-3 gap-2">
          <Tile icon={<Trophy className="h-4 w-4" />} label="Logros" color="var(--blob-yellow)" onClick={() => go("/logros")} />
          <Tile icon={<Heart className="h-4 w-4" />} label="Ministerio" color="var(--blob-pink)" onClick={() => go("/ministerio")} />
          <Tile icon={<Target className="h-4 w-4" />} label="Metas" color="var(--blob-sky)" onClick={() => go("/metas")} />
        </div>

        <ul className="mt-4 space-y-1">
          <Row icon={<User className="h-4 w-4" />} label="Perfil" onClick={() => go("/ajustes")} />
          <Row icon={<Users className="h-4 w-4" />} label="Pareja" onClick={() => go("/pareja")} />
          <Row icon={<Settings className="h-4 w-4" />} label="Ajustes" onClick={() => go("/ajustes")} />
          <Row
            icon={theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            label={theme === "dark" ? "Modo claro" : "Modo oscuro"}
            onClick={toggle}
          />
          <Row
            icon={style === "m" ? <Venus className="h-4 w-4" /> : <Mars className="h-4 w-4" />}
            label={style === "m" ? "Estilo femenino" : "Estilo masculino"}
            onClick={toggleStyle}
          />
          <Row icon={<LogOut className="h-4 w-4" />} label="Cerrar sesión" onClick={signOut} destructive />
        </ul>
      </SheetContent>
    </Sheet>
  );
}

function Tile({ icon, label, color, onClick }: { icon: React.ReactNode; label: string; color: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-2 rounded-3xl border border-black/5 p-3 text-[var(--ink)] transition active:scale-95"
      style={{ background: color }}
    >
      {icon}
      <span className="text-xs font-medium">{label}</span>
    </button>
  );
}

function Row({ icon, label, onClick, destructive }: { icon: React.ReactNode; label: string; onClick: () => void; destructive?: boolean }) {
  return (
    <li>
      <button
        onClick={onClick}
        className={cn(
          "flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-sm transition hover:bg-muted",
          destructive && "text-destructive hover:bg-destructive/10",
        )}
      >
        <span className="grid h-8 w-8 place-items-center rounded-full bg-muted">{icon}</span>
        {label}
      </button>
    </li>
  );
}