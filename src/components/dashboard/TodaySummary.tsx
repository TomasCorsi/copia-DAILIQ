import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { motion } from "framer-motion";
import { format, isSameDay, isAfter, subDays, startOfDay } from "date-fns";
import { es } from "date-fns/locale";
import { Flame, Calendar as CalendarIcon, Wallet, Trophy, ArrowUp, ArrowDown } from "lucide-react";
import { BlobCard } from "@/components/blob/BlobCard";
import { listHabits, toggleHabitLog } from "@/lib/habits.functions";
import { listEvents } from "@/lib/data.functions";
import { listTransactions } from "@/lib/finance.functions";
import { getMyStats } from "@/lib/gamification.functions";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const ARS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });
const fmt = (cents: number) => ARS.format(cents / 100);

function monthKey(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
}

export function TodaySummary() {
  const qc = useQueryClient();
  const fetchHabits = useServerFn(listHabits);
  const fetchEvents = useServerFn(listEvents);
  const fetchTx = useServerFn(listTransactions);
  const fetchStats = useServerFn(getMyStats);
  const toggleLog = useServerFn(toggleHabitLog);

  const today = new Date();
  const todayISO = format(today, "yyyy-MM-dd");
  const dow = today.getDay(); // 0..6, 0 = domingo

  const habits = useQuery({ queryKey: ["habits"], queryFn: () => fetchHabits(), staleTime: 60_000 });
  const events = useQuery({ queryKey: ["events"], queryFn: () => fetchEvents(), staleTime: 60_000 });
  const stats = useQuery({ queryKey: ["stats"], queryFn: () => fetchStats(), staleTime: 60_000 });
  const txMonth = useQuery({
    queryKey: ["finance", "tx", monthKey(today)],
    queryFn: () => fetchTx({ data: { month: monthKey(today) } }),
    staleTime: 60_000,
  });

  // ─ Hábitos aplicables hoy
  const applicableHabits = useMemo(() => {
    const list = habits.data ?? [];
    return list.filter((h: any) => {
      if (h.frequency === "daily") return true;
      if (h.frequency === "weekdays") return dow >= 1 && dow <= 5;
      // weekly: si hay un log de hoy o si aún no llegó al target semanal, lo mostramos como opcional
      return true;
    });
  }, [habits.data, dow]);
  const habitDone = applicableHabits.filter((h: any) =>
    (h.habit_logs ?? []).some((l: any) => l.date === todayISO && l.status === "done"),
  ).length;
  const nextPendingHabit = applicableHabits.find((h: any) =>
    !(h.habit_logs ?? []).some((l: any) => l.date === todayISO && l.status === "done"),
  );

  async function quickMarkHabit(h: any) {
    // Optimistic
    const prev = qc.getQueryData<any[]>(["habits"]);
    qc.setQueryData<any[]>(["habits"], (old = []) =>
      old.map((o: any) => {
        if (o.id !== h.id) return o;
        const logs = [...(o.habit_logs ?? [])];
        const existing = logs.find((l: any) => l.date === todayISO);
        if (existing) existing.status = "done";
        else logs.push({ id: `tmp-${Date.now()}`, date: todayISO, status: "done", created_by: null });
        return { ...o, habit_logs: logs };
      }),
    );
    try {
      await toggleLog({ data: { habit_id: h.id, date: todayISO, status: "done" } });
      qc.invalidateQueries({ queryKey: ["habits"], refetchType: "none" });
      qc.invalidateQueries({ queryKey: ["stats"] });
    } catch (e) {
      if (prev) qc.setQueryData(["habits"], prev);
      toast.error("No se pudo marcar el hábito");
    }
  }

  // ─ Eventos de hoy (próximos 3)
  const todayEvents = useMemo(() => {
    const list = events.data ?? [];
    const now = new Date();
    return list
      .filter((e: any) => isSameDay(new Date(e.start_at), today))
      .filter((e: any) => {
        const end = e.end_at ? new Date(e.end_at) : new Date(e.start_at);
        return end >= now;
      })
      .sort((a: any, b: any) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime())
      .slice(0, 3);
  }, [events.data, today]);

  // ─ Gasto del día vs promedio 7 días
  const spend = useMemo(() => {
    const list = txMonth.data ?? [];
    let todaySpend = 0;
    let last7 = 0;
    const sevenAgo = startOfDay(subDays(today, 6));
    for (const t of list) {
      if (t.status !== "actual" || t.kind !== "expense") continue;
      const d = new Date(t.occurred_on + "T00:00:00");
      if (isSameDay(d, today)) todaySpend += t.amount_cents;
      if (isAfter(d, sevenAgo)) last7 += t.amount_cents;
    }
    const avg7 = last7 / 7;
    return { todaySpend, avg7, delta: todaySpend - avg7 };
  }, [txMonth.data, today]);

  // ─ Racha
  const streak = stats.data?.current_streak ?? 0;
  const level = stats.data?.level ?? 1;

  return (
    <section className="grid grid-cols-2 gap-3 px-1 sm:grid-cols-4">
      {/* Hábitos */}
      <BlobCard className="bg-[var(--blob-yellow)] p-3 text-[var(--ink)]">
        <Link to="/habitos" className="block">
          <div className="flex items-center justify-between">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-white/40">
              <Flame className="h-4 w-4" strokeWidth={1.7} />
            </span>
            <p className="font-display text-2xl tabular-nums leading-none">
              {habitDone}<span className="text-sm opacity-60">/{applicableHabits.length || 0}</span>
            </p>
          </div>
          <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.16em] opacity-70">
            Hábitos hoy
          </p>
          {nextPendingHabit && (
            <button
              type="button"
              onClick={(e) => { e.preventDefault(); quickMarkHabit(nextPendingHabit); }}
              className="mt-1.5 line-clamp-1 w-full rounded-full bg-white/50 px-2 py-1 text-left text-[11px] font-medium transition active:scale-95"
              aria-label={`Marcar ${nextPendingHabit.name} hecho`}
            >
              ✓ {nextPendingHabit.emoji ?? ""} {nextPendingHabit.name}
            </button>
          )}
        </Link>
      </BlobCard>

      {/* Eventos hoy */}
      <BlobCard className="bg-[var(--blob-lavender)] p-3 text-[var(--ink)]">
        <Link to="/calendario" search={{ eventId: undefined }} className="block">
          <div className="flex items-center justify-between">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-white/40">
              <CalendarIcon className="h-4 w-4" strokeWidth={1.7} />
            </span>
            <p className="font-display text-2xl tabular-nums leading-none">
              {todayEvents.length}
            </p>
          </div>
          <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.16em] opacity-70">
            Eventos hoy
          </p>
          {todayEvents[0] ? (
            <p className="mt-1.5 line-clamp-1 text-[11px] font-medium opacity-80">
              {format(new Date(todayEvents[0].start_at), "HH:mm", { locale: es })} · {todayEvents[0].title}
            </p>
          ) : (
            <p className="mt-1.5 text-[11px] opacity-60">Sin eventos</p>
          )}
        </Link>
      </BlobCard>

      {/* Gasto del día */}
      <BlobCard className="bg-[var(--blob-sky)] p-3 text-[var(--ink)]">
        <Link to="/economia" className="block">
          <div className="flex items-center justify-between">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-white/40">
              <Wallet className="h-4 w-4" strokeWidth={1.7} />
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                spend.delta > 0 ? "bg-red-500/20 text-red-900" : "bg-green-500/20 text-green-900",
              )}
            >
              {spend.delta > 0 ? <ArrowUp className="h-2.5 w-2.5" /> : <ArrowDown className="h-2.5 w-2.5" />}
              vs {fmt(Math.round(spend.avg7))}
            </span>
          </div>
          <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.16em] opacity-70">
            Gasto de hoy
          </p>
          <p className="mt-1 font-display text-lg leading-tight tabular-nums">
            {fmt(spend.todaySpend)}
          </p>
        </Link>
      </BlobCard>

      {/* Racha */}
      <BlobCard className="bg-[var(--blob-pink)] p-3 text-[var(--ink)]">
        <Link to="/logros" className="block">
          <div className="flex items-center justify-between">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-white/40">
              <Trophy className="h-4 w-4" strokeWidth={1.7} />
            </span>
            <motion.p
              key={streak}
              initial={{ scale: 1.15 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 320, damping: 18 }}
              className="font-display text-2xl tabular-nums leading-none"
            >
              {streak}🔥
            </motion.p>
          </div>
          <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.16em] opacity-70">
            Racha
          </p>
          <p className="mt-1.5 text-[11px] font-medium opacity-80">
            Nivel {level}
          </p>
        </Link>
      </BlobCard>
    </section>
  );
}