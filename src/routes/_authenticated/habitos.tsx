import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useUIState } from "@/lib/ui-state";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useOptimisticMutation, tempId } from "@/lib/optimistic";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Trash2, Pencil, Flame, Bell, Users, Grid3x3, CalendarDays, CalendarRange, ChevronLeft, ChevronRight } from "lucide-react";
import { listHabits, upsertHabit, deleteHabit, toggleHabitLog } from "@/lib/habits.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { celebrate } from "@/lib/celebrate";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isToday, isFuture, subDays, startOfWeek, endOfWeek, addWeeks, addMonths, isSameMonth } from "date-fns";
import { es } from "date-fns/locale";
import { useConfirm } from "@/components/ConfirmDialog";
import { ShareWithPartnerToggle } from "@/components/couple/ShareWithPartnerToggle";
import { useAuth } from "@/hooks/useAuth";
import { useCouple } from "@/hooks/useCouple";

export const Route = createFileRoute("/_authenticated/habitos")({
  head: () => ({
    meta: [
      { title: "Hábitos — DAILYQ" },
      { name: "description", content: "Creá hábitos diarios o semanales, marcá tu progreso y sostené tu racha día a día." },
      { property: "og:title", content: "Hábitos — DAILYQ" },
      { property: "og:description", content: "Creá hábitos diarios o semanales, marcá tu progreso y sostené tu racha día a día." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://our-life-nest.lovable.app/habitos" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Hábitos — DAILYQ" },
      { name: "twitter:description", content: "Creá hábitos diarios o semanales, marcá tu progreso y sostené tu racha día a día." },
    ],
    links: [{ rel: "canonical", href: "https://our-life-nest.lovable.app/habitos" }],
  }),
  component: HabitsPage,
  loader: ({ context }) => {
    context.queryClient.prefetchQuery({
      queryKey: ["habits"],
      queryFn: () => listHabits(),
      staleTime: 60_000,
    });
  },
});

function HabitsPage() {
  const fetchHabits = useServerFn(listHabits);
  const habits = useQuery({ queryKey: ["habits"], queryFn: () => fetchHabits() });
  const { user } = useAuth();
  const myId = user?.id;
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [cursorISO, setCursorISO] = useUIState<string>(
    "habitos.cursorISO",
    () => new Date().toISOString(),
  );
  const cursor = new Date(cursorISO);
  const setCursor = (d: Date | ((p: Date) => Date)) =>
    setCursorISO((prev) => {
      const next = typeof d === "function" ? (d as any)(new Date(prev)) : d;
      return next.toISOString();
    });
  const [view, setView] = useUIState<"week" | "month" | "heatmap">("habitos.view", "week");

  const days = useMemo(() => {
    if (view === "week") {
      const s = startOfWeek(cursor, { weekStartsOn: 1 });
      return eachDayOfInterval({ start: s, end: endOfWeek(cursor, { weekStartsOn: 1 }) });
    }
    const s = startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 });
    const e = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 });
    return eachDayOfInterval({ start: s, end: e });
  }, [cursor, view]);

  function navigate(dir: -1 | 1) {
    if (view === "week") setCursor((c) => addWeeks(c, dir));
    else setCursor((c) => addMonths(c, dir));
  }

  const headerLabel = view === "week"
    ? `${format(days[0], "d MMM", { locale: es })} – ${format(days[days.length - 1], "d MMM yyyy", { locale: es })}`
    : format(cursor, "MMMM yyyy", { locale: es });

  function streak(logs: any[]): number {
    const dones = new Set(
      logs
        .filter((l) => l.status === "done" && (!myId || !l.created_by || l.created_by === myId))
        .map((l) => l.date),
    );
    let s = 0;
    const d = new Date();
    while (true) {
      const key = d.toISOString().slice(0, 10);
      if (!dones.has(key)) break;
      s++;
      d.setDate(d.getDate() - 1);
    }
    return s;
  }

  return (
    <div className="stagger-in space-y-6">
      <header className="space-y-3">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold">Hábitos</h1>
            <p className="mt-1 text-sm text-muted-foreground">No rompas la cadena 🔥</p>
          </div>
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null); }}>
            <DialogTrigger asChild><Button size="sm" className="shrink-0"><Plus className="h-4 w-4" /> Hábito</Button></DialogTrigger>
            <HabitDialog key={editing?.id ?? "new"} habit={editing} onDone={() => { setOpen(false); setEditing(null); }} />
          </Dialog>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border border-border p-0.5">
            <button onClick={() => setView("week")} className={cn("rounded-full px-2.5 py-1 text-xs font-medium", view === "week" && "bg-accent text-accent-foreground")} aria-label="Semana">
              <CalendarRange className="inline h-3.5 w-3.5" /> <span className="ml-1">Semana</span>
            </button>
            <button onClick={() => setView("month")} className={cn("rounded-full px-2.5 py-1 text-xs font-medium", view === "month" && "bg-accent text-accent-foreground")} aria-label="Mes">
              <Grid3x3 className="inline h-3.5 w-3.5" /> <span className="ml-1">Mes</span>
            </button>
            <button onClick={() => setView("heatmap")} className={cn("rounded-full px-2.5 py-1 text-xs font-medium", view === "heatmap" && "bg-accent text-accent-foreground")} aria-label="Heatmap">
              <CalendarDays className="inline h-3.5 w-3.5" />
            </button>
          </div>
          {view !== "heatmap" && (
            <div className="ml-auto flex items-center gap-1">
              <Button size="icon" variant="ghost" onClick={() => navigate(-1)}><ChevronLeft className="h-4 w-4" /></Button>
              <span className="min-w-[140px] text-center text-sm font-medium capitalize">{headerLabel}</span>
              <Button size="icon" variant="ghost" onClick={() => navigate(1)}><ChevronRight className="h-4 w-4" /></Button>
            </div>
          )}
        </div>
      </header>

      {view === "heatmap" ? (
        <div className="space-y-3">
          {(habits.data ?? []).map((h: any) => (
            <HabitHeatmap key={h.id} habit={h} />
          ))}
          {(habits.data ?? []).length === 0 && (
            <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
              Aún no hay hábitos.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {(habits.data ?? []).map((h: any) => (
            <HabitCard
              key={h.id}
              habit={h}
              days={days}
              view={view}
              cursor={cursor}
              streak={streak(h.habit_logs ?? [])}
              myId={myId}
              onEdit={() => { setEditing(h); setOpen(true); }}
            />
          ))}
          {(habits.data ?? []).length === 0 && (
            <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
              Aún no hay hábitos. Empezá creando uno: agua, gym, lectura, oración...
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function HabitCard({ habit, days, view, cursor, streak, myId, onEdit }: { habit: any; days: Date[]; view: "week" | "month"; cursor: Date; streak: number; myId?: string; onEdit: () => void }) {
  const qc = useQueryClient();
  const toggle = useServerFn(toggleHabitLog);
  const del = useServerFn(deleteHabit);
  const { confirm, dialog } = useConfirm();
  const { partner, me } = useCouple();
  const initialOf = (n?: string | null, fb = "?") => {
    const s = (n ?? "").trim();
    return s ? s[0]!.toUpperCase() : fb;
  };
  const myInitial = initialOf(me?.display_name, "Y");
  const partnerInitial = initialOf(partner?.display_name, "P");
  const myName = (me?.display_name ?? "Yo").split(" ")[0];
  const partnerName = (partner?.display_name ?? "Pareja").split(" ")[0];
  const myLogsByDate = new Map<string, string>();
  const partnerLogsByDate = new Map<string, string>();
  (habit.habit_logs ?? []).forEach((l: any) => {
    if (!myId || !l.created_by || l.created_by === myId) {
      myLogsByDate.set(l.date, l.status);
    } else {
      partnerLogsByDate.set(l.date, l.status);
    }
  });
  const showPartnerRow = !!habit.is_shared;

  const mutate = useOptimisticMutation<any>({
    mutationFn: toggle,
    queryKey: ["habits"],
    applyOptimistic: (old, vars: any) => {
      const { habit_id, date, status } = vars.data;
      return (old ?? []).map((h: any) => {
        if (h.id !== habit_id) return h;
        const logs = [...(h.habit_logs ?? [])];
        const idx = logs.findIndex(
          (l: any) => l.date === date && (!myId || !l.created_by || l.created_by === myId),
        );
        if (status === "none") {
          if (idx >= 0) logs.splice(idx, 1);
        } else if (idx >= 0) {
          logs[idx] = { ...logs[idx], status };
        } else {
          logs.push({ habit_id, date, status, created_by: myId });
        }
        return { ...h, habit_logs: logs };
      });
    },
    onSuccessSideEffect: (r: any) => { celebrate(r); },
    invalidateOnSuccess: [["stats"]],
    rollbackMessage: "No se pudo registrar el hábito",
  });

  function cycle(dateKey: string) {
    const cur = myLogsByDate.get(dateKey);
    const next = cur === "done" ? "failed" : cur === "failed" ? "none" : "done";
    mutate.mutate({ data: { habit_id: habit.id, date: dateKey, status: next } });
  }

  const DOW = ["L", "M", "X", "J", "V", "S", "D"];

  return (
    <div className="rounded-2xl border border-border bg-card p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="text-lg">{habit.emoji ?? "✅"}</span>
        <span className="truncate text-sm font-medium">{habit.name}</span>
        {habit.is_shared && (
          <span title="Compartido" className="inline-flex shrink-0 items-center rounded-full bg-accent/15 px-1.5 py-0.5 text-[9px] font-semibold text-accent">
            <Users className="h-2.5 w-2.5" />
          </span>
        )}
        {habit.reminder_time && (
          <span title={`Recordatorio ${habit.reminder_time}`} className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground">
            <Bell className="h-2.5 w-2.5" />{String(habit.reminder_time).slice(0, 5)}
          </span>
        )}
        <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-accent">
          <Flame className="h-3.5 w-3.5" /> {streak}
        </span>
        <button onClick={onEdit} title="Editar" className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted"><Pencil className="h-3.5 w-3.5" /></button>
        <button onClick={() => confirm({
          description: `¿Eliminar el hábito "${habit.name}"? Se perderán todos sus registros.`,
          onConfirm: () => {
            const prev = qc.getQueryData<any[]>(["habits"]);
            qc.setQueryData<any[]>(["habits"], (old = []) => old.filter((h: any) => h.id !== habit.id));
            del({ data: { id: habit.id } }).catch(() => {
              if (prev) qc.setQueryData(["habits"], prev);
              toast.error("No se pudo eliminar el hábito");
            });
          },
        })} title="Eliminar" className="shrink-0 rounded p-1 hover:bg-muted">
          <Trash2 className="h-3.5 w-3.5 text-destructive/70" />
        </button>
      </div>

      {showPartnerRow ? (
        <>
          <div className="grid grid-cols-[18px_repeat(7,minmax(0,1fr))] gap-1 text-center text-[10px] font-medium text-muted-foreground/70">
            <div />
            {DOW.map((d) => <div key={d}>{d}</div>)}
          </div>
          <div className="mt-1 grid grid-cols-[18px_repeat(7,minmax(0,1fr))] items-center gap-1">
            <div title={myName} className="text-center text-[11px] font-bold text-muted-foreground">{myInitial}</div>
            {days.map((d) => {
              const key = d.toISOString().slice(0, 10);
              const status = myLogsByDate.get(key);
              const future = isFuture(d) && !isToday(d);
              const dimmed = view === "month" && !isSameMonth(d, cursor);
              return (
                <button
                  key={key}
                  type="button"
                  disabled={future}
                  onClick={() => cycle(key)}
                  aria-label={`${myName} · ${habit.name} ${key}`}
                  className={cn(
                    "relative flex aspect-square w-full items-center justify-center rounded-md border text-[13px] font-bold transition active:scale-90",
                    future ? "cursor-not-allowed border-border/30 text-muted-foreground/40" :
                    status === "done" ? "border-transparent text-white shadow-sm" :
                    status === "failed" ? "border-transparent bg-destructive/80 text-white" :
                    "border-border/50 text-muted-foreground hover:border-foreground/30",
                    isToday(d) && !status && "ring-1 ring-accent",
                    dimmed && "opacity-40",
                  )}
                  style={status === "done" ? { backgroundColor: habit.color } : undefined}
                >
                  {status === "done" ? "✓" : status === "failed" ? "✗" : format(d, "d")}
                </button>
              );
            })}
          </div>
          <div className="mt-1 grid grid-cols-[18px_repeat(7,minmax(0,1fr))] items-center gap-1">
            <div title={`${partnerName} (solo lectura)`} className="text-center text-[11px] font-bold text-muted-foreground/60">{partnerInitial}</div>
            {days.map((d) => {
              const key = d.toISOString().slice(0, 10);
              const partnerStatus = partnerLogsByDate.get(key);
              const dimmed = view === "month" && !isSameMonth(d, cursor);
              return (
                <div
                  key={key}
                  aria-disabled
                  aria-label={`${partnerName} · ${habit.name} ${key}`}
                  title={`Marca de ${partnerName} (solo lectura)`}
                  className={cn(
                    "relative flex aspect-square w-full items-center justify-center rounded-md border border-dashed text-[13px] font-bold opacity-85",
                    partnerStatus === "done" ? "border-transparent text-white" :
                    partnerStatus === "failed" ? "border-transparent bg-destructive/60 text-white" :
                    "border-border/40 text-muted-foreground/50",
                    dimmed && "opacity-40",
                  )}
                  style={partnerStatus === "done" ? { backgroundColor: habit.color } : undefined}
                >
                  {partnerStatus === "done" ? "✓" : partnerStatus === "failed" ? "✗" : "·"}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <>
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-muted-foreground/70">
        {DOW.map((d) => <div key={d}>{d}</div>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {days.map((d) => {
          const key = d.toISOString().slice(0, 10);
          const status = myLogsByDate.get(key);
          const future = isFuture(d) && !isToday(d);
          const dimmed = view === "month" && !isSameMonth(d, cursor);
          return (
            <button
              key={key}
              disabled={future}
              onClick={() => cycle(key)}
              className={cn(
                "relative flex aspect-square w-full items-center justify-center rounded-md border text-[10px] font-medium transition active:scale-90",
                future ? "cursor-not-allowed border-border/30 text-muted-foreground/40" :
                status === "done" ? "border-transparent text-white shadow-sm" :
                status === "failed" ? "border-transparent bg-destructive/80 text-white" :
                "border-border/50 text-muted-foreground hover:border-foreground/30",
                isToday(d) && !status && "ring-1 ring-accent",
                dimmed && "opacity-40",
              )}
              style={status === "done" ? { backgroundColor: habit.color } : undefined}
              aria-label={`${habit.name} ${key}`}
            >
              {status === "done" ? "✓" : status === "failed" ? "✗" : format(d, "d")}
            </button>
          );
        })}
      </div>
      </>
      )}
      {dialog}
    </div>
  );
}

const PRESET_COLORS = ["#22c55e", "#ef4444", "#3b82f6", "#a855f7", "#f59e0b", "#ec4899", "#14b8a6", "#eab308"];
const PRESET_EMOJI = ["💪", "📖", "🧘", "💧", "🏃", "💼", "🙏", "⭐", "☕", "🚭", "🎯", "✍️"];

function HabitHeatmap({ habit }: { habit: any }) {
  const today = new Date();
  const cells = Array.from({ length: 119 }, (_, i) => subDays(today, 118 - i));
  const logs = new Map<string, string>();
  (habit.habit_logs ?? []).forEach((l: any) => logs.set(l.date, l.status));
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-2 flex items-center gap-2">
        <span className="text-lg">{habit.emoji ?? "✅"}</span>
        <span className="text-sm font-medium">{habit.name}</span>
        {habit.is_shared && <span className="rounded-full bg-accent/15 px-1.5 py-0.5 text-[9px] font-semibold text-accent">Compartido</span>}
        <span className="ml-auto text-[10px] uppercase tracking-wider text-muted-foreground">últimos 17 sem</span>
      </div>
      <div className="grid grid-flow-col grid-rows-7 gap-[3px]">
        {cells.map((d) => {
          const k = d.toISOString().slice(0, 10);
          const s = logs.get(k);
          return (
            <span
              key={k}
              title={`${k} · ${s ?? "—"}`}
              className="h-2.5 w-2.5 rounded-sm"
              style={{
                background: s === "done" ? habit.color : s === "failed" ? "hsl(var(--destructive) / 0.7)" : "hsl(var(--muted))",
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

function HabitDialog({ habit, onDone }: { habit: any; onDone: () => void }) {
  const qc = useQueryClient();
  const save = useServerFn(upsertHabit);
  const { user } = useAuth();
  const { partner } = useCouple();
  const myId = user?.id;
  const isPartnerCreated = !!habit?.id && habit?.created_by && myId && habit.created_by !== myId;
  const [name, setName] = useState(habit?.name ?? "");
  const [emoji, setEmoji] = useState(habit?.emoji ?? "💪");
  const [color, setColor] = useState(habit?.color ?? "#22c55e");
  const [reminder, setReminder] = useState<string>(habit?.reminder_time ? String(habit.reminder_time).slice(0, 5) : "");
  const [shared, setShared] = useState<boolean>(!!habit?.is_shared);

  const mutation = useMutation({
    mutationFn: save,
    onMutate: async (vars: any) => {
      await qc.cancelQueries({ queryKey: ["habits"] });
      const prev = qc.getQueryData<any[]>(["habits"]);
      const d = vars.data;
      const newId = d.id ?? tempId();
      qc.setQueryData<any[]>(["habits"], (old = []) => {
        if (d.id) return old.map((o) => (o.id === d.id ? { ...o, ...d } : o));
        return [...old, { ...d, id: newId, habit_logs: [] }];
      });
      return { prev, newId };
    },
    onError: (_e: unknown, _v: unknown, ctx: any) => { if (ctx?.prev) qc.setQueryData(["habits"], ctx.prev); toast.error("Error al guardar"); },
    onSuccess: (row: any, _v, ctx: any) => {
      if (!row?.id || !ctx?.newId) return;
      qc.setQueryData<any[]>(["habits"], (old = []) =>
        old.map((o) => (o.id === ctx.newId ? { ...o, ...row, habit_logs: o.habit_logs ?? [] } : o)),
      );
    },
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (mutation.isPending) return;
    mutation.mutate({ data: { id: habit?.id, name, emoji, color, frequency: "daily", order_index: habit?.order_index ?? 0, reminder_time: reminder || null, is_shared: shared } });
    toast.success("Guardado"); onDone();
  }

  return (
    <DialogContent>
      <DialogHeader><DialogTitle>{habit ? "Editar hábito" : "Nuevo hábito"}</DialogTitle></DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        {habit?.id && (
          <div className="rounded-full bg-muted px-3 py-1.5 text-xs text-muted-foreground">
            {isPartnerCreated
              ? <>💞 Compartido por <span className="font-medium">{partner?.display_name ?? "tu pareja"}</span></>
              : <>✨ Creado por vos</>}
          </div>
        )}
        <div><Label>Nombre</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>
        <div>
          <Label>Emoji</Label>
          <div className="mt-1 flex flex-wrap gap-1">
            {PRESET_EMOJI.map((e) => (
              <button key={e} type="button" onClick={() => setEmoji(e)}
                className={cn("h-9 w-9 rounded-md border text-lg", emoji === e ? "border-accent bg-accent/10" : "border-border")}>
                {e}
              </button>
            ))}
          </div>
        </div>
        <div>
          <Label>Color</Label>
          <div className="mt-1 flex gap-2">
            {PRESET_COLORS.map((c) => (
              <button key={c} type="button" onClick={() => setColor(c)}
                className={cn("h-8 w-8 rounded-full border-2", color === c ? "border-foreground" : "border-transparent")}
                style={{ backgroundColor: c }} aria-label={c} />
            ))}
          </div>
        </div>
        <div>
          <Label>Recordatorio</Label>
          <Input type="time" value={reminder} onChange={(e) => setReminder(e.target.value)} />
        </div>
        <ShareWithPartnerToggle section="goals" value={shared} onChange={setShared} />
        <DialogFooter><Button type="submit" disabled={mutation.isPending}>Guardar</Button></DialogFooter>
      </form>
    </DialogContent>
  );
}