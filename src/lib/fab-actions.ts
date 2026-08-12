import type { LucideIcon } from "lucide-react";
import { Flame, Target, Calendar, Heart, Dumbbell, Trophy, BookOpen, Wallet, Plus, StickyNote } from "lucide-react";

export type FabAction = {
  to: string;
  label: string;
  icon: LucideIcon;
};

/**
 * Acciones rápidas según la pantalla actual. La primera es el "atajo" principal.
 */
export function fabActionsFor(pathname: string): { primary: FabAction; secondary: FabAction[] } {
  const all = {
    habit: { to: "/habitos", label: "Hábito", icon: Flame } satisfies FabAction,
    goal: { to: "/metas", label: "Meta", icon: Target } satisfies FabAction,
    event: { to: "/calendario", label: "Evento", icon: Calendar } satisfies FabAction,
    ministry: { to: "/ministerio", label: "Ministerio", icon: Heart } satisfies FabAction,
    workout: { to: "/ejercicio", label: "Rutina", icon: Dumbbell } satisfies FabAction,
    trophy: { to: "/logros", label: "Logros", icon: Trophy } satisfies FabAction,
    devotional: { to: "/devocional", label: "Devocional", icon: BookOpen } satisfies FabAction,
    finance: { to: "/economia", label: "Gasto", icon: Wallet } satisfies FabAction,
    note: { to: "/notas", label: "Nota", icon: StickyNote } satisfies FabAction,
  };

  if (pathname.startsWith("/habitos")) return { primary: all.habit, secondary: [all.goal, all.event, all.finance, all.ministry, all.note] };
  if (pathname.startsWith("/metas")) return { primary: all.goal, secondary: [all.habit, all.event, all.finance, all.ministry, all.note] };
  if (pathname.startsWith("/calendario")) return { primary: all.event, secondary: [all.habit, all.goal, all.finance, all.ministry, all.note] };
  if (pathname.startsWith("/ejercicio") || pathname.startsWith("/sesion")) return { primary: all.workout, secondary: [all.habit, all.goal, all.event, all.finance, all.note] };
  if (pathname.startsWith("/ministerio")) return { primary: all.ministry, secondary: [all.habit, all.event, all.finance, all.workout, all.note] };
  if (pathname.startsWith("/economia")) return { primary: all.finance, secondary: [all.habit, all.goal, all.event, all.ministry, all.note] };
  if (pathname.startsWith("/notas")) return { primary: all.note, secondary: [all.habit, all.goal, all.event, all.finance, all.ministry] };
  return {
    primary: { to: pathname, label: "Acciones", icon: Plus },
    secondary: [all.habit, all.goal, all.event, all.finance, all.workout, all.devotional, all.note],
  };
}