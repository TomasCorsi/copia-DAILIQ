import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { useUIState } from "@/lib/ui-state";
import { format, parseISO, startOfMonth, subMonths, addMonths, isSameMonth } from "date-fns";
import { es } from "date-fns/locale";
import { motion, AnimatePresence } from "framer-motion";
import {
  Wallet, Plus, TrendingUp, TrendingDown, Sparkles, X, Trash2,
  PiggyBank, CreditCard, Target as TargetIcon, BarChart3, Pencil,
  ChevronLeft, ChevronRight, Check, SkipForward, Repeat, CalendarClock,
} from "lucide-react";
import { toast } from "sonner";
import {
  PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, Tooltip,
} from "recharts";
import { BlobCard } from "@/components/blob/BlobCard";
import { PageTransition } from "@/components/blob/PageTransition";
import { BlobSkeleton } from "@/components/blob/BlobSkeleton";
import { VirtualList } from "@/components/VirtualList";
import { cn } from "@/lib/utils";
import {
  listCategories, listTransactions, upsertTransaction, deleteTransaction,
  listBudgets, upsertBudget,
  listSavingsGoals, upsertSavingsGoal, contributeToGoal, deleteSavingsGoal,
  listDebts, upsertDebt, registerDebtPayment, deleteDebt,
  parseTransactionWithAI, getMonthlySummary, generateMonthlySummary,
  listCards, upsertCard, deleteCard,
  listRecurring, upsertRecurring, deleteRecurring,
  materializeMonth, confirmPlanned, skipPlanned, payCardStatement,
  type FinanceCategory, type FinanceTransaction, type SavingsGoal, type Debt,
  type FinanceCard, type FinanceRecurring,
} from "@/lib/finance.functions";
import { useConfirm } from "@/components/ConfirmDialog";

