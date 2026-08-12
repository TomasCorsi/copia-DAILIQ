import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { motion } from "framer-motion";
import { format, isFuture, startOfWeek, startOfMonth, isAfter } from "date-fns";
import { es } from "date-fns/locale";
import {
  Dumbbell, Heart, Calendar as CalendarIcon, Flame, Target, Trophy,
  FileText, Send, ArrowRight,
} from "lucide-react";
import { listEvents, listMinistry, listWorkouts } from "@/lib/data.functions";
import { listHabits } from "@/lib/habits.functions";
import { listGoals } from "@/lib/goals.functions";
import { getMyStats } from "@/lib/gamification.functions";
import { getTodayDevotionalServer } from "@/lib/devotional.functions";
import { getTodayMood } from "@/lib/mood.functions";
import { ScoreRing, type RingSegment } from "@/components/blob/ScoreRing";
import { IconChip } from "@/components/blob/IconChip";
import { AssistantBanner } from "@/components/blob/AssistantBanner";
import { BlobCard } from "@/components/blob/BlobCard";
import { PageTransition } from "@/components/blob/PageTransition";
import { BookOpen, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { MoodCheckInDialog } from "@/components/mood/MoodCheckInDialog";
import { MoodWeekCard } from "@/components/mood/MoodWeekCard";
import { TodaySummary } from "@/components/dashboard/TodaySummary";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Inicio — DAILYQ" },
      { name: "description", content: "Tu resumen del día: hábitos, próximos eventos, gastos y racha, todo en una sola pantalla." },
      { property: "og:title", content: "Inicio — DAILYQ" },
      { property: "og:description", content: "Tu resumen del día: hábitos, próximos eventos, gastos y racha, todo en una sola pantalla." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://our-life-nest.lovable.app/dashboard" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Inicio — DAILYQ" },
      { name: "twitter:description", content: "Tu resumen del día: hábitos, próximos eventos, gastos y racha, todo en una sola pantalla." },
    ],
    links: [{ rel: "canonical", href: "https://our-life-nest.lovable.app/dashboard" }],
  }),
  component: Dashboard,
  loader: ({ context }) => {
    const qc = context.queryClient;
    // Prefetch en paralelo todo lo que la vista pinta arriba del fold.
    qc.prefetchQuery({ queryKey: ["events"], queryFn: () => listEvents(), staleTime: 60_000 });
    qc.prefetchQuery({ queryKey: ["ministry"], queryFn: () => listMinistry(), staleTime: 60_000 });
    qc.prefetchQuery({ queryKey: ["habits"], queryFn: () => listHabits(), staleTime: 60_000 });
    qc.prefetchQuery({ queryKey: ["goals"], queryFn: () => listGoals(), staleTime: 60_000 });
    qc.prefetchQuery({ queryKey: ["stats"], queryFn: () => getMyStats(), staleTime: 60_000 });
    qc.prefetchQuery({ queryKey: ["workouts"], queryFn: () => listWorkouts(), staleTime: 60_000 });
    // El devocional se calcula en el cliente de forma determinística; no hace falta prefetch.
  },
});

