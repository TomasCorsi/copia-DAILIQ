import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Trash2, Play, Pencil, X, Flame, ChevronRight, Trophy } from "lucide-react";
import { listRoutines, upsertRoutine, deleteRoutine, listWorkouts, updateWorkout, deleteWorkout } from "@/lib/data.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MuscleAvatar, type MuscleGroup } from "@/components/MuscleAvatar";
import { ExerciseLibraryPicker, type PickedExercise } from "@/components/exercise/ExerciseLibraryPicker";
import { MUSCLE_LABEL, EQUIPMENT_LABEL, type LibraryMuscle, type LibraryEquipment } from "@/lib/exercise-library";
import { tempId } from "@/lib/optimistic";
import { toast } from "sonner";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/components/ConfirmDialog";

export const Route = createFileRoute("/_authenticated/ejercicio")({
  head: () => ({
    meta: [
      { title: "Ejercicio — DAILYQ" },
      { name: "description", content: "Armá rutinas de entrenamiento, registrá series y seguí tu progreso en el gimnasio." },
      { property: "og:title", content: "Ejercicio — DAILYQ" },
      { property: "og:description", content: "Armá rutinas de entrenamiento, registrá series y seguí tu progreso en el gimnasio." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://our-life-nest.lovable.app/ejercicio" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Ejercicio — DAILYQ" },
      { name: "twitter:description", content: "Armá rutinas de entrenamiento, registrá series y seguí tu progreso en el gimnasio." },
    ],
    links: [{ rel: "canonical", href: "https://our-life-nest.lovable.app/ejercicio" }],
  }),
  component: ExercisePage,
  loader: ({ context }) => {
    const qc = context.queryClient;
    qc.prefetchQuery({ queryKey: ["routines"], queryFn: () => listRoutines(), staleTime: 5 * 60_000 });
    qc.prefetchQuery({ queryKey: ["workouts"], queryFn: () => listWorkouts(), staleTime: 60_000 });
  },
});

const DAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const DAYS_FULL = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

function ExercisePage() {
  const fetchRoutines = useServerFn(listRoutines);
  const fetchWorkouts = useServerFn(listWorkouts);
  const routines = useQuery({ queryKey: ["routines"], queryFn: () => fetchRoutines() });
  const workouts = useQuery({ queryKey: ["workouts"], queryFn: () => fetchWorkouts() });
  const today = new Date().getDay();
  const [day, setDay] = useState(today);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);

  const dayRoutines = useMemo(
    () => (routines.data ?? []).filter((r: any) => r.day_of_week === day),
    [routines.data, day],
  );
  const otherRoutines = useMemo(
    () => (routines.data ?? []).filter((r: any) => r.day_of_week !== day),
    [routines.data, day],
  );

  return (
    <div className="stagger-in space-y-6">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold sm:text-3xl">Ejercicio</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">Entrená con foco · grupos musculares y descanso</p>
        </div>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null); }}>
          <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4" /> Rutina</Button></DialogTrigger>
          <RoutineDialog key={editing?.id ?? "new"} routine={editing} defaultDay={day} onDone={() => { setOpen(false); setEditing(null); }} />
        </Dialog>
      </header>

      {/* Day selector */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {DAYS.map((d, i) => {
          const active = i === day;
          const isToday = i === today;
          return (
            <button
              key={i}
              onClick={() => setDay(i)}
              className={cn(
                "flex min-w-[56px] flex-col items-center rounded-2xl border px-3 py-2.5 transition",
                active
                  ? "border-accent bg-accent text-accent-foreground"
                  : "border-border bg-card text-foreground hover:border-accent/40",
              )}
            >
              <span className="text-[10px] font-medium uppercase tracking-wider opacity-80">{d}</span>
              <span className={cn("mt-1 text-lg font-bold", isToday && !active && "text-accent")}>{d[0]}</span>
            </button>
          );
        })}
      </div>

      <Tabs defaultValue="hoy">
        <TabsList className="w-full">
          <TabsTrigger value="hoy" className="flex-1">{day === today ? "Hoy" : DAYS_FULL[day]}</TabsTrigger>
          <TabsTrigger value="todas" className="flex-1">Todas</TabsTrigger>
          <TabsTrigger value="historial" className="flex-1">Historial</TabsTrigger>
        </TabsList>

        <TabsContent value="hoy" className="mt-4 space-y-3">
          {dayRoutines.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-8 text-center">
              <Flame className="mx-auto h-8 w-8 text-muted-foreground/60" />
              <p className="mt-3 text-sm text-muted-foreground">
                No tenés rutina asignada para {DAYS_FULL[day]}.
              </p>
              <Button className="mt-4" size="sm" onClick={() => { setEditing(null); setOpen(true); }}>
                <Plus className="h-4 w-4" /> Crear rutina
              </Button>
            </div>
          ) : (
            dayRoutines.map((r: any) => <FeaturedRoutine key={r.id} routine={r} onEdit={() => { setEditing(r); setOpen(true); }} />)
          )}
        </TabsContent>

        <TabsContent value="todas" className="mt-4 space-y-3">
          {(routines.data ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">Aún no hay rutinas.</p>
          )}
          {[...dayRoutines, ...otherRoutines].map((r: any) => (
            <CompactRoutine key={r.id} routine={r} onEdit={() => { setEditing(r); setOpen(true); }} />
          ))}
        </TabsContent>

        <TabsContent value="historial" className="mt-4 space-y-2">
          {(workouts.data ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">Sin entrenamientos todavía.</p>
          )}
          {(() => {
            const all = workouts.data ?? [];
            // Compute PR per exercise across history (max weight)
            const prs = new Map<string, { weight: number; logId: string }>();
            [...all].sort((a, b) => new Date(a.performed_at).getTime() - new Date(b.performed_at).getTime()).forEach((w: any) => {
              (w.exercise_sets ?? []).forEach((s: any) => {
                if (s.weight == null) return;
                const prev = prs.get(s.exercise_name);
                if (!prev || s.weight > prev.weight) prs.set(s.exercise_name, { weight: s.weight, logId: w.id });
              });
            });
            return all.map((w: any) => {
              const sets = w.exercise_sets ?? [];
              const totalVolume = sets.reduce((acc: number, s: any) => acc + (Number(s.weight ?? 0) * Number(s.reps ?? 0)), 0);
              const newPRs = sets.filter((s: any) => {
                const pr = prs.get(s.exercise_name);
                return pr && pr.logId === w.id && pr.weight === s.weight;
              });
              const uniquePRs = Array.from(new Set<string>(newPRs.map((s: any) => s.exercise_name as string)));
              return (
                <WorkoutHistoryCard
                  key={w.id}
                  workout={w}
                  totalVolume={totalVolume}
                  uniquePRs={uniquePRs}
                />
              );
            });
          })()}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function WorkoutHistoryCard({ workout, totalVolume, uniquePRs }: { workout: any; totalVolume: number; uniquePRs: string[] }) {
  const [open, setOpen] = useState(false);
  const sets = workout.exercise_sets ?? [];
  const displayTitle = workout.title ?? workout.routines?.name ?? "Entrenamiento libre";
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full rounded-xl border border-border bg-card p-4 text-left transition hover:border-accent/40"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="truncate font-medium">{displayTitle}</p>
          <span className="shrink-0 text-xs text-muted-foreground">
            {format(new Date(workout.performed_at), "d MMM HH:mm", { locale: es })}
          </span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {sets.length > 0 && <span>{sets.length} sets</span>}
          {totalVolume > 0 && <span>· {Math.round(totalVolume)} kg vol.</span>}
          {uniquePRs.map((name) => (
            <span key={name} className="inline-flex items-center gap-1 rounded-full bg-yellow-500/15 px-2 py-0.5 text-[10px] font-semibold text-yellow-600 dark:text-yellow-400">
              <Trophy className="h-3 w-3" /> PR {name}
            </span>
          ))}
        </div>
        {workout.notes && <p className="mt-1 text-sm text-muted-foreground">{workout.notes}</p>}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        {open && <WorkoutEditDialog workout={workout} onDone={() => setOpen(false)} />}
      </Dialog>
    </>
  );
}

