import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Home, Flame, Dumbbell, Calendar, Heart, Target, Trophy, Settings,
  Plus, Search, StickyNote, Wallet,
} from "lucide-react";
import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import { listHabits } from "@/lib/habits.functions";
import { listGoals } from "@/lib/goals.functions";
import { listEvents, listRoutines, listMinistry } from "@/lib/data.functions";
import { listDisciples } from "@/lib/disciples.functions";
import { listNotes } from "@/lib/notes.functions";
import { listTransactions } from "@/lib/finance.functions";

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });
const fmtCents = (c: number) => ARS.format(c / 100);
function stripHtml(s: string) {
  return s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
function currentMonthKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
}

const ROUTES = [
  { to: "/", label: "Inicio", icon: Home },
  { to: "/habitos", label: "Hábitos", icon: Flame },
  { to: "/ejercicio", label: "Ejercicio", icon: Dumbbell },
  { to: "/calendario", label: "Calendario", icon: Calendar },
  { to: "/metas", label: "Metas", icon: Target },
  { to: "/ministerio", label: "Ministerio", icon: Heart },
  { to: "/logros", label: "Logros", icon: Trophy },
  { to: "/ajustes", label: "Ajustes", icon: Settings },
] as const;

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const navigate = useNavigate();
  const fetchHabits = useServerFn(listHabits);
  const fetchGoals = useServerFn(listGoals);
  const fetchEvents = useServerFn(listEvents);
  const fetchRoutines = useServerFn(listRoutines);
  const fetchMinistry = useServerFn(listMinistry);
  const fetchNotes = useServerFn(listNotes);
  const fetchTx = useServerFn(listTransactions);
  const fetchDisciples = useServerFn(listDisciples);

  const habits = useQuery({ queryKey: ["habits"], queryFn: () => fetchHabits(), enabled: open });
  const goals = useQuery({ queryKey: ["goals"], queryFn: () => fetchGoals(), enabled: open });
  const events = useQuery({ queryKey: ["events"], queryFn: () => fetchEvents(), enabled: open });
  const routines = useQuery({ queryKey: ["routines"], queryFn: () => fetchRoutines(), enabled: open });
  const ministry = useQuery({ queryKey: ["ministry"], queryFn: () => fetchMinistry(), enabled: open });
  const notes = useQuery({ queryKey: ["notes"], queryFn: () => fetchNotes(), enabled: open });
  const disciples = useQuery({ queryKey: ["disciples"], queryFn: () => fetchDisciples(), enabled: open });
  const monthKey = currentMonthKey();
  const txs = useQuery({
    queryKey: ["finance", "tx", monthKey],
    queryFn: () => fetchTx({ data: { month: monthKey } }),
    enabled: open,
  });

  // Cmd/Ctrl + K shortcut
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  function go(to: string) { onOpenChange(false); navigate({ to }); }

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Buscar en tu vida…" />
      <CommandList>
        <CommandEmpty>Nada encontrado.</CommandEmpty>

        <CommandGroup heading="Crear">
          <CommandItem onSelect={() => go("/habitos")}><Plus className="mr-2 h-4 w-4" /> Nuevo hábito</CommandItem>
          <CommandItem onSelect={() => go("/metas")}><Plus className="mr-2 h-4 w-4" /> Nueva meta</CommandItem>
          <CommandItem onSelect={() => go("/calendario")}><Plus className="mr-2 h-4 w-4" /> Nuevo evento</CommandItem>
          <CommandItem onSelect={() => go("/ejercicio")}><Plus className="mr-2 h-4 w-4" /> Nueva rutina</CommandItem>
        </CommandGroup>

        <CommandGroup heading="Ir a">
          {ROUTES.map((r) => (
            <CommandItem key={r.to} onSelect={() => go(r.to)}>
              <r.icon className="mr-2 h-4 w-4" /> {r.label}
            </CommandItem>
          ))}
        </CommandGroup>

        {(habits.data ?? []).length > 0 && (
          <CommandGroup heading="Hábitos">
            {(habits.data ?? []).map((h: any) => (
              <CommandItem key={h.id} value={`habito ${h.name}`} onSelect={() => go("/habitos")}>
                <span className="mr-2 text-base">{h.emoji ?? "🔥"}</span>{h.name}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {(goals.data ?? []).length > 0 && (
          <CommandGroup heading="Metas">
            {(goals.data ?? []).map((g: any) => (
              <CommandItem key={g.id} value={`meta ${g.title}`} onSelect={() => go("/metas")}>
                <Target className="mr-2 h-4 w-4" />{g.title}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {(events.data ?? []).length > 0 && (
          <CommandGroup heading="Eventos">
            {(events.data ?? []).slice(0, 8).map((e: any) => (
              <CommandItem key={e.id} value={`evento ${e.title}`} onSelect={() => go(`/calendario?eventId=${e.id}`)}>
                <Calendar className="mr-2 h-4 w-4" />{e.title}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {(routines.data ?? []).length > 0 && (
          <CommandGroup heading="Rutinas">
            {(routines.data ?? []).map((r: any) => (
              <CommandItem key={r.id} value={`rutina ${r.name}`} onSelect={() => go("/ejercicio")}>
                <Dumbbell className="mr-2 h-4 w-4" />{r.name}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {(ministry.data ?? []).length > 0 && (
          <CommandGroup heading="Ministerio">
            {(ministry.data ?? []).slice(0, 8).map((m: any) => (
              <CommandItem key={m.id} value={`ministerio ${m.title}`} onSelect={() => go("/ministerio")}>
                <Heart className="mr-2 h-4 w-4" />{m.title}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {(disciples.data ?? []).length > 0 && (
          <CommandGroup heading="Discípulos">
            {(disciples.data ?? []).map((d: any) => (
              <CommandItem key={d.id} value={`discipulo ${d.name}`} onSelect={() => go("/ministerio")}>
                <Heart className="mr-2 h-4 w-4" />{d.name}
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {(notes.data ?? []).length > 0 && (
          <CommandGroup heading="Notas">
            {(notes.data ?? []).slice(0, 8).map((n: any) => {
              const preview = n.title || stripHtml(n.body ?? "").slice(0, 60) || "Sin título";
              const searchable = `nota ${n.title ?? ""} ${stripHtml(n.body ?? "")}`;
              return (
                <CommandItem key={n.id} value={searchable} onSelect={() => go("/notas")}>
                  <StickyNote className="mr-2 h-4 w-4" />
                  <span className="truncate">{preview}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
        )}

        {(txs.data ?? []).length > 0 && (
          <CommandGroup heading="Gastos">
            {(txs.data ?? []).slice(0, 10).map((t: any) => {
              const label = t.note?.trim() || (t.kind === "income" ? "Ingreso" : "Gasto");
              const searchable = `gasto ${t.note ?? ""} ${fmtCents(t.amount_cents)}`;
              return (
                <CommandItem key={t.id} value={searchable} onSelect={() => go("/economia")}>
                  <Wallet className="mr-2 h-4 w-4" />
                  <span className="truncate">{label}</span>
                  <span className="ml-auto text-xs tabular-nums text-muted-foreground">
                    {fmtCents(t.amount_cents)}
                  </span>
                </CommandItem>
              );
            })}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}

export function CommandPaletteTrigger({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label="Buscar"
      className="grid h-10 w-10 place-items-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
    >
      <Search className="h-4 w-4" strokeWidth={1.8} />
    </button>
  );
}