function Dashboard() {
  const fetchEvents = useServerFn(listEvents);
  const fetchMinistry = useServerFn(listMinistry);
  const fetchHabits = useServerFn(listHabits);
  const fetchGoals = useServerFn(listGoals);
  const fetchStats = useServerFn(getMyStats);
  const fetchWorkouts = useServerFn(listWorkouts);
  const fetchTodayMood = useServerFn(getTodayMood);
  const fetchDevotional = useServerFn(getTodayDevotionalServer);
  const events = useQuery({ queryKey: ["events"], queryFn: () => fetchEvents(), staleTime: 60_000 });
  const ministry = useQuery({ queryKey: ["ministry"], queryFn: () => fetchMinistry(), staleTime: 60_000 });
  const habits = useQuery({ queryKey: ["habits"], queryFn: () => fetchHabits(), staleTime: 60_000 });
  const goals = useQuery({ queryKey: ["goals"], queryFn: () => fetchGoals(), staleTime: 60_000 });
  const stats = useQuery({ queryKey: ["stats"], queryFn: () => fetchStats(), staleTime: 60_000 });
  const workouts = useQuery({ queryKey: ["workouts"], queryFn: () => fetchWorkouts(), staleTime: 60_000 });
  const devotional = useQuery({
    queryKey: ["devotional", "today"],
    queryFn: () => fetchDevotional(),
    staleTime: 30 * 60_000,
  });
  const localToday = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  })();
  const todayMood = useQuery({
    queryKey: ["mood", "today", localToday],
    queryFn: () => fetchTodayMood({ data: { entryDate: localToday } }),
  });

  const [moodOpen, setMoodOpen] = useState(false);
  useEffect(() => {
    if (todayMood.isLoading || todayMood.data) return;
    const skipped = typeof window !== "undefined" ? localStorage.getItem("mood_skip_date") : null;
    if (skipped === localToday) return;
    setMoodOpen(true);
  }, [todayMood.isLoading, todayMood.data, localToday]);

  function handleMoodClose() {
    if (!todayMood.data) {
      try { localStorage.setItem("mood_skip_date", localToday); } catch { /* noop */ }
    }
    setMoodOpen(false);
  }

  const today = new Date().toISOString().slice(0, 10);
  const habitList = habits.data ?? [];
  const habitDoneToday = habitList.filter((h: any) =>
    (h.habit_logs ?? []).some((l: any) => l.date === today && l.status === "done"),
  ).length;
  const habitScore = habitList.length ? habitDoneToday / habitList.length : 0;

  const goalList = goals.data ?? [];
  const activeGoals = goalList.filter((g: any) => g.status !== "completed");
  const goalAvg = goalList.length
    ? goalList.reduce((acc: number, g: any) => acc + (g.progress_override ?? 0), 0) / goalList.length / 100
    : 0;

  const nextEvent = (events.data ?? []).find((e: any) => isFuture(new Date(e.start_at)));
  const nextMin = (ministry.data ?? [])
    .filter((m: any) => m.scheduled_at && isFuture(new Date(m.scheduled_at)))
    .sort((a: any, b: any) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())[0];

  // Real ejercicio score: workouts this week (target 4)
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const workoutsThisWeek = (workouts.data ?? []).filter((w: any) => isAfter(new Date(w.performed_at), weekStart)).length;
  const exerciseScore = Math.min(1, workoutsThisWeek / 4);

  // Real ministerio score: minutes vs monthly goal (fallback 240 min)
  const monthStart = startOfMonth(new Date());
  const minutesThisMonth = (ministry.data ?? []).reduce((acc: number, m: any) => {
    const when = m.scheduled_at ? new Date(m.scheduled_at) : m.created_at ? new Date(m.created_at) : null;
    return when && isAfter(when, monthStart) ? acc + (m.minutes ?? 0) : acc;
  }, 0);
  const ministryGoal = 240;
  const ministryScore = Math.min(1, minutesThisMonth / ministryGoal);

  const xp = stats.data?.total_xp ?? 0;
  const level = stats.data?.level ?? 1;
  const streak = stats.data?.current_streak ?? 0;
  const xpScore = (xp % 1000) / 1000;

  // Overall score 0..10
  const total = Math.round(((habitScore * 0.3 + goalAvg * 0.25 + exerciseScore * 0.2 + ministryScore * 0.15 + xpScore * 0.1)) * 10 * 10) / 10;

  const segments: RingSegment[] = [
    { key: "habitos", color: "var(--blob-yellow)", value: Math.max(0.05, habitScore), icon: <Flame className="h-4 w-4" strokeWidth={1.6} />, label: "Hábitos" },
    { key: "ejercicio", color: "var(--blob-sage)", value: Math.max(0.05, exerciseScore), icon: <Dumbbell className="h-4 w-4" strokeWidth={1.6} />, label: "Ejercicio" },
    { key: "metas", color: "var(--blob-sky)", value: Math.max(0.05, goalAvg), icon: <Target className="h-4 w-4" strokeWidth={1.6} />, label: "Metas" },
    { key: "ministerio", color: "var(--blob-pink)", value: Math.max(0.05, ministryScore), icon: <Heart className="h-4 w-4" strokeWidth={1.6} />, label: "Ministerio" },
    { key: "logros", color: "var(--blob-lavender)", value: Math.max(0.05, xpScore), icon: <Trophy className="h-4 w-4" strokeWidth={1.6} />, label: "Logros" },
    { key: "agenda", color: "var(--blob-coral)", value: nextEvent ? 0.55 : 0.2, icon: <CalendarIcon className="h-4 w-4" strokeWidth={1.6} />, label: "Agenda" },
  ];

  const insight = buildInsight({ habitScore, streak, activeGoals: activeGoals.length, nextEvent });

  return (
    <PageTransition>
      <div className="stagger-in space-y-7 pb-4">
        <MoodCheckInDialog open={moodOpen} onClose={handleMoodClose} currentMood={todayMood.data?.mood ?? null} />
        <header className="px-1">
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
            {format(new Date(), "EEEE d 'de' MMMM", { locale: es })}
          </p>
          <h1 className="mt-1 font-display text-4xl text-balance">Hola, listos para hoy.</h1>
        </header>

        <TodaySummary />

        <section className="px-2">
          <ScoreRing segments={segments} size={290} stroke={24}>
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 240 }}
              className="text-center"
            >
              <p className="font-display text-6xl leading-none">{total.toFixed(1)}</p>
              <p className="mt-1 text-xs text-muted-foreground">tu puntaje de vida</p>
            </motion.div>
          </ScoreRing>
        </section>

        {/* Quick actions row */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <IconChip to="/habitos" icon={<Flame className="h-4 w-4" strokeWidth={1.7} />} label="Hábitos" variant="dark" />
          <IconChip to="/ejercicio" icon={<Dumbbell className="h-4 w-4" strokeWidth={1.7} />} />
          <IconChip to="/calendario" icon={<FileText className="h-4 w-4" strokeWidth={1.7} />} />
          <IconChip to="/metas" icon={<Send className="h-4 w-4" strokeWidth={1.7} />} />
        </div>

        <AssistantBanner
          eyebrow="Asistente"
          action={
            <Link to="/habitos">
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ink)] px-3.5 py-1.5 text-xs font-semibold text-background">
                Ver hábitos <ArrowRight className="h-3 w-3" />
              </span>
            </Link>
          }
        >
          {insight}
        </AssistantBanner>

        <MoodWeekCard onOpenCheckIn={() => setMoodOpen(true)} />

        {/* Versículo del día → tap para devocional completo */}
        <Link to="/devocional" className="block">
          <BlobCard interactive tilt={-0.6} className="bg-[var(--blob-lavender)] p-5 text-[var(--ink)]">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/40 text-[var(--ink)]">
                <BookOpen className="h-5 w-5" strokeWidth={1.7} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--ink)]/70">
                  Versículo del día
                </p>
                {devotional.isLoading ? (
                  <p className="mt-2 text-sm text-[var(--ink)]/70">Cargando…</p>
                ) : devotional.data ? (
                  <>
                    <p className="mt-2 font-display text-lg leading-snug line-clamp-3">
                      “{devotional.data.verse_text}”
                    </p>
                    <p className="mt-1 text-xs font-semibold text-[var(--ink)]/80">
                      {devotional.data.verse_reference}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-[var(--ink)]/70">
                    Disponible en unos minutos.
                  </p>
                )}
              </div>
              <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[var(--ink)]/60" />
            </div>
          </BlobCard>
        </Link>

        {/* Sistemas de vida */}
        <section>
          <div className="mb-3 flex items-end justify-between px-1">
            <h2 className="font-display text-2xl">Áreas de vida</h2>
            <span className="text-xs text-muted-foreground">Nivel {level} · {streak}🔥</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <AreaRow icon={<Flame className="h-5 w-5" strokeWidth={1.6} />} color="var(--blob-yellow)"
              label="Hábitos diarios" score={habitScore * 10} of={10} to="/habitos" />
            <AreaRow icon={<Target className="h-5 w-5" strokeWidth={1.6} />} color="var(--blob-sky)"
              label="Metas activas" score={goalAvg * 10} of={10} to="/metas" />
            <AreaRow icon={<Dumbbell className="h-5 w-5" strokeWidth={1.6} />} color="var(--blob-sage)"
              label="Entrenamiento" score={exerciseScore * 10} of={10} to="/ejercicio" />
            <AreaRow icon={<Heart className="h-5 w-5" strokeWidth={1.6} />} color="var(--blob-pink)"
              label="Ministerio" score={ministryScore * 10} of={10} to="/ministerio" />
          </div>
        </section>

        {/* Next things */}
        <section className="grid gap-3 sm:grid-cols-2">
          {nextEvent && (
            <BlobCard tilt={-1} className="bg-[var(--blob-lavender)] p-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--ink)]/70">Próximo evento</p>
              <p className="mt-2 font-display text-2xl leading-tight text-[var(--ink)]">{nextEvent.title}</p>
              <p className="mt-1 text-xs text-[var(--ink)]/70">
                {format(new Date(nextEvent.start_at), "EEE d MMM · HH:mm", { locale: es })}
              </p>
            </BlobCard>
          )}
          {nextMin && (
            <BlobCard tilt={1} className="bg-[var(--blob-sage)] p-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--ink)]/70">Ministerio</p>
              <p className="mt-2 font-display text-2xl leading-tight text-[var(--ink)]">{nextMin.title}</p>
              <p className="mt-1 text-xs text-[var(--ink)]/70">
                {format(new Date(nextMin.scheduled_at!), "EEE d MMM · HH:mm", { locale: es })}
              </p>
            </BlobCard>
          )}
        </section>
      </div>
    </PageTransition>
  );
}

