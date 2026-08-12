import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, ChevronLeft, ChevronRight, X, Trophy, Trash2 } from "lucide-react";
import { getRoutine, logWorkout, getLastRoutineSets } from "@/lib/data.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { MuscleAvatar, type MuscleGroup } from "@/components/MuscleAvatar";
import { RestTimer } from "@/components/RestTimer";
import { celebrate } from "@/lib/celebrate";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/components/ConfirmDialog";

export const Route = createFileRoute("/_authenticated/sesion/$routineId")({ component: SessionPage });

type SetEntry = { reps: string; weight: string; done: boolean };

const STORAGE_PREFIX = "session:";
const STORAGE_VERSION = 1;

type Draft = { v: number; sets: Record<string, SetEntry[]>; idx: number; updatedAt: number };

function readDraft(routineId: string): Draft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + routineId);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Draft;
    if (parsed?.v !== STORAGE_VERSION) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeDraft(routineId: string, draft: Draft) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_PREFIX + routineId, JSON.stringify(draft));
  } catch {}
}

function clearDraft(routineId: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_PREFIX + routineId);
  } catch {}
}

function SessionPage() {
  const { routineId } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fetchRoutine = useServerFn(getRoutine);
  const log = useServerFn(logWorkout);
  const fetchLast = useServerFn(getLastRoutineSets);
  const { confirm, dialog } = useConfirm();
  const { data: routine } = useQuery({
    queryKey: ["routine", routineId],
    queryFn: () => fetchRoutine({ data: { id: routineId } }),
  });
  const { data: last } = useQuery({
    queryKey: ["routine-last", routineId],
    queryFn: () => fetchLast({ data: { routine_id: routineId } }),
  });

  const exercises = useMemo(
    () => (routine?.routine_exercises ?? []).slice().sort((a: any, b: any) => a.order_index - b.order_index),
    [routine],
  );

  const initialDraft = useMemo(() => readDraft(routineId), [routineId]);
  const [idx, setIdx] = useState(initialDraft?.idx ?? 0);
  const [sets, setSets] = useState<Record<string, SetEntry[]>>(initialDraft?.sets ?? {});
  const [showTimer, setShowTimer] = useState(false);
  const restoredRef = useRef(false);

  useEffect(() => {
    if (restoredRef.current) return;
    if (initialDraft && Object.keys(initialDraft.sets ?? {}).length > 0) {
      restoredRef.current = true;
      toast.success("Sesión anterior restaurada", {
        action: {
          label: "Descartar",
          onClick: () => {
            clearDraft(routineId);
            setSets({});
            setIdx(0);
          },
        },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routineId]);

  const hasProgress = useMemo(
    () => Object.values(sets).some((arr) => arr.some((s) => s.done || s.reps || s.weight)),
    [sets],
  );

  useEffect(() => {
    if (!hasProgress) {
      clearDraft(routineId);
      return;
    }
    writeDraft(routineId, { v: STORAGE_VERSION, sets, idx, updatedAt: Date.now() });
  }, [sets, idx, hasProgress, routineId]);

  useEffect(() => {
    if (!hasProgress) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasProgress]);

  const finishMut = useMutation({
    mutationFn: (payload: { sets: { exercise_name: string; set_number: number; reps: number | null; weight: number | null }[] }) =>
      log({ data: { routine_id: routineId, completed: true, sets: payload.sets, notes: null } }),
    onMutate: async (payload) => {
      const prev = qc.getQueryData<any[]>(["workouts"]);
      const tempId = `temp-${Date.now()}`;
      const tempLog = {
        id: tempId,
        routine_id: routineId,
        notes: null,
        completed: true,
        performed_at: new Date().toISOString(),
        routines: { name: routine?.name ?? "" },
        exercise_sets: payload.sets.map((s, i) => ({ id: `${tempId}-${i}`, ...s })),
      };
      qc.setQueryData<any[]>(["workouts"], (old) => [tempLog, ...(old ?? [])]);
      return { prev, tempId };
    },
    onSuccess: (res, _vars, ctx) => {
      qc.setQueryData<any[]>(["workouts"], (old) =>
        (old ?? []).map((w) => (w.id === ctx?.tempId ? { ...res, routines: { name: routine?.name ?? "" } } : w)),
      );
      celebrate({ unlocked: res.unlocked, xpGained: res.xpGained });
      qc.invalidateQueries({ queryKey: ["user_stats"] });
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev !== undefined) qc.setQueryData(["workouts"], ctx.prev);
      else qc.invalidateQueries({ queryKey: ["workouts"] });
      toast.error(err instanceof Error ? err.message : "No se pudo guardar el entrenamiento");
    },
  });

  if (!routine) {
    return <div className="grid min-h-[60vh] place-items-center text-sm text-muted-foreground">Cargando…</div>;
  }
  if (exercises.length === 0) {
    return (
      <div className="space-y-4 text-center">
        <h1 className="text-xl font-semibold">{routine.name}</h1>
        <p className="text-sm text-muted-foreground">Esta rutina aún no tiene ejercicios.</p>
        <Button onClick={() => navigate({ to: "/ejercicio" })}>Volver</Button>
      </div>
    );
  }

  const current = exercises[idx];
  const targetSets = current.target_sets ?? 3;
  const restSeconds = current.rest_seconds ?? 90;
  const lastSets = (last?.byExercise as Record<string, { set_number: number; reps: number | null; weight: number | null }[]> | undefined)?.[current.name] ?? [];
  const list: SetEntry[] =
    sets[current.id] ??
    (lastSets.length > 0
      ? lastSets.map((s) => ({
          reps: s.reps != null ? String(s.reps) : (current.target_reps ?? ""),
          weight: s.weight != null ? String(s.weight) : "",
          done: false,
        }))
      : Array.from({ length: targetSets }, () => ({ reps: current.target_reps ?? "", weight: "", done: false })));

  function updateSet(i: number, patch: Partial<SetEntry>) {
    const next = list.map((s, j) => (j === i ? { ...s, ...patch } : s));
    setSets({ ...sets, [current.id]: next });
  }
  function removeSet(i: number) {
    setSets({ ...sets, [current.id]: list.filter((_, j) => j !== i) });
  }
  function markDone(i: number) {
    updateSet(i, { done: true });
    setShowTimer(true);
  }
  function next() {
    setShowTimer(false);
    if (idx < exercises.length - 1) setIdx(idx + 1);
  }
  function prev() {
    setShowTimer(false);
    if (idx > 0) setIdx(idx - 1);
  }

  function finish() {
    const payload: { exercise_name: string; set_number: number; reps: number | null; weight: number | null }[] = [];
    for (const ex of exercises) {
      const arr = sets[ex.id] ?? [];
      arr.forEach((s, i) => {
        const hasData = s.done || s.reps || s.weight;
        if (!hasData) return;
        payload.push({
          exercise_name: ex.name,
          set_number: i + 1,
          reps: s.reps ? Number(s.reps) : null,
          weight: s.weight ? Number(s.weight) : null,
        });
      });
    }
    if (payload.length === 0 && !window.confirm("¿Terminar sin registrar series?")) return;
    toast.success("¡Entrenamiento guardado!");
    finishMut.mutate({ sets: payload });
    clearDraft(routineId);
    navigate({ to: "/ejercicio" });
  }

  const totalSets = exercises.reduce((acc: number, ex: any) => acc + (ex.target_sets ?? 3), 0);
  const doneSets = Object.values(sets).reduce((acc, arr) => acc + arr.filter((s) => s.done).length, 0);
  const pct = totalSets > 0 ? (doneSets / totalSets) * 100 : 0;
  const muscle = current.muscle_group as MuscleGroup | null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
        <Button size="icon" variant="ghost" onClick={() => navigate({ to: "/ejercicio" })}>
          <X className="h-5 w-5" />
        </Button>
        <div className="min-w-0">
          <p className="truncate text-xs uppercase tracking-widest text-muted-foreground">{routine.name}</p>
          <p className="text-sm font-medium">Ejercicio {idx + 1} / {exercises.length}</p>
        </div>
        <Button size="sm" onClick={finish}>
          <Trophy className="h-4 w-4" /> Terminar
        </Button>
      </div>
      <Progress value={pct} className="h-2" />

      {/* Current exercise */}
      <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-accent">{muscle ?? "Ejercicio"}</p>
            <h2 className="mt-1 truncate text-2xl font-bold">{current.name}</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Objetivo: {targetSets} × {current.target_reps ?? "—"} · descanso {restSeconds}s
            </p>
            {lastSets.length > 0 && (
              <p className="mt-1 text-xs font-medium text-accent">
                Última vez: {lastSets.map((s) => `${s.weight ?? "—"}kg × ${s.reps ?? "—"}`).join(" · ")}
              </p>
            )}
          </div>
          <div className="w-20 shrink-0 sm:w-28">
            <MuscleAvatar highlighted={muscle ? [muscle] : []} />
          </div>
        </div>

        {/* Sets logger */}
        <div className="mt-4 space-y-2">
          <div className="grid grid-cols-[36px_minmax(0,1fr)_minmax(0,1fr)_44px] items-center gap-2 px-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            <span>Set</span><span>Kg</span><span>Reps</span><span></span>
          </div>
          {list.map((s, i) => (
            <div
              key={i}
              className={cn(
                "grid grid-cols-[32px_minmax(0,1fr)_minmax(0,1fr)_40px_36px] items-center gap-2 rounded-xl border bg-background/50 p-2 transition",
                s.done ? "border-accent/50 bg-accent/5" : "border-border",
              )}
            >
              <span className="grid h-7 w-7 place-items-center rounded-full bg-muted text-xs font-bold tabular-nums">{i + 1}</span>
              <Input inputMode="decimal" placeholder="0" value={s.weight} onChange={(e) => updateSet(i, { weight: e.target.value })} className="h-10" />
              <Input inputMode="numeric" placeholder={current.target_reps ?? "0"} value={s.reps} onChange={(e) => updateSet(i, { reps: e.target.value })} className="h-10" />
              <Button
                size="icon"
                variant={s.done ? "default" : "outline"}
                className="h-10 w-10 shrink-0"
                onClick={() => (s.done ? updateSet(i, { done: false }) : markDone(i))}
              >
                <Check className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-9 w-9 shrink-0 text-muted-foreground hover:text-destructive"
                onClick={() => confirm({
                  description: `¿Eliminar la serie ${i + 1}?`,
                  onConfirm: () => removeSet(i),
                })}
                aria-label="Eliminar serie"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSets({ ...sets, [current.id]: [...list, { reps: current.target_reps ?? "", weight: "", done: false }] })}
          >
            + Añadir set
          </Button>
        </div>
      </div>

      {/* Rest timer */}
      {showTimer && (
        <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
          <RestTimer seconds={restSeconds} onDone={() => { try { navigator.vibrate?.(200); } catch {} }} />
          <Button className="mt-3 w-full" variant="outline" onClick={() => setShowTimer(false)}>
            Saltar descanso
          </Button>
        </div>
      )}

      {/* Nav */}
      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" onClick={prev} disabled={idx === 0}><ChevronLeft className="h-4 w-4" /> Anterior</Button>
        {idx < exercises.length - 1 ? (
          <Button onClick={next}>Siguiente <ChevronRight className="h-4 w-4" /></Button>
        ) : (
          <Button onClick={finish}><Trophy className="h-4 w-4" /> Terminar sesión</Button>
        )}
      </div>
      {dialog}
    </div>
  );
}