export const Route = createFileRoute("/_authenticated/economia")({
  head: () => ({
    meta: [
      { title: "Economía — DAILYQ" },
      { name: "description", content: "Controlá gastos, ingresos, tarjetas, cuotas y presupuestos mensuales en un solo lugar." },
      { property: "og:title", content: "Economía — DAILYQ" },
      { property: "og:description", content: "Controlá gastos, ingresos, tarjetas, cuotas y presupuestos mensuales en un solo lugar." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://our-life-nest.lovable.app/economia" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Economía — DAILYQ" },
      { name: "twitter:description", content: "Controlá gastos, ingresos, tarjetas, cuotas y presupuestos mensuales en un solo lugar." },
    ],
    links: [{ rel: "canonical", href: "https://our-life-nest.lovable.app/economia" }],
  }),
  component: EconomiaPage,
});

// ───── Helpers
const ARS = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});
function fmt(cents: number) {
  return ARS.format(cents / 100);
}
function parseAmountToCents(input: string): number | null {
  if (!input) return null;
  const cleaned = input.replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".");
  const n = Number(cleaned);
  if (!isFinite(n) || n <= 0) return null;
  return Math.round(n * 100);
}
function monthKey(d: Date) {
  return localISO(startOfMonth(d));
}
function localISO(d: Date = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

// ───── Generic blob-styled form dialog (multi-field, one screen)
type FormFieldType = "text" | "number" | "date" | "select" | "segment";
type FormFieldOption = { value: string; label: string };
type FormField = {
  key: string;
  label: string;
  type?: FormFieldType;
  placeholder?: string;
  inputMode?: "text" | "decimal" | "numeric";
  defaultValue?: string;
  required?: boolean;
  maxLength?: number;
  min?: number;
  max?: number;
  options?: FormFieldOption[];
  half?: boolean;
};
function FormDialog({
  title, subtitle, fields, onClose, onSubmit, submitLabel = "Guardar",
}: {
  title: string;
  subtitle?: string;
  fields: FormField[];
  onClose: () => void;
  onSubmit: (values: Record<string, string>) => Promise<boolean | void> | boolean | void;
  submitLabel?: string;
}) {
  const [values, setValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const f of fields) init[f.key] = f.defaultValue ?? "";
    return init;
  });
  const [busy, setBusy] = useState(false);

  function set(k: string, v: string) {
    setValues((prev) => ({ ...prev, [k]: v }));
  }

  async function submit() {
    for (const f of fields) {
      if (f.required && !values[f.key]?.trim()) {
        toast.error(`${f.label} es obligatorio`);
        return;
      }
    }
    setBusy(true);
    try {
      const ok = await onSubmit(values);
      if (ok !== false) onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 grid place-items-end bg-black/40 backdrop-blur-sm sm:place-items-center"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }}
        transition={{ type: "spring", stiffness: 280, damping: 26 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-[var(--radius-blob)] sm:rounded-[var(--radius-blob)] bg-background p-5 blob-shadow"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-2xl leading-tight">{title}</h3>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>
        {subtitle && <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>}

        <div className="mt-4 grid grid-cols-2 gap-3">
          {fields.map((f) => {
            const type = f.type ?? "text";
            const colSpan = f.half ? "col-span-1" : "col-span-2";
            return (
              <label key={f.key} className={cn("block", colSpan)}>
                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{f.label}</span>
                {type === "segment" && f.options ? (
                  <div className="mt-1 flex gap-1.5">
                    {f.options.map((o) => (
                      <button
                        key={o.value}
                        type="button"
                        onClick={() => set(f.key, o.value)}
                        className={cn(
                          "flex-1 rounded-full px-3 py-2 text-xs font-semibold transition",
                          values[f.key] === o.value ? "bg-[var(--ink)] text-background" : "bg-muted text-muted-foreground",
                        )}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                ) : type === "select" && f.options ? (
                  <select
                    value={values[f.key] ?? ""}
                    onChange={(e) => set(f.key, e.target.value)}
                    className="mt-1 w-full rounded-2xl bg-muted px-3 py-2 text-sm outline-none"
                  >
                    <option value="">—</option>
                    {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                ) : type === "date" ? (
                  <input
                    type="date"
                    value={values[f.key] ?? ""}
                    onChange={(e) => set(f.key, e.target.value)}
                    className="mt-1 w-full rounded-2xl bg-muted px-3 py-2 text-sm outline-none"
                  />
                ) : (
                  <input
                    type={type === "number" ? "number" : "text"}
                    inputMode={f.inputMode}
                    value={values[f.key] ?? ""}
                    placeholder={f.placeholder}
                    onChange={(e) => set(f.key, e.target.value)}
                    maxLength={f.maxLength}
                    min={f.min}
                    max={f.max}
                    className="mt-1 w-full rounded-2xl bg-muted px-3 py-2 text-sm outline-none"
                  />
                )}
              </label>
            );
          })}
        </div>

        <div className="mt-5 flex">
          <button
            onClick={submit}
            disabled={busy}
            className="flex-1 rounded-full bg-[var(--ink)] py-3 text-sm font-semibold text-background disabled:opacity-50"
          >
            {busy ? "Guardando…" : submitLabel}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

type Tab = "inicio" | "presupuestos" | "tarjetas" | "ahorros" | "deudas" | "resumen";

function EconomiaPage() {
  const [tab, setTab] = useUIState<Tab>("economia.tab", "inicio");
  const today = new Date();
  // Persistimos como ISO string para que el store sea estable y serializable.
  const [selectedISO, setSelectedISO] = useUIState<string>(
    "economia.monthISO",
    () => startOfMonth(today).toISOString(),
  );
  const selectedDate = useMemo(() => new Date(selectedISO), [selectedISO]);
  const setSelectedDate = (d: Date | ((prev: Date) => Date)) =>
    setSelectedISO((prev) => {
      const next = typeof d === "function" ? (d as any)(new Date(prev)) : d;
      return startOfMonth(next).toISOString();
    });
  const currentMonth = monthKey(selectedDate);
  const isCurrentMonth = isSameMonth(selectedDate, today);
  const isFutureMonth = selectedDate.getTime() > startOfMonth(today).getTime();

  // Queries
  const fetchCats = useServerFn(listCategories);
  const fetchTx = useServerFn(listTransactions);
  const fetchCards = useServerFn(listCards);
  const materialize = useServerFn(materializeMonth);
  const qc = useQueryClient();
  const cats = useQuery({
    queryKey: ["finance", "cats"],
    queryFn: () => fetchCats(),
    staleTime: 5 * 60_000,
  });
  const cards = useQuery({
    queryKey: ["finance", "cards"],
    queryFn: () => fetchCards(),
    staleTime: 60_000,
  });
  const txMonth = useQuery({
    queryKey: ["finance", "tx", currentMonth],
    queryFn: () => fetchTx({ data: { month: currentMonth } }),
    placeholderData: keepPreviousData,
  });

  // Materializar recurrentes al cambiar de mes (idempotente)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await materialize({ data: { month: currentMonth } });
        if (!cancelled && r?.inserted > 0) {
          qc.invalidateQueries({ queryKey: ["finance", "tx", currentMonth] });
        }
      } catch {
        /* silencioso: si falla mostraremos el mes igual */
      }
    })();
    return () => { cancelled = true; };
  }, [currentMonth, materialize, qc]);

  // Mes anterior para barras
  const prev1 = monthKey(subMonths(selectedDate, 1));
  const prev2 = monthKey(subMonths(selectedDate, 2));
  const prev3 = monthKey(subMonths(selectedDate, 3));
  const txPrev1 = useQuery({
    queryKey: ["finance", "tx", prev1],
    queryFn: () => fetchTx({ data: { month: prev1 } }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  const txPrev2 = useQuery({
    queryKey: ["finance", "tx", prev2],
    queryFn: () => fetchTx({ data: { month: prev2 } }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  const txPrev3 = useQuery({
    queryKey: ["finance", "tx", prev3],
    queryFn: () => fetchTx({ data: { month: prev3 } }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

  const [addOpen, setAddOpen] = useState(false);
  const [editTx, setEditTx] = useState<FinanceTransaction | null>(null);
  const [presetCardId, setPresetCardId] = useState<string | null>(null);

  const totals = useMemo(() => {
    const list = txMonth.data ?? [];
    let income = 0, expense = 0, plannedIncome = 0, plannedExpense = 0;
    for (const t of list) {
      if (t.status === "planned") {
        if (t.kind === "income") plannedIncome += t.amount_cents;
        else plannedExpense += t.amount_cents;
      } else if (t.status === "actual") {
        if (t.kind === "income") income += t.amount_cents;
        else expense += t.amount_cents;
      }
    }
    return {
      income, expense, net: income - expense,
      plannedIncome, plannedExpense, plannedNet: plannedIncome - plannedExpense,
      projectedNet: (income + plannedIncome) - (expense + plannedExpense),
    };
  }, [txMonth.data]);

  const totalsPrev = useMemo(() => {
    const list = txPrev1.data ?? [];
    let income = 0, expense = 0;
    for (const t of list) {
      if (t.status !== "actual") continue;
      if (t.kind === "income") income += t.amount_cents;
      else expense += t.amount_cents;
    }
    return { income, expense, net: income - expense };
  }, [txPrev1.data]);

  const categoryBreakdown = useMemo(() => {
    const catMap = new Map((cats.data ?? []).map((c) => [c.id, c] as const));
    const map = new Map<string, number>();
    for (const t of txMonth.data ?? []) {
      if (t.status !== "actual") continue;
      if (t.kind !== "expense" || !t.category_id) continue;
      map.set(t.category_id, (map.get(t.category_id) ?? 0) + t.amount_cents);
    }
    return Array.from(map.entries())
      .map(([id, value]) => {
        const cat = catMap.get(id);
        return {
          id,
          name: cat?.name ?? "Otros",
          emoji: cat?.emoji ?? "",
          color: cat?.color ?? "#D9D9D9",
          value,
        };
      })
      .sort((a, b) => b.value - a.value);
  }, [txMonth.data, cats.data]);

  const monthlyBars = useMemo(() => {
    function sum(list: FinanceTransaction[] | undefined) {
      let inc = 0, exp = 0;
      for (const t of list ?? []) {
        if (t.status !== "actual") continue;
        if (t.kind === "income") inc += t.amount_cents;
        else exp += t.amount_cents;
      }
      return { inc, exp };
    }
    return [
      { month: format(subMonths(selectedDate, 3), "MMM", { locale: es }), ...sum(txPrev3.data) },
      { month: format(subMonths(selectedDate, 2), "MMM", { locale: es }), ...sum(txPrev2.data) },
      { month: format(subMonths(selectedDate, 1), "MMM", { locale: es }), ...sum(txPrev1.data) },
      { month: format(selectedDate, "MMM", { locale: es }), ...sum(txMonth.data) },
    ].map((r) => ({ ...r, inc: r.inc / 100, exp: r.exp / 100 }));
  }, [txMonth.data, txPrev1.data, txPrev2.data, txPrev3.data, selectedDate]);

  return (
    <PageTransition>
      <div className="stagger-in space-y-5 pb-24">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-1">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Economía
            </p>
            <h1 className="truncate font-display text-3xl leading-tight capitalize">
              {format(selectedDate, "MMMM yyyy", { locale: es })}
            </h1>
          </div>
          <button
            onClick={() => { setEditTx(null); setAddOpen(true); }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--ink)] px-4 py-2 text-xs font-semibold text-background blob-shadow"
          >
            <Plus className="h-3.5 w-3.5" /> Registrar
          </button>
        </header>

        {/* Month selector */}
        <div className="flex items-center justify-between gap-2 px-1">
          <button
            onClick={() => setSelectedDate((d) => startOfMonth(subMonths(d, 1)))}
            aria-label="Mes anterior"
            className="grid h-9 w-9 place-items-center rounded-full bg-muted text-muted-foreground transition hover:bg-muted/70"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {isCurrentMonth
              ? "Mes actual"
              : isFutureMonth
              ? `${format(selectedDate, "MMM yyyy", { locale: es })} · Proyección`
              : format(selectedDate, "MMM yyyy", { locale: es })}
          </p>
          <div className="flex items-center gap-1.5">
            {!isCurrentMonth && (
              <button
                onClick={() => setSelectedDate(startOfMonth(today))}
                className="rounded-full bg-muted px-3 py-1.5 text-[11px] font-semibold text-muted-foreground transition hover:bg-muted/70"
              >
                Hoy
              </button>
            )}
            <button
              onClick={() => setSelectedDate((d) => startOfMonth(addMonths(d, 1)))}
              aria-label="Mes siguiente"
              className="grid h-9 w-9 place-items-center rounded-full bg-muted text-muted-foreground transition hover:bg-muted/70"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-6 gap-1 px-1">
          <TabBtn active={tab === "inicio"} onClick={() => setTab("inicio")} icon={<Wallet className="h-4 w-4" />}>Inicio</TabBtn>
          <TabBtn active={tab === "presupuestos"} onClick={() => setTab("presupuestos")} icon={<BarChart3 className="h-4 w-4" />}>Presup.</TabBtn>
          <TabBtn active={tab === "tarjetas"} onClick={() => setTab("tarjetas")} icon={<CreditCard className="h-4 w-4" />}>Tarjet.</TabBtn>
          <TabBtn active={tab === "ahorros"} onClick={() => setTab("ahorros")} icon={<PiggyBank className="h-4 w-4" />}>Ahorros</TabBtn>
          <TabBtn active={tab === "deudas"} onClick={() => setTab("deudas")} icon={<CreditCard className="h-4 w-4" />}>Deudas</TabBtn>
          <TabBtn active={tab === "resumen"} onClick={() => setTab("resumen")} icon={<Sparkles className="h-4 w-4" />}>Resumen</TabBtn>
        </div>

        {tab === "inicio" && (
          <InicioTab
            totals={totals}
            totalsPrev={totalsPrev}
            categoryBreakdown={categoryBreakdown}
            monthlyBars={monthlyBars}
            transactions={txMonth.data ?? []}
            categories={cats.data ?? []}
            cards={cards.data ?? []}
            loading={txMonth.isLoading}
            onEdit={(t) => { setEditTx(t); setAddOpen(true); }}
          />
        )}
        {tab === "presupuestos" && <BudgetsTab month={currentMonth} categories={cats.data ?? []} spentByCat={categoryBreakdown} />}
        {tab === "tarjetas" && (
          <CardsTab
            month={currentMonth}
            cards={cards.data ?? []}
            transactions={txMonth.data ?? []}
            onAddExpense={(cardId) => { setEditTx(null); setPresetCardId(cardId); setAddOpen(true); }}
            onEditTx={(t) => { setEditTx(t); setAddOpen(true); }}
            categories={cats.data ?? []}
          />
        )}
        {tab === "ahorros" && <SavingsTab />}
        {tab === "deudas" && <DebtsTab categories={cats.data ?? []} />}
        {tab === "resumen" && <SummaryTab />}

        <AnimatePresence>
          {addOpen && (
            <AddTransactionDialog
              onClose={() => { setAddOpen(false); setPresetCardId(null); }}
              categories={cats.data ?? []}
              cards={cards.data ?? []}
              editing={editTx}
              presetCardId={presetCardId}
            />
          )}
        </AnimatePresence>
      </div>
    </PageTransition>
  );
}

// ─────────── Tab button
function TabBtn({
  active, onClick, children, icon,
}: { active: boolean; onClick: () => void; children: React.ReactNode; icon: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2 text-[10px] font-semibold leading-tight transition",
        active
          ? "bg-[var(--ink)] text-background"
          : "bg-muted text-muted-foreground hover:bg-muted/70",
      )}
    >
      {icon}
      <span className="truncate">{children}</span>
    </button>
  );
}

// ─────────── Inicio
function InicioTab({
  totals, totalsPrev, categoryBreakdown, monthlyBars, transactions, categories, cards, loading, onEdit,
}: {
  totals: {
    income: number; expense: number; net: number;
    plannedIncome: number; plannedExpense: number; plannedNet: number; projectedNet: number;
  };
  totalsPrev: { income: number; expense: number; net: number };
  categoryBreakdown: Array<{ id: string; name: string; emoji: string; color: string; value: number }>;
  monthlyBars: Array<{ month: string; inc: number; exp: number }>;
  transactions: FinanceTransaction[];
  categories: FinanceCategory[];
  cards: FinanceCard[];
  loading: boolean;
  onEdit: (t: FinanceTransaction) => void;
}) {
  const qc = useQueryClient();
  const confirmFn = useServerFn(confirmPlanned);
  const skipFn = useServerFn(skipPlanned);
  const netUp = totals.net >= totalsPrev.net;
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const cardMap = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const hasPlanned = totals.plannedIncome > 0 || totals.plannedExpense > 0;

  function onConfirm(t: FinanceTransaction) {
    const today = localISO();
    const prev = qc.getQueriesData<any[]>({ queryKey: ["finance", "tx"] });
    prev.forEach(([key]) => {
      qc.setQueryData<any[]>(key, (old = []) =>
        old.map((x: any) => (x.id === t.id ? { ...x, status: "actual", occurred_on: today } : x)),
      );
    });
    confirmFn({ data: { id: t.id, occurred_on: today } })
      .catch(() => { prev.forEach(([k, v]) => qc.setQueryData(k, v)); toast.error("No se pudo confirmar"); });
  }
  function onSkip(t: FinanceTransaction) {
    if (!confirm("¿Saltar este movimiento previsto?")) return;
    const prev = qc.getQueriesData<any[]>({ queryKey: ["finance", "tx"] });
    prev.forEach(([key]) => {
      qc.setQueryData<any[]>(key, (old = []) => old.filter((x: any) => x.id !== t.id));
    });
    skipFn({ data: { id: t.id } })
      .catch(() => { prev.forEach(([k, v]) => qc.setQueryData(k, v)); toast.error("No se pudo saltar"); });
  }

  return (
    <div className="space-y-5">
      {/* Hero balance */}
      <BlobCard tilt={-0.5} className="bg-[var(--blob-sage)] p-6 text-[var(--ink)]">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--ink)]/70">
          Balance del mes
        </p>
        <p className="mt-2 font-display text-5xl leading-none tabular-nums">
          {fmt(totals.net)}
        </p>
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/40 px-2.5 py-1 text-[11px] font-semibold">
          {netUp ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
          vs mes anterior {fmt(totals.net - totalsPrev.net)}
        </p>
        {hasPlanned && (
          <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/40 px-2.5 py-1 font-semibold">
              <CalendarClock className="h-3 w-3" /> Previsto {fmt(totals.plannedNet)}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ink)] px-2.5 py-1 font-semibold text-background">
              Proyectado {fmt(totals.projectedNet)}
            </span>
          </div>
        )}
      </BlobCard>

      {/* Mini stats */}
      <div className="grid grid-cols-2 gap-3">
        <BlobCard className="bg-[var(--blob-yellow)] p-4 text-[var(--ink)]">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink)]/70">Ingresos</p>
          <p className="mt-1 font-display text-2xl leading-none">{fmt(totals.income)}</p>
        </BlobCard>
        <BlobCard className="bg-[var(--blob-pink)] p-4 text-[var(--ink)]">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink)]/70">Gastos</p>
          <p className="mt-1 font-display text-2xl leading-none">{fmt(totals.expense)}</p>
        </BlobCard>
      </div>

      {/* Charts */}
      {loading ? (
        <BlobSkeleton className="h-60" />
      ) : categoryBreakdown.length > 0 ? (
        <BlobCard className="bg-card p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Gastos por categoría
          </p>
          <div className="mt-3 grid items-center gap-3 sm:grid-cols-[180px_1fr]">
            <div className="h-44">
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={categoryBreakdown}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {categoryBreakdown.map((c) => (
                      <Cell key={c.id} fill={c.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => fmt(Number(v))} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="space-y-1.5 text-sm">
              {categoryBreakdown.slice(0, 6).map((c) => (
                <li key={c.id} className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />
                  <span className="flex-1 truncate">{c.emoji} {c.name}</span>
                  <span className="font-semibold tabular-nums">{fmt(c.value)}</span>
                </li>
              ))}
            </ul>
          </div>
        </BlobCard>
      ) : null}

      <BlobCard className="bg-card p-5">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Últimos 4 meses
        </p>
        <div className="mt-3 h-44">
          <ResponsiveContainer>
            <BarChart data={monthlyBars}>
              <XAxis dataKey="month" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => ARS.format(Number(v))} />
              <Bar dataKey="inc" fill="var(--blob-sage)" radius={[8, 8, 0, 0]} />
              <Bar dataKey="exp" fill="var(--blob-pink)" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-2 flex justify-center gap-4 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[var(--blob-sage)]" /> Ingresos</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[var(--blob-pink)]" /> Gastos</span>
        </div>
      </BlobCard>

      {/* Recent transactions */}
      <section>
        <h2 className="mb-2 px-1 font-display text-xl">Movimientos del mes</h2>
        {loading ? (
          <BlobSkeleton className="h-32" />
        ) : transactions.length === 0 ? (
          <BlobCard className="bg-card p-6 text-center text-sm text-muted-foreground">
            Aún no hay movimientos este mes. Tocá <b>Registrar</b> para empezar.
          </BlobCard>
        ) : (
          <VirtualList
            items={transactions}
            estimateSize={84}
            gap={8}
            getKey={(t) => t.id}
            renderItem={(t) => {
              const cat = t.category_id ? catMap.get(t.category_id) : undefined;
              const card = t.card_id ? cardMap.get(t.card_id) : undefined;
              const planned = t.status === "planned";
              return (
                <BlobCard
                  interactive
                  className={cn("p-3", planned ? "bg-card/60 border border-dashed border-[var(--ink)]/20" : "bg-card")}
                  onClick={() => onEdit(t)}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-lg"
                      style={{ background: cat?.color ?? "var(--muted)" }}
                    >
                      {cat?.emoji ?? (t.kind === "income" ? "💰" : "💸")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold leading-tight">
                        {t.note || cat?.name || (t.kind === "income" ? "Ingreso" : "Gasto")}
                        {t.installments_total && t.installment_number && (
                          <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                            ({t.installment_number}/{t.installments_total})
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {format(parseISO(t.occurred_on), "d MMM", { locale: es })}
                        {cat && t.note ? ` · ${cat.name}` : ""}
                        {card ? ` · 💳 ${card.alias ?? card.name}` : ""}
                        {t.recurring_id ? " · 🔁" : ""}
                      </p>
                      {planned && (
                        <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[var(--blob-lavender)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ink)]">
                          <CalendarClock className="h-2.5 w-2.5" /> Previsto
                        </span>
                      )}
                    </div>
                    <p className={cn(
                      "font-display text-lg tabular-nums",
                      planned ? "opacity-60" : "",
                      t.kind === "income" ? "text-emerald-600" : "text-rose-600",
                    )}>
                      {t.kind === "income" ? "+" : "−"}{fmt(t.amount_cents)}
                    </p>
                  </div>
                  {planned && (
                    <div className="mt-2 flex gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => onConfirm(t)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[var(--ink)] px-3 py-1.5 text-[11px] font-semibold text-background"
                      >
                        <Check className="h-3 w-3" /> Confirmar
                      </button>
                      <button
                        onClick={() => onSkip(t)}
                        className="inline-flex items-center justify-center gap-1 rounded-full bg-muted px-3 py-1.5 text-[11px] font-semibold text-muted-foreground"
                      >
                        <SkipForward className="h-3 w-3" /> Saltar
                      </button>
                    </div>
                  )}
                </BlobCard>
              );
            }}
          />
        )}
      </section>
    </div>
  );
}

// ─────────── Add / Edit transaction dialog
function AddTransactionDialog({
  onClose, categories, cards, editing, presetCardId,
}: {
  onClose: () => void;
  categories: FinanceCategory[];
  cards: FinanceCard[];
  editing: FinanceTransaction | null;
  presetCardId?: string | null;
}) {
  const qc = useQueryClient();
  const upsert = useServerFn(upsertTransaction);
  const del = useServerFn(deleteTransaction);
  const parseAI = useServerFn(parseTransactionWithAI);
  const { confirm: confirmDelete, dialog: confirmDialog } = useConfirm();

  const [smartText, setSmartText] = useState("");
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState<"expense" | "income">(editing?.kind ?? "expense");
  const [amount, setAmount] = useState(editing ? String(editing.amount_cents / 100) : "");
  const [categoryId, setCategoryId] = useState<string | null>(editing?.category_id ?? null);
  const [note, setNote] = useState(editing?.note ?? "");
  const [date, setDate] = useState(
    (editing?.card_id ? editing?.purchase_date : null) ?? editing?.occurred_on ?? localISO(),
  );
  type Mode = "real" | "tarjeta" | "previsto";
  const initialMode: Mode = editing?.card_id
    ? "tarjeta"
    : presetCardId
    ? "tarjeta"
    : editing?.status === "planned"
    ? "previsto"
    : "real";
  const [mode, setMode] = useState<Mode>(initialMode);
  const [cardId, setCardId] = useState<string | null>(editing?.card_id ?? presetCardId ?? (cards[0]?.id ?? null));
  const [installments, setInstallments] = useState<string>(editing?.installments_total ? String(editing.installments_total) : "1");

  // Dirty check para no perder datos al cerrar el formulario
  const initialSnapshot = useMemo(() => JSON.stringify({
    kind: editing?.kind ?? "expense",
    amount: editing ? String(editing.amount_cents / 100) : "",
    categoryId: editing?.category_id ?? null,
    note: editing?.note ?? "",
    date: (editing?.card_id ? editing?.purchase_date : null) ?? editing?.occurred_on ?? localISO(),
    mode: initialMode,
    cardId: editing?.card_id ?? presetCardId ?? (cards[0]?.id ?? null),
    installments: editing?.installments_total ? String(editing.installments_total) : "1",
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const isDirty = () => JSON.stringify({ kind, amount, categoryId, note, date, mode, cardId, installments }) !== initialSnapshot;
  function attemptClose() {
    if (busy) return;
    if (!isDirty()) { onClose(); return; }
    if (window.confirm("Tenés cambios sin guardar. ¿Descartar?")) onClose();
  }

  const visibleCats = categories.filter((c) => c.kind === kind);

  function invalidate() {
    qc.invalidateQueries({ queryKey: ["finance"] });
  }

  async function smartFill() {
    if (!smartText.trim()) return;
    setBusy(true);
    try {
      const r = await parseAI({ data: { text: smartText.trim() } });
      setKind(r.kind);
      setAmount(String(r.amount_cents / 100));
      setCategoryId(r.category_id);
      setNote(r.note);
      setDate(r.occurred_on);
      toast.success("Listo, revisá y confirmá");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No pude entender");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const cents = parseAmountToCents(amount);
    if (!cents) {
      toast.error("Monto inválido");
      return;
    }
    if (mode === "tarjeta" && !cardId) {
      toast.error("Elegí una tarjeta");
      return;
    }
    const installmentsN = mode === "tarjeta" ? Math.max(1, Number(installments) || 1) : 1;
    const payload = {
      id: editing?.id,
      occurred_on: date,
      kind,
      amount_cents: cents,
      category_id: categoryId,
      note: note || null,
      status: mode === "previsto" ? ("planned" as const) : ("actual" as const),
      card_id: mode === "tarjeta" ? cardId : null,
      installments_total: mode === "tarjeta" ? installmentsN : null,
    };
    const monthOfDate = date.slice(0, 7);
    const txKey = ["finance", "tx", monthOfDate];
    const prev = qc.getQueriesData<any[]>({ queryKey: ["finance", "tx"] });
    const tmpId = editing?.id ?? `tmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const optimisticRow: any = {
      ...payload,
      id: tmpId,
      created_at: new Date().toISOString(),
    };
    qc.setQueryData<any[]>(txKey, (old = []) => {
      if (editing?.id) {
        return old.map((x: any) => (x.id === editing.id ? { ...x, ...optimisticRow } : x));
      }
      return [optimisticRow, ...old];
    });
    onClose();
    try {
      const row: any = await upsert({ data: payload });
      if (row?.id) {
        // Reconcile temp → real id without refetch
        qc.setQueryData<any[]>(txKey, (old = []) =>
          old.map((x: any) => (x.id === tmpId ? { ...x, ...row } : x)),
        );
      }
      // Recurring/installments may create extra rows: refetch silently in background
      if (payload.installments_total && payload.installments_total > 1) {
        qc.invalidateQueries({ queryKey: ["finance", "tx"] });
      }
    } catch (e) {
      prev.forEach(([k, v]) => qc.setQueryData(k, v));
      toast.error(e instanceof Error ? e.message : "Error al guardar");
    }
  }

  async function remove() {
    if (!editing) return;
    const hasGroup = !!editing.installment_group || (editing.installments_total ?? 1) > 1;
    const desc = hasGroup
      ? `¿Eliminar las ${editing.installments_total} cuotas de este movimiento? Esta acción no se puede deshacer.`
      : "¿Eliminar este movimiento? Esta acción no se puede deshacer.";
    confirmDelete({
      description: desc,
      onConfirm: async () => {
        const prev = qc.getQueriesData<any[]>({ queryKey: ["finance", "tx"] });
        prev.forEach(([key]) => {
          qc.setQueryData<any[]>(key, (old = []) => old.filter((x: any) =>
            hasGroup && editing.installment_group
              ? x.installment_group !== editing.installment_group
              : x.id !== editing.id,
          ));
        });
        onClose();
        try {
          await del({ data: { id: editing.id, scope: hasGroup ? "group" : "one" } });
          qc.invalidateQueries({ queryKey: ["finance", "tx"] });
        } catch {
          prev.forEach(([k, v]) => qc.setQueryData(k, v));
          toast.error("No se pudo eliminar");
        }
      },
    });
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 grid place-items-end bg-black/40 backdrop-blur-sm sm:place-items-center"
      onClick={attemptClose}
    >
      <motion.div
        initial={{ y: 30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 30, opacity: 0 }}
        transition={{ type: "spring", stiffness: 280, damping: 26 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-[var(--radius-blob)] sm:rounded-[var(--radius-blob)] bg-background p-5 blob-shadow"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-2xl">{editing ? "Editar" : "Nuevo movimiento"}</h3>
          <button onClick={attemptClose} className="grid h-9 w-9 place-items-center rounded-full bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>

        {!editing && (
          <div className="mt-3 rounded-2xl bg-[var(--blob-lavender)]/60 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink)]/70">
              <Sparkles className="mr-1 inline h-3 w-3" /> Detección rápida (IA)
            </p>
            <div className="mt-2 flex gap-2">
              <input
                value={smartText}
                onChange={(e) => setSmartText(e.target.value)}
                placeholder="Ej: Café con María 3500"
                className="flex-1 rounded-full bg-background/80 px-3 py-2 text-sm outline-none"
                onKeyDown={(e) => e.key === "Enter" && smartFill()}
              />
              <button
                onClick={smartFill}
                disabled={busy || !smartText.trim()}
                className="rounded-full bg-[var(--ink)] px-3 py-2 text-xs font-semibold text-background disabled:opacity-50"
              >
                {busy ? "…" : "Analizar"}
              </button>
            </div>
          </div>
        )}

        <div className="mt-4 grid grid-cols-3 gap-1">
            {(["real", "tarjeta", "previsto"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={cn(
                  "rounded-2xl px-2 py-2 text-[11px] font-semibold leading-tight transition",
                  mode === m ? "bg-[var(--ink)] text-background" : "bg-muted text-muted-foreground",
                )}
              >
                {m === "real" ? "Real" : m === "tarjeta" ? "Tarjeta" : "Previsión"}
              </button>
            ))}
        </div>

        <div className="mt-4 flex gap-2">
          {(["expense", "income"] as const).map((k) => (
            <button
              key={k}
              onClick={() => { setKind(k); setCategoryId(null); }}
              className={cn(
                "flex-1 rounded-full px-3 py-2 text-sm font-semibold transition",
                kind === k ? "bg-[var(--ink)] text-background" : "bg-muted text-muted-foreground",
              )}
            >
              {k === "expense" ? "Gasto" : "Ingreso"}
            </button>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Monto (ARS)</span>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              placeholder="0"
              className="mt-1 w-full rounded-2xl bg-muted px-3 py-2 text-lg font-semibold outline-none"
            />
          </label>
          <label className="block">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {mode === "tarjeta" ? "Fecha compra" : "Fecha"}
            </span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 w-full rounded-2xl bg-muted px-3 py-2 text-sm outline-none"
            />
          </label>
        </div>

        {mode === "tarjeta" && (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Tarjeta</span>
              {cards.length === 0 ? (
                <p className="mt-1 rounded-2xl bg-muted px-3 py-2 text-xs text-muted-foreground">
                  Cargá una tarjeta en la pestaña Tarjetas.
                </p>
              ) : (
                <select
                  value={cardId ?? ""}
                  onChange={(e) => setCardId(e.target.value || null)}
                  className="mt-1 w-full rounded-2xl bg-muted px-3 py-2 text-sm outline-none"
                >
                  {cards.map((c) => (
                    <option key={c.id} value={c.id}>{c.alias ?? c.name}</option>
                  ))}
                </select>
              )}
            </label>
            <label className="block">
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Cuotas</span>
              <input
                type="number"
                min={1}
                max={60}
                value={installments}
                onChange={(e) => setInstallments(e.target.value)}
                className="mt-1 w-full rounded-2xl bg-muted px-3 py-2 text-sm outline-none"
              />
            </label>
            {editing && (editing.installment_group || (editing.installments_total ?? 1) > 1) && (
              <p className="col-span-2 -mt-1 text-[11px] text-muted-foreground">
                Editar la tarjeta, fecha, monto o cuotas regenera todas las cuotas del grupo.
              </p>
            )}
          </div>
        )}

        <div className="mt-3">
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Categoría</span>
          <div className="-mx-1 mt-1 max-h-32 overflow-y-auto px-1">
            <div className="flex flex-wrap gap-1.5">
              {visibleCats.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCategoryId(c.id)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs",
                    categoryId === c.id ? "ring-2 ring-[var(--ink)]" : "",
                  )}
                  style={{ background: c.color ?? "var(--muted)", color: "var(--ink)" }}
                >
                  <span>{c.emoji}</span> {c.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="mt-3 block">
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Nota</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Opcional"
            className="mt-1 w-full rounded-2xl bg-muted px-3 py-2 text-sm outline-none"
          />
        </label>

        <div className="mt-5 flex gap-2">
          {editing && (
            <button
              onClick={remove}
              disabled={busy}
              className="grid h-11 w-11 place-items-center rounded-full bg-rose-100 text-rose-600"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={save}
            disabled={busy}
            className="flex-1 rounded-full bg-[var(--ink)] py-3 text-sm font-semibold text-background disabled:opacity-50"
          >
            {busy ? "Guardando…" : editing ? "Guardar cambios" : "Registrar"}
          </button>
        </div>
        {confirmDialog}
      </motion.div>
    </motion.div>
  );
}

// ─────────── Budgets
function BudgetsTab({
  month, categories, spentByCat,
}: {
  month: string;
  categories: FinanceCategory[];
  spentByCat: Array<{ id: string; value: number }>;
}) {
  const qc = useQueryClient();
  const fetchBudgets = useServerFn(listBudgets);
  const upsert = useServerFn(upsertBudget);
  const budgets = useQuery({
    queryKey: ["finance", "budgets", month],
    queryFn: () => fetchBudgets({ data: { month } }),
    placeholderData: keepPreviousData,
  });
  const expCats = categories.filter((c) => c.kind === "expense");
  const spentMap = new Map(spentByCat.map((s) => [s.id, s.value]));
  const budgetMap = new Map((budgets.data ?? []).map((b) => [b.category_id, b.amount_cents]));

  const mutate = useMutation({
    mutationFn: (v: { category_id: string; amount_cents: number }) =>
      upsert({ data: { category_id: v.category_id, month, amount_cents: v.amount_cents } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["finance", "budgets"] }),
  });
  const [editing, setEditing] = useState<FinanceCategory | null>(null);

  return (
    <div className="space-y-2">
      <BlobCard className="bg-[var(--blob-sky)] p-4 text-[var(--ink)]">
        <p className="text-sm">
          Fijá un tope mensual por categoría. La barra te muestra cuánto vas gastado vs el tope.
        </p>
      </BlobCard>
      {expCats.map((c) => {
        const spent = spentMap.get(c.id) ?? 0;
        const budget = budgetMap.get(c.id) ?? 0;
        const pct = budget > 0 ? Math.min(1, spent / budget) : 0;
        const over = budget > 0 && spent > budget;
        return (
          <BlobCard key={c.id} className="bg-card p-4">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl text-lg" style={{ background: c.color ?? "var(--muted)" }}>
                {c.emoji}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{c.name}</p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {fmt(spent)} {budget > 0 ? ` / ${fmt(budget)}` : " · sin tope"}
                </p>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn("h-full rounded-full", over ? "bg-rose-400" : "bg-emerald-400")}
                    style={{ width: `${(budget > 0 ? pct : 0) * 100}%` }}
                  />
                </div>
              </div>
              <button
                onClick={() => setEditing(c)}
                className="grid h-9 w-9 place-items-center rounded-full bg-muted"
                aria-label="Editar tope"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
          </BlobCard>
        );
      })}
      <AnimatePresence>
        {editing && (
          <FormDialog
            title={`Tope mensual · ${editing.name}`}
            subtitle="Dejá en 0 para quitar el tope."
            onClose={() => setEditing(null)}
            fields={[
              {
                key: "amount",
                label: "Monto (ARS)",
                inputMode: "decimal",
                defaultValue: (budgetMap.get(editing.id) ?? 0) ? String((budgetMap.get(editing.id) ?? 0) / 100) : "",
              },
            ]}
            onSubmit={async (v) => {
              const cents = parseAmountToCents(v.amount) ?? 0;
              mutate.mutate({ category_id: editing.id, amount_cents: cents });
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// ─────────── Savings
function SavingsTab() {
  const qc = useQueryClient();
  const fetch = useServerFn(listSavingsGoals);
  const upsert = useServerFn(upsertSavingsGoal);
  const contrib = useServerFn(contributeToGoal);
  const del = useServerFn(deleteSavingsGoal);
  const { confirm, dialog } = useConfirm();
  const goals = useQuery({ queryKey: ["finance", "goals"], queryFn: () => fetch() });
  const invalidate = () => qc.invalidateQueries({ queryKey: ["finance", "goals"] });

  const [showAdd, setShowAdd] = useState(false);
  const [contribState, setContribState] = useState<{ goal: SavingsGoal; sign: 1 | -1 } | null>(null);

  return (
    <>
    <div className="space-y-3">
      <button
        onClick={() => setShowAdd(true)}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--ink)] py-3 text-sm font-semibold text-background"
      >
        <Plus className="h-4 w-4" /> Nueva meta de ahorro
      </button>
      {(goals.data ?? []).map((g) => {
        const pct = Math.min(1, g.current_cents / g.target_cents);
        const done = !!g.completed_at;
        return (
          <BlobCard key={g.id} tilt={done ? 1 : 0} className={cn("p-4", done ? "bg-[var(--blob-sage)]" : "bg-card")}>
            <div className="flex items-start gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/60 text-2xl">{g.emoji ?? "🎯"}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{g.name} {done && "✓"}</p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {fmt(g.current_cents)} / {fmt(g.target_cents)} · {Math.round(pct * 100)}%
                </p>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                  <motion.div initial={{ width: 0 }} animate={{ width: `${pct * 100}%` }} className="h-full rounded-full bg-[var(--ink)]" />
                </div>
              </div>
              <button
                onClick={() => confirm({
                  description: `¿Eliminar la meta "${g.name}"?`,
                  onConfirm: async () => { await del({ data: { id: g.id } }); invalidate(); },
                })}
                className="grid h-9 w-9 place-items-center rounded-full bg-muted text-muted-foreground"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-3 flex gap-2">
              <button onClick={() => setContribState({ goal: g, sign: 1 })} className="flex-1 rounded-full bg-[var(--ink)] py-2 text-xs font-semibold text-background">
                + Aportar
              </button>
              <button onClick={() => setContribState({ goal: g, sign: -1 })} className="flex-1 rounded-full bg-muted py-2 text-xs font-semibold">
                − Retirar
              </button>
            </div>
          </BlobCard>
        );
      })}
      {goals.data && goals.data.length === 0 && (
        <BlobCard className="bg-card p-6 text-center text-sm text-muted-foreground">
          Crea tu primera meta de ahorro. Las metas son compartidas entre los dos.
        </BlobCard>
      )}
      <AnimatePresence>
        {showAdd && (
          <FormDialog
            title="Nueva meta de ahorro"
            onClose={() => setShowAdd(false)}
            fields={[
              { key: "name", label: "Nombre", placeholder: "Ej: Viaje a Bariloche", required: true },
              { key: "target", label: "Monto objetivo (ARS)", inputMode: "decimal", required: true },
              { key: "emoji", label: "Emoji", placeholder: "🎯", defaultValue: "🎯", maxLength: 2 },
            ]}
            onSubmit={async (v) => {
              const cents = parseAmountToCents(v.target);
              if (!cents) { toast.error("Monto inválido"); return false; }
              await upsert({ data: { name: v.name, target_cents: cents, emoji: v.emoji || "🎯" } });
              invalidate();
              toast.success("Meta creada");
              return true;
            }}
          />
        )}
        {contribState && (
          <FormDialog
            title={`${contribState.sign > 0 ? "Aportar a" : "Retirar de"} ${contribState.goal.name}`}
            onClose={() => setContribState(null)}
            fields={[
              { key: "amount", label: contribState.sign > 0 ? "¿Cuánto aportás? (ARS)" : "¿Cuánto retirás? (ARS)", inputMode: "decimal", required: true },
            ]}
            onSubmit={async (v) => {
              const cents = parseAmountToCents(v.amount);
              if (!cents) { toast.error("Monto inválido"); return false; }
              const r = await contrib({ data: { id: contribState.goal.id, amount_cents: cents * contribState.sign } });
              invalidate();
              if (contribState.sign > 0 && r.current_cents >= contribState.goal.target_cents) toast.success("🎉 ¡Meta alcanzada!");
              else toast.success("Actualizado");
              return true;
            }}
          />
        )}
      </AnimatePresence>
    </div>
    {dialog}
    </>
  );
}

// ─────────── Debts
function DebtsTab({ categories }: { categories: FinanceCategory[] }) {
  const qc = useQueryClient();
  const fetch = useServerFn(listDebts);
  const upsert = useServerFn(upsertDebt);
  const pay = useServerFn(registerDebtPayment);
  const del = useServerFn(deleteDebt);
  const { confirm, dialog } = useConfirm();
  const debts = useQuery({ queryKey: ["finance", "debts"], queryFn: () => fetch() });
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["finance", "debts"] });
    qc.invalidateQueries({ queryKey: ["finance", "tx"] });
  };

  const [showAdd, setShowAdd] = useState(false);
  const [paying, setPaying] = useState<Debt | null>(null);

  return (
    <div className="space-y-3">
      <button onClick={() => setShowAdd(true)} className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--ink)] py-3 text-sm font-semibold text-background">
        <Plus className="h-4 w-4" /> Nueva deuda
      </button>
      {(debts.data ?? []).map((d) => {
        const remaining = d.total_cents - d.paid_cents;
        const pct = Math.min(1, d.paid_cents / d.total_cents);
        return (
          <BlobCard key={d.id} className="bg-card p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--blob-coral)] text-[var(--ink)]">
                <CreditCard className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{d.name}</p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  Resta {fmt(remaining)} de {fmt(d.total_cents)}
                  {d.installments_total ? ` · ${d.installments_paid}/${d.installments_total} cuotas` : ""}
                </p>
                {d.next_due_on && (
                  <p className="text-[11px] text-rose-600">Vence: {format(parseISO(d.next_due_on), "d MMM yyyy", { locale: es })}</p>
                )}
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-emerald-400" style={{ width: `${pct * 100}%` }} />
                </div>
              </div>
              <button onClick={() => confirm({
                description: `¿Eliminar la deuda "${d.name}"?`,
                onConfirm: async () => { await del({ data: { id: d.id } }); invalidate(); },
              })} className="grid h-9 w-9 place-items-center rounded-full bg-muted">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <button onClick={() => setPaying(d)} className="mt-3 w-full rounded-full bg-[var(--ink)] py-2 text-xs font-semibold text-background">
              Registrar pago
            </button>
          </BlobCard>
        );
      })}
      {debts.data && debts.data.length === 0 && (
        <BlobCard className="bg-card p-6 text-center text-sm text-muted-foreground">
          Sin deudas registradas. ¡Bien ahí!
        </BlobCard>
      )}
      <AnimatePresence>
        {showAdd && (
          <FormDialog
            title="Nueva deuda"
            onClose={() => setShowAdd(false)}
            fields={[
              { key: "name", label: "Nombre", placeholder: "Ej: Tarjeta Visa", required: true },
              { key: "total", label: "Monto total (ARS)", inputMode: "decimal", required: true, half: true },
              { key: "installments", label: "Cuotas (opcional)", inputMode: "numeric", placeholder: "12", half: true },
              { key: "next", label: "Próximo vencimiento (opcional)", type: "date" },
            ]}
            onSubmit={async (v) => {
              const cents = parseAmountToCents(v.total);
              if (!cents) { toast.error("Monto inválido"); return false; }
              await upsert({
                data: {
                  name: v.name,
                  total_cents: cents,
                  installments_total: v.installments ? Math.max(1, Number(v.installments)) : null,
                  next_due_on: v.next || null,
                },
              });
              invalidate();
              toast.success("Deuda registrada");
            }}
          />
        )}
        {paying && (
          <FormDialog
            title={`Pago · ${paying.name}`}
            onClose={() => setPaying(null)}
            fields={[
              {
                key: "amount",
                label: "Monto (ARS)",
                inputMode: "decimal",
                required: true,
                defaultValue: paying.installments_total
                  ? String((paying.total_cents - paying.paid_cents) / Math.max(1, (paying.installments_total - paying.installments_paid)) / 100)
                  : "",
              },
            ]}
            onSubmit={async (v) => {
              const cents = parseAmountToCents(v.amount);
              if (!cents) { toast.error("Monto inválido"); return false; }
              const debtCat = categories.find((c) => c.name === "Otros gastos")?.id ?? null;
              await pay({ data: { id: paying.id, amount_cents: cents, category_id: debtCat } });
              invalidate();
              toast.success("Pago registrado");
            }}
          />
        )}
      </AnimatePresence>
      {dialog}
    </div>
  );
}

// ─────────── Summary
function SummaryTab() {
  const qc = useQueryClient();
  const fetch = useServerFn(getMonthlySummary);
  const generate = useServerFn(generateMonthlySummary);
  // mes anterior
  const month = monthKey(subMonths(new Date(), 1));
  const q = useQuery({ queryKey: ["finance", "summary", month], queryFn: () => fetch({ data: { month } }) });
  const [busy, setBusy] = useState(false);

  async function gen() {
    setBusy(true);
    try {
      await generate({ data: { month } });
      qc.invalidateQueries({ queryKey: ["finance", "summary"] });
      toast.success("Resumen generado");
    } catch (e) { toast.error(String(e)); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-3">
      <BlobCard tilt={-0.4} className="bg-[var(--blob-lavender)] p-5 text-[var(--ink)]">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--ink)]/70">
          Resumen del mes anterior
        </p>
        <p className="mt-1 font-display text-2xl capitalize">
          {format(parseISO(month + "T00:00:00"), "MMMM yyyy", { locale: es })}
        </p>
      </BlobCard>

      {q.isLoading ? (
        <BlobSkeleton className="h-40" />
      ) : q.data ? (
        <BlobCard className="bg-card p-5">
          <p className="text-sm leading-relaxed">{q.data.summary}</p>
          {Array.isArray(q.data.highlights?.items) && (
            <ul className="mt-3 space-y-1.5 text-sm">
              {q.data.highlights!.items!.map((it, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ink)]" />
                  <span>{it}</span>
                </li>
              ))}
            </ul>
          )}
          <button onClick={gen} disabled={busy} className="mt-4 text-xs font-semibold text-muted-foreground hover:text-foreground">
            {busy ? "Regenerando…" : "Regenerar"}
          </button>
        </BlobCard>
      ) : (
        <BlobCard className="bg-card p-6 text-center">
          <p className="text-sm text-muted-foreground">
            Aún no hay resumen para este mes. Generalo ahora con IA.
          </p>
          <button
            onClick={gen}
            disabled={busy}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[var(--ink)] px-4 py-2 text-xs font-semibold text-background disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" /> {busy ? "Generando…" : "Generar resumen"}
          </button>
        </BlobCard>
      )}

      <p className="px-2 text-[11px] text-muted-foreground">
        El día 1 de cada mes, el resumen del mes anterior se genera automáticamente.
      </p>
    </div>
  );
}

// Need TargetIcon imported for future use; silence unused warning
void TargetIcon;
void Repeat;

// ─────────── Cards & Recurring
function CardsTab({ month, cards, transactions, onAddExpense, onEditTx, categories }: {
  month: string;
  cards: FinanceCard[];
  transactions: FinanceTransaction[];
  onAddExpense: (cardId: string | null) => void;
  onEditTx: (t: FinanceTransaction) => void;
  categories: FinanceCategory[];
}) {
  const qc = useQueryClient();
  const upsert = useServerFn(upsertCard);
  const del = useServerFn(deleteCard);
  const pay = useServerFn(payCardStatement);
  const { confirm: confirmDelCard, dialog: cardDialog } = useConfirm();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["finance", "cards"] });
    qc.invalidateQueries({ queryKey: ["finance", "tx"] });
  };

  const [showAdd, setShowAdd] = useState(false);

  async function remove(c: FinanceCard) {
    confirmDelCard({
      description: `¿Eliminar "${c.alias ?? c.name}"? Los movimientos asociados se conservan.`,
      onConfirm: async () => {
        try {
          await del({ data: { id: c.id } });
          invalidate();
          toast.success("Eliminada");
        } catch (e) { toast.error(String(e)); }
      },
    });
  }

  async function payStatement(c: FinanceCard) {
    if (!window.confirm(`Marcar como pagado el resumen del mes de "${c.alias ?? c.name}"?`)) return;
    try {
      const r = await pay({ data: { card_id: c.id, month, occurred_on: localISO() } });
      invalidate();
      toast.success(r.ok ? "Resumen pagado" : "Listo");
    } catch (e) { toast.error(String(e)); }
  }

  // Totales por tarjeta dentro del mes activo
  const byCard = useMemo(() => {
    const map = new Map<string, { planned: number; actual: number; count: number }>();
    for (const t of transactions) {
      if (!t.card_id) continue;
      const cur = map.get(t.card_id) ?? { planned: 0, actual: 0, count: 0 };
      if (t.status === "planned") cur.planned += t.amount_cents;
      else cur.actual += t.amount_cents;
      cur.count += 1;
      map.set(t.card_id, cur);
    }
    return map;
  }, [transactions]);

  // Últimos movimientos por tarjeta (top 5 del mes)
  const txByCard = useMemo(() => {
    const map = new Map<string, FinanceTransaction[]>();
    for (const t of transactions) {
      if (!t.card_id) continue;
      const arr = map.get(t.card_id) ?? [];
      arr.push(t);
      map.set(t.card_id, arr);
    }
    for (const [k, arr] of map) {
      arr.sort((a, b) => (a.occurred_on < b.occurred_on ? 1 : -1));
      map.set(k, arr.slice(0, 5));
    }
    return map;
  }, [transactions]);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => setShowAdd(true)} className="flex items-center justify-center gap-2 rounded-full bg-muted py-3 text-sm font-semibold text-[var(--ink)]">
          <Plus className="h-4 w-4" /> Nueva tarjeta
        </button>
        <button
          onClick={() => onAddExpense(cards[0]?.id ?? null)}
          disabled={cards.length === 0}
          className="flex items-center justify-center gap-2 rounded-full bg-[var(--ink)] py-3 text-sm font-semibold text-background disabled:opacity-40"
        >
          <Plus className="h-4 w-4" /> Cargar gasto
        </button>
      </div>
      {cards.length === 0 && (
        <BlobCard className="bg-card p-6 text-center text-sm text-muted-foreground">
          Cargá tus tarjetas para que al registrar un gasto se distribuya en cuotas y se sume al resumen del mes correcto.
        </BlobCard>
      )}
      {cards.map((c) => {
        const stats = byCard.get(c.id) ?? { planned: 0, actual: 0, count: 0 };
        const total = stats.planned + stats.actual;
        return (
          <BlobCard key={c.id} className="bg-card p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--blob-coral)] text-[var(--ink)]">
                <CreditCard className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{c.alias ?? c.name}</p>
                <p className="text-[11px] text-muted-foreground">
                  Cierre día {c.closing_day} · Vence día {c.due_day}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                  Resumen de este mes: {fmt(total)}
                  {stats.planned > 0 && stats.actual > 0 && (
                    <> · Pagado {fmt(stats.actual)}</>
                  )}
                </p>
              </div>
              <button onClick={() => remove(c)} className="grid h-9 w-9 place-items-center rounded-full bg-muted">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            {stats.planned > 0 && (
              <button onClick={() => payStatement(c)} className="mt-3 w-full rounded-full bg-[var(--ink)] py-2 text-xs font-semibold text-background">
                Pagar resumen ({fmt(stats.planned)})
              </button>
            )}
            <button
              onClick={() => onAddExpense(c.id)}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-muted py-2 text-xs font-semibold text-[var(--ink)] hover:bg-muted/70"
            >
              <Plus className="h-3.5 w-3.5" /> Cargar gasto en esta tarjeta
            </button>
            {(txByCard.get(c.id) ?? []).length > 0 && (
              <div className="mt-3 space-y-1.5 border-t border-[var(--ink)]/10 pt-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Últimos movimientos
                </p>
                {(txByCard.get(c.id) ?? []).map((t) => {
                  const cat = t.category_id ? catMap.get(t.category_id) : undefined;
                  return (
                    <button
                      key={t.id}
                      onClick={() => onEditTx(t)}
                      className="flex w-full items-center gap-2 rounded-xl bg-muted/50 px-2 py-1.5 text-left hover:bg-muted"
                    >
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-sm" style={{ background: cat?.color ?? "var(--muted)" }}>
                        {cat?.emoji ?? "💸"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] font-semibold leading-tight">
                          {t.note || cat?.name || "Gasto"}
                          {t.installments_total && t.installment_number && (
                            <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                              ({t.installment_number}/{t.installments_total})
                            </span>
                          )}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {format(parseISO(t.occurred_on), "d MMM", { locale: es })}
                          {cat && t.note ? ` · ${cat.name}` : ""}
                        </p>
                      </div>
                      <p className="text-[12px] font-display tabular-nums text-rose-600">
                        −{fmt(t.amount_cents)}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </BlobCard>
        );
      })}

      <RecurringSection />
      <AnimatePresence>
        {showAdd && (
          <FormDialog
            title="Nueva tarjeta"
            onClose={() => setShowAdd(false)}
            fields={[
              { key: "name", label: "Nombre", placeholder: "Ej: Visa Galicia", required: true },
              { key: "closing", label: "Día cierre", inputMode: "numeric", defaultValue: "20", required: true, half: true, min: 1, max: 31 },
              { key: "due", label: "Día vencimiento", inputMode: "numeric", defaultValue: "10", required: true, half: true, min: 1, max: 31 },
            ]}
            onSubmit={async (v) => {
              const cd = Number(v.closing), dd = Number(v.due);
              if (!cd || !dd || cd < 1 || cd > 31 || dd < 1 || dd > 31) { toast.error("Días inválidos"); return false; }
              await upsert({ data: { name: v.name, closing_day: cd, due_day: dd } });
              invalidate();
              toast.success("Tarjeta creada");
            }}
          />
        )}
      </AnimatePresence>
      {cardDialog}
    </div>
  );
}

function RecurringSection() {
  const qc = useQueryClient();
  const fetchRec = useServerFn(listRecurring);
  const fetchCats = useServerFn(listCategories);
  const upsert = useServerFn(upsertRecurring);
  const del = useServerFn(deleteRecurring);
  const { confirm, dialog } = useConfirm();
  const rec = useQuery({ queryKey: ["finance", "recurring"], queryFn: () => fetchRec() });
  const cats = useQuery({ queryKey: ["finance", "cats"], queryFn: () => fetchCats() });
  const catMap = useMemo(() => new Map((cats.data ?? []).map((c) => [c.id, c])), [cats.data]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["finance", "recurring"] });
    qc.invalidateQueries({ queryKey: ["finance", "tx"] });
  };

  const [showAdd, setShowAdd] = useState(false);

  async function toggle(r: FinanceRecurring) {
    try {
      await upsert({ data: { id: r.id, name: r.name, kind: r.kind, amount_cents: r.amount_cents, day_of_month: r.day_of_month, category_id: r.category_id, card_id: r.card_id, active: !r.active } });
      invalidate();
    } catch (e) { toast.error(String(e)); }
  }

  async function remove(r: FinanceRecurring) {
    confirm({
      description: `¿Eliminar recurrente "${r.name}"? Las previsiones ya creadas se mantienen.`,
      onConfirm: async () => {
        try {
          await del({ data: { id: r.id } });
          invalidate();
          toast.success("Eliminado");
        } catch (e) { toast.error(String(e)); }
      },
    });
  }

  return (
    <div className="mt-6 space-y-3">
      <div className="flex items-center justify-between px-1">
        <h3 className="font-display text-lg">Recurrentes</h3>
        <button onClick={() => setShowAdd(true)} className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-[11px] font-semibold">
          <Plus className="h-3 w-3" /> Agregar
        </button>
      </div>
      <p className="px-1 text-[11px] text-muted-foreground">
        Cuotas fijas, alquiler, sueldo, suscripciones. Se generan como "Previsto" al abrir cada mes.
      </p>
      {(rec.data ?? []).length === 0 && (
        <BlobCard className="bg-card p-4 text-center text-xs text-muted-foreground">
          Aún no tenés recurrentes.
        </BlobCard>
      )}
      {(rec.data ?? []).map((r) => {
        const cat = r.category_id ? catMap.get(r.category_id) : undefined;
        return (
          <BlobCard key={r.id} className={cn("bg-card p-3", !r.active && "opacity-60")}>
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-2xl text-base" style={{ background: cat?.color ?? "var(--muted)" }}>
                {cat?.emoji ?? (r.kind === "income" ? "💰" : "🔁")}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{r.name}</p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {r.kind === "income" ? "+" : "−"}{fmt(r.amount_cents)} · día {r.day_of_month}
                </p>
              </div>
              <button onClick={() => toggle(r)} className="rounded-full bg-muted px-2 py-1 text-[10px] font-semibold">
                {r.active ? "Pausar" : "Activar"}
              </button>
              <button onClick={() => remove(r)} className="grid h-8 w-8 place-items-center rounded-full bg-muted">
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </BlobCard>
        );
      })}
      <AnimatePresence>
        {showAdd && (
          <FormDialog
            title="Nuevo recurrente"
            subtitle="Se generará como 'Previsto' cada mes."
            onClose={() => setShowAdd(false)}
            fields={[
              { key: "name", label: "Nombre", placeholder: "Ej: Netflix, Alquiler", required: true },
              { key: "kind", label: "Tipo", type: "segment", defaultValue: "expense", options: [
                { value: "expense", label: "Gasto" },
                { value: "income", label: "Ingreso" },
              ] },
              { key: "amount", label: "Monto (ARS)", inputMode: "decimal", required: true, half: true },
              { key: "day", label: "Día del mes", inputMode: "numeric", defaultValue: "1", required: true, half: true, min: 1, max: 31 },
            ]}
            onSubmit={async (v) => {
              const cents = parseAmountToCents(v.amount);
              if (!cents) { toast.error("Monto inválido"); return false; }
              const day = Number(v.day);
              if (!day || day < 1 || day > 31) { toast.error("Día inválido"); return false; }
              const kind: "expense" | "income" = v.kind === "income" ? "income" : "expense";
              await upsert({ data: { name: v.name, kind, amount_cents: cents, day_of_month: day } });
              invalidate();
              toast.success("Recurrente guardado");
            }}
          />
        )}
      </AnimatePresence>
      {dialog}
    </div>
  );
}