type EditSet = { exercise_name: string; reps: string; weight: string };

type EditGroup = { name: string; sets: { reps: string; weight: string }[] };

function WorkoutEditDialog({ workout, onDone }: { workout: any; onDone: () => void }) {
  const qc = useQueryClient();
  const update = useServerFn(updateWorkout);
  const del = useServerFn(deleteWorkout);
  const { confirm, dialog } = useConfirm();
  const fallbackTitle = workout.routines?.name ?? "";
  const [title, setTitle] = useState<string>(workout.title ?? fallbackTitle);
  const [groups, setGroups] = useState<EditGroup[]>(() => {
    const order: string[] = [];
    const map = new Map<string, { reps: string; weight: string }[]>();
    (workout.exercise_sets ?? [])
      .slice()
      .sort((a: any, b: any) => a.set_number - b.set_number)
      .forEach((s: any) => {
        if (!map.has(s.exercise_name)) {
          order.push(s.exercise_name);
          map.set(s.exercise_name, []);
        }
        map.get(s.exercise_name)!.push({
          reps: s.reps != null ? String(s.reps) : "",
          weight: s.weight != null ? String(s.weight) : "",
        });
      });
    return order.map((name) => ({ name, sets: map.get(name)! }));
  });
  const [notes, setNotes] = useState<string>(workout.notes ?? "");

  const saveMut = useMutation({
    mutationFn: () => {
      const payloadSets = groups
        .filter((g) => g.name.trim() && g.sets.length > 0)
        .flatMap((g) =>
          g.sets.map((s, idx) => ({
            exercise_name: g.name.trim(),
            set_number: idx + 1,
            reps: s.reps ? Number(s.reps) : null,
            weight: s.weight ? Number(s.weight) : null,
          })),
        );
      const cleanTitle = title.trim();
      const titleToSend = !cleanTitle || cleanTitle === fallbackTitle ? null : cleanTitle;
      return update({
        data: { id: workout.id, title: titleToSend, notes: notes || null, sets: payloadSets },
      });
    },
    onSuccess: (res) => {
      qc.setQueryData<any[]>(["workouts"], (old) =>
        (old ?? []).map((w) => (w.id === workout.id ? res : w)),
      );
      toast.success("Entrenamiento actualizado");
      onDone();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Error al guardar"),
  });

  const deleteMut = useMutation({
    mutationFn: () => del({ data: { id: workout.id } }),
    onMutate: async () => {
      const prev = qc.getQueryData<any[]>(["workouts"]);
      qc.setQueryData<any[]>(["workouts"], (old) => (old ?? []).filter((w) => w.id !== workout.id));
      return { prev };
    },
    onSuccess: () => {
      toast.success("Entrenamiento eliminado");
      onDone();
    },
    onError: (e, _v, ctx) => {
      if (ctx?.prev !== undefined) qc.setQueryData(["workouts"], ctx.prev);
      toast.error(e instanceof Error ? e.message : "Error al eliminar");
    },
  });

  function renameGroup(gi: number, name: string) {
    setGroups((gs) => gs.map((g, j) => (j === gi ? { ...g, name } : g)));
  }
  function removeGroup(gi: number) {
    setGroups((gs) => gs.filter((_, j) => j !== gi));
  }
  function addGroupFromLibrary(p: PickedExercise) {
    setGroups((gs) => [...gs, { name: p.name, sets: [{ reps: "", weight: "" }] }]);
  }
  const [workoutPickerOpen, setWorkoutPickerOpen] = useState(false);
  function updateSet(gi: number, si: number, patch: Partial<{ reps: string; weight: string }>) {
    setGroups((gs) =>
      gs.map((g, j) =>
        j === gi ? { ...g, sets: g.sets.map((s, k) => (k === si ? { ...s, ...patch } : s)) } : g,
      ),
    );
  }
  function removeSet(gi: number, si: number) {
    setGroups((gs) => gs.map((g, j) => (j === gi ? { ...g, sets: g.sets.filter((_, k) => k !== si) } : g)));
  }
  function addSet(gi: number) {
    setGroups((gs) => gs.map((g, j) => (j === gi ? { ...g, sets: [...g.sets, { reps: "", weight: "" }] } : g)));
  }

  return (
    <DialogContent
      className="max-w-lg overflow-y-auto"
      style={{
        maxHeight: "calc(100dvh - max(2rem, env(safe-area-inset-top)) - max(2rem, env(safe-area-inset-bottom)))",
        marginTop: "max(0px, env(safe-area-inset-top))",
        marginBottom: "max(0px, env(safe-area-inset-bottom))",
      }}
    >
      <DialogHeader>
        <DialogTitle>Editar entrenamiento</DialogTitle>
      </DialogHeader>
      <div className="space-y-4">
        <div>
          <Label>Título</Label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nombre del entrenamiento" />
        </div>
        {groups.length === 0 && (
          <p className="text-sm text-muted-foreground">Sin ejercicios. Añadí uno abajo.</p>
        )}
        {groups.map((g, gi) => (
          <div key={gi} className="space-y-2 rounded-xl border border-border bg-muted/30 p-3">
            <div className="flex items-center gap-2">
              <Input
                value={g.name}
                onChange={(e) => renameGroup(gi, e.target.value)}
                placeholder="Ejercicio"
                className="h-9 font-semibold"
              />
              <Button
                size="icon"
                variant="ghost"
                className="h-9 w-9 shrink-0 text-muted-foreground hover:text-destructive"
                onClick={() => confirm({
                  description: `¿Eliminar el ejercicio "${g.name || `#${gi + 1}`}" y todas sus series?`,
                  onConfirm: () => removeGroup(gi),
                })}
                type="button"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
            <div className="grid grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_36px] items-center gap-2 px-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              <span>#</span><span>Kg</span><span>Reps</span><span></span>
            </div>
            {g.sets.map((s, si) => (
              <div key={si} className="grid grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_36px] items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-muted text-xs font-bold tabular-nums">{si + 1}</span>
                <Input inputMode="decimal" placeholder="0" value={s.weight} onChange={(e) => updateSet(gi, si, { weight: e.target.value })} className="h-9" />
                <Input inputMode="numeric" placeholder="0" value={s.reps} onChange={(e) => updateSet(gi, si, { reps: e.target.value })} className="h-9" />
                <Button size="icon" variant="ghost" className="h-9 w-9 text-muted-foreground hover:text-destructive" onClick={() => confirm({
                  description: `¿Eliminar la serie ${si + 1}?`,
                  onConfirm: () => removeSet(gi, si),
                })} type="button">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button type="button" variant="ghost" size="sm" onClick={() => addSet(gi)}>
              <Plus className="h-4 w-4" /> Añadir serie
            </Button>
          </div>
        ))}

        <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => setWorkoutPickerOpen(true)}>
          <Plus className="h-4 w-4" /> Añadir ejercicio
        </Button>
        <ExerciseLibraryPicker open={workoutPickerOpen} onOpenChange={setWorkoutPickerOpen} onPick={addGroupFromLibrary} />

        <div>
          <Label>Notas</Label>
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>
      <DialogFooter className="gap-2 sm:gap-2">
        <Button
          type="button"
          variant="ghost"
          className="text-destructive"
          onClick={() => confirm({
            description: "¿Eliminar este entrenamiento? Esta acción no se puede deshacer.",
            onConfirm: () => deleteMut.mutate(),
          })}
          disabled={deleteMut.isPending}
        >
          <Trash2 className="h-4 w-4" /> Eliminar
        </Button>
        <Button type="button" onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
          Guardar cambios
        </Button>
      </DialogFooter>
      {dialog}
    </DialogContent>
  );
}

function FeaturedRoutine({ routine, onEdit }: { routine: any; onEdit: () => void }) {
  const qc = useQueryClient();
  const del = useServerFn(deleteRoutine);
  const { confirm, dialog } = useConfirm();
  const muscles: MuscleGroup[] = useMemo(() => {
    const set = new Set<MuscleGroup>();
    (routine.routine_exercises ?? []).forEach((ex: any) => ex.muscle_group && set.add(ex.muscle_group));
    return Array.from(set);
  }, [routine]);
  const sorted = (routine.routine_exercises ?? []).sort((a: any, b: any) => a.order_index - b.order_index);

  return (
    <div
      className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm"
      style={{ background: `linear-gradient(135deg, ${routine.color ?? "#ef4444"}22, transparent 70%)` }}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 p-5 sm:grid-cols-[minmax(0,1fr)_200px]">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-accent">Rutina de hoy</p>
          <h3 className="mt-1 truncate text-xl font-bold sm:text-2xl">{routine.name}</h3>
          {routine.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{routine.description}</p>}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {muscles.length === 0 && <span className="text-xs text-muted-foreground">Sin grupos asignados</span>}
            {muscles.map((m) => (
              <span key={m} className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-medium text-accent capitalize">
                {m}
              </span>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/sesion/$routineId" params={{ routineId: routine.id }} className="inline-block">
              <Button size="lg" className="h-11 rounded-full px-5"><Play className="h-4 w-4" /> Empezar sesión</Button>
            </Link>
            <Button size="lg" variant="ghost" className="h-11 rounded-full" onClick={onEdit}>
              <Pencil className="h-4 w-4" />
            </Button>
            <Button size="lg" variant="ghost" className="h-11 rounded-full text-destructive" onClick={() => confirm({
              description: `¿Eliminar la rutina "${routine.name}"? Esta acción no se puede deshacer.`,
              onConfirm: () => {
                const prev = qc.getQueryData<any[]>(["routines"]);
                qc.setQueryData<any[]>(["routines"], (old = []) => old.filter((r: any) => r.id !== routine.id));
                del({ data: { id: routine.id } })
                  .catch(() => { if (prev) qc.setQueryData(["routines"], prev); toast.error("No se pudo eliminar la rutina"); });
              },
            })}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="hidden place-self-center sm:block">
          <MuscleAvatar highlighted={muscles} />
        </div>
      </div>

      {sorted.length > 0 && (
        <ul className="divide-y divide-border/60 border-t border-border/60 bg-background/30">
          {sorted.map((ex: any, i: number) => (
            <li key={ex.id} className="flex items-center gap-3 px-5 py-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-muted text-[11px] font-bold text-muted-foreground">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{ex.name}</p>
                {ex.muscle_group && <p className="text-[11px] text-muted-foreground capitalize">{ex.muscle_group}</p>}
              </div>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {ex.target_sets ?? "-"} × {ex.target_reps ?? "-"}
              </span>
            </li>
          ))}
        </ul>
      )}
      {dialog}
    </div>
  );
}

function CompactRoutine({ routine, onEdit }: { routine: any; onEdit: () => void }) {
  const qc = useQueryClient();
  const del = useServerFn(deleteRoutine);
  const { confirm, dialog } = useConfirm();
  const muscles = new Set<string>();
  (routine.routine_exercises ?? []).forEach((ex: any) => ex.muscle_group && muscles.add(ex.muscle_group));
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-card p-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: routine.color ?? "#ef4444" }} />
          <p className="truncate font-medium">{routine.name}</p>
          {routine.day_of_week !== null && (
            <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {DAYS[routine.day_of_week]}
            </span>
          )}
        </div>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {routine.routine_exercises?.length ?? 0} ejercicios · {Array.from(muscles).join(", ") || "sin grupos"}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button size="icon" variant="ghost" onClick={onEdit}><Pencil className="h-4 w-4" /></Button>
        <Button
          size="icon"
          variant="ghost"
          className="text-destructive"
          onClick={() => confirm({
            description: `¿Eliminar la rutina "${routine.name}"? Esta acción no se puede deshacer.`,
            onConfirm: () => {
              const prev = qc.getQueryData<any[]>(["routines"]);
              qc.setQueryData<any[]>(["routines"], (old = []) => old.filter((r: any) => r.id !== routine.id));
              del({ data: { id: routine.id } })
                .catch(() => { if (prev) qc.setQueryData(["routines"], prev); toast.error("No se pudo eliminar la rutina"); });
            },
          })}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
        <Link to="/sesion/$routineId" params={{ routineId: routine.id }}>
          <Button size="icon" variant="ghost"><ChevronRight className="h-5 w-5" /></Button>
        </Link>
      </div>
      {dialog}
    </div>
  );
}

type RoutineExRow = {
  exercise_id: string | null;
  name: string;
  muscle_group: string;
  equipment: string;
  target_sets: string;
  target_reps: string;
  rest_seconds: string;
};

function RoutineDialog({ routine, defaultDay, onDone }: { routine: any; defaultDay: number; onDone: () => void }) {
  const qc = useQueryClient();
  const save = useServerFn(upsertRoutine);
  const [name, setName] = useState(routine?.name ?? "");
  const [desc, setDesc] = useState(routine?.description ?? "");
  const [day, setDay] = useState<number | null>(routine?.day_of_week ?? defaultDay);
  const [color, setColor] = useState<string>(routine?.color ?? "#ef4444");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [exs, setExs] = useState<RoutineExRow[]>(
    routine?.routine_exercises?.sort((a: any, b: any) => a.order_index - b.order_index).map((e: any) => ({
      exercise_id: e.exercise_id ?? null,
      name: e.name,
      target_sets: String(e.target_sets ?? ""),
      target_reps: e.target_reps ?? "",
      muscle_group: e.muscle_group ?? "",
      equipment: e.equipment ?? "",
      rest_seconds: String(e.rest_seconds ?? 90),
    })) ?? [],
  );

  function addFromLibrary(p: PickedExercise) {
    setExs((cur) => [
      ...cur,
      {
        exercise_id: p.exercise_id,
        name: p.name,
        muscle_group: p.muscle_group ?? "",
        equipment: p.equipment ?? "",
        target_sets: "",
        target_reps: "",
        rest_seconds: "90",
      },
    ]);
  }

  function patchEx(i: number, patch: Partial<RoutineExRow>) {
    setExs((cur) => cur.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const exercises = exs.filter((x) => x.name.trim()).map((x, idx) => ({
      exercise_id: x.exercise_id ?? null,
      name: x.name,
      target_sets: x.target_sets ? Number(x.target_sets) : null,
      target_reps: x.target_reps || null,
      muscle_group: x.muscle_group || null,
      equipment: x.equipment || null,
      rest_seconds: x.rest_seconds ? Number(x.rest_seconds) : 90,
      order_index: idx,
    }));
    const prev = qc.getQueryData<any[]>(["routines"]);
    const newId = routine?.id ?? tempId();
    const optimistic = {
      id: newId,
      name,
      description: desc || null,
      day_of_week: day,
      color,
      routine_exercises: exercises.map((e, i) => ({ id: `${newId}-ex-${i}`, ...e })),
    };
    qc.setQueryData<any[]>(["routines"], (old = []) => {
      if (routine?.id) return old.map((r: any) => (r.id === routine.id ? { ...r, ...optimistic } : r));
      return [...old, optimistic];
    });
    onDone();
    save({ data: { id: routine?.id, name, description: desc || null, day_of_week: day, color, exercises } })
      .then((row: any) => {
        if (!row?.id) return;
        qc.setQueryData<any[]>(["routines"], (old = []) =>
          old.map((r: any) => (r.id === newId ? { ...r, ...row } : r)),
        );
      })
      .catch(() => {
        if (prev) qc.setQueryData(["routines"], prev);
        toast.error("No se pudo guardar la rutina");
      });
  }

  return (
    <>
    <DialogContent
      className="max-w-lg overflow-y-auto"
      style={{
        maxHeight: "calc(100dvh - max(2rem, env(safe-area-inset-top)) - max(2rem, env(safe-area-inset-bottom)))",
        marginTop: "max(0px, env(safe-area-inset-top))",
        marginBottom: "max(0px, env(safe-area-inset-bottom))",
      }}
    >
      <DialogHeader><DialogTitle>{routine ? "Editar rutina" : "Nueva rutina"}</DialogTitle></DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <div className="col-span-2"><Label>Nombre</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div>
            <Label>Día</Label>
            <Select value={day === null ? "none" : String(day)} onValueChange={(v) => setDay(v === "none" ? null : Number(v))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sin día fijo</SelectItem>
                {DAYS_FULL.map((d, i) => <SelectItem key={i} value={String(i)}>{d}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Color</Label>
            <Input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 p-1" />
          </div>
        </div>
        <div><Label>Descripción</Label><Textarea rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} /></div>

        <div>
          <Label>Ejercicios</Label>
          <div className="space-y-2">
            {exs.length === 0 && (
              <p className="rounded-xl border border-dashed border-border bg-muted/20 p-3 text-center text-xs text-muted-foreground">
                Aún no agregaste ejercicios. Tocá "Añadir ejercicio" para abrir la biblioteca.
              </p>
            )}
            {exs.map((ex, i) => (
              <div key={i} className="space-y-2 rounded-xl border border-border bg-muted/30 p-3">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{ex.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {ex.muscle_group ? (MUSCLE_LABEL[ex.muscle_group as LibraryMuscle] ?? ex.muscle_group) : "Sin grupo"}
                      {" · "}
                      {ex.equipment ? (EQUIPMENT_LABEL[ex.equipment as LibraryEquipment] ?? ex.equipment) : "Sin equipo"}
                      {!ex.exercise_id && <span className="ml-2 rounded-full bg-muted px-1.5 py-0.5 text-[10px]">Personalizado</span>}
                    </p>
                  </div>
                  <Button type="button" size="icon" variant="ghost" onClick={() => setExs(exs.filter((_, j) => j !== i))}><X className="h-4 w-4" /></Button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <Input placeholder="Sets" inputMode="numeric" value={ex.target_sets} onChange={(e) => patchEx(i, { target_sets: e.target.value })} />
                  <Input placeholder="Reps" value={ex.target_reps} onChange={(e) => patchEx(i, { target_reps: e.target.value })} />
                  <Input placeholder="Desc(s)" inputMode="numeric" value={ex.rest_seconds} onChange={(e) => patchEx(i, { rest_seconds: e.target.value })} />
                </div>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => setPickerOpen(true)}>
              <Plus className="h-4 w-4" /> Añadir ejercicio
            </Button>
          </div>
        </div>
        <DialogFooter><Button type="submit">Guardar rutina</Button></DialogFooter>
      </form>
    </DialogContent>
    <ExerciseLibraryPicker open={pickerOpen} onOpenChange={setPickerOpen} onPick={addFromLibrary} />
    </>
  );
}