function AreaRow({ icon, color, label, score, of, to }: { icon: React.ReactNode; color: string; label: string; score: number; of: number; to: string }) {
  const pct = Math.max(0, Math.min(1, score / of));
  return (
    <Link to={to}>
      <BlobCard interactive className="bg-card p-4">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl" style={{ background: color }}>
            <span className="text-[var(--ink)]">{icon}</span>
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[var(--ink)]">{label}</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
              <motion.span
                initial={{ width: 0 }}
                animate={{ width: `${pct * 100}%` }}
                transition={{ duration: 0.9, ease: "easeOut" }}
                style={{ background: color }}
                className="block h-full rounded-full"
              />
            </div>
          </div>
          <p className="font-display text-xl tabular-nums">
            {score.toFixed(1)}
            <span className="text-xs text-muted-foreground"> /{of}</span>
          </p>
        </div>
      </BlobCard>
    </Link>
  );
}

function buildInsight({ habitScore, streak, activeGoals, nextEvent }: { habitScore: number; streak: number; activeGoals: number; nextEvent: any }) {
  if (habitScore >= 0.8) return <>¡Imparables! Hoy cumpliste <b>{Math.round(habitScore * 100)}%</b> de tus hábitos. Mantengan esa racha de <b>{streak} días</b>.</>;
  if (habitScore >= 0.4) return <>Vas <b>{Math.round(habitScore * 100)}%</b> hoy. Un par más y cerramos el día completo 💪</>;
  if (nextEvent) return <>Recordatorio cálido: tienen <b>{nextEvent.title}</b> pronto. Aprovechen este rato para un hábito chico.</>;
  if (activeGoals > 0) return <>Tienen <b>{activeGoals} metas</b> activas. Elijan una sub-tarea pequeña hoy y muévanla.</>;
  return <>Empecemos el día con un hábito pequeño. Las cadenas más largas empiezan con un check.</>;
}