import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type FinanceCategory = {
  id: string;
  name: string;
  kind: "expense" | "income";
  emoji: string | null;
  color: string | null;
  sort_order: number;
};

export type FinanceTransaction = {
  id: string;
  occurred_on: string;
  kind: "expense" | "income";
  amount_cents: number;
  category_id: string | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
  status: "actual" | "planned";
  card_id: string | null;
  installments_total: number | null;
  installment_number: number | null;
  installment_group: string | null;
  recurring_id: string | null;
  recurring_month: string | null;
  purchase_date: string | null;
};

export type FinanceBudget = {
  id: string;
  category_id: string;
  month: string;
  amount_cents: number;
};

export type SavingsGoal = {
  id: string;
  name: string;
  emoji: string | null;
  target_cents: number;
  current_cents: number;
  target_date: string | null;
  completed_at: string | null;
};

export type Debt = {
  id: string;
  name: string;
  total_cents: number;
  paid_cents: number;
  installments_total: number | null;
  installments_paid: number;
  next_due_on: string | null;
  note: string | null;
};

export type FinanceCard = {
  id: string;
  name: string;
  alias: string | null;
  closing_day: number;
  due_day: number;
  color: string | null;
  active: boolean;
};

export type FinanceRecurring = {
  id: string;
  name: string;
  kind: "expense" | "income";
  amount_cents: number;
  category_id: string | null;
  card_id: string | null;
  day_of_month: number;
  starts_on: string;
  ends_on: string | null;
  active: boolean;
  note: string | null;
};

export type MonthlySummary = {
  id: string;
  month: string;
  summary: string;
  highlights: { items?: string[] } | null;
  created_at: string;
};

function firstOfMonth(date: Date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
}
function firstOfNextMonth(date: Date) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));
  return d.toISOString().slice(0, 10);
}

function clampDayToMonth(year: number, monthIdx: number, day: number): Date {
  const lastDay = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, monthIdx, Math.min(day, lastDay)));
}
function isoDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

/**
 * Para una compra con tarjeta calcula la fecha de vencimiento de cada cuota.
 * Regla: si la compra cae antes del día de cierre (inclusive) → entra en el resumen
 * que cierra ese mismo mes. Si cae después → entra en el resumen del mes siguiente.
 * El vencimiento es el día `due_day`. Si due_day <= closing_day se asume el mes
 * siguiente al cierre, si no el mismo mes.
 */
function installmentDueDates(opts: {
  purchaseDate: string;
  closingDay: number;
  dueDay: number;
  installments: number;
}): string[] {
  const purchase = new Date(opts.purchaseDate + "T00:00:00Z");
  const py = purchase.getUTCFullYear();
  const pm = purchase.getUTCMonth();
  const pd = purchase.getUTCDate();
  const firstClosingMonthOffset = pd <= opts.closingDay ? 0 : 1;
  const dueOffsetFromClosing = opts.dueDay > opts.closingDay ? 0 : 1;
  const out: string[] = [];
  for (let i = 0; i < opts.installments; i++) {
    const closing = clampDayToMonth(py, pm + firstClosingMonthOffset + i, opts.closingDay);
    const due = clampDayToMonth(
      closing.getUTCFullYear(),
      closing.getUTCMonth() + dueOffsetFromClosing,
      opts.dueDay,
    );
    out.push(isoDate(due));
  }
  return out;
}

const TX_COLUMNS = "id, occurred_on, kind, amount_cents, category_id, note, created_by, created_at, status, card_id, installments_total, installment_number, installment_group, recurring_id, recurring_month, purchase_date";

// ───────────────────────────── Categories
export const listCategories = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FinanceCategory[]> => {
    const { data, error } = await context.supabase
      .from("finance_categories")
      .select("id, name, kind, emoji, color, sort_order")
      .order("sort_order", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as FinanceCategory[];
  });

// ───────────────────────────── Transactions
export const listTransactions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { month?: string; limit?: number } | undefined) => d ?? {})
  .handler(async ({ context, data }): Promise<FinanceTransaction[]> => {
    let q = context.supabase
      .from("finance_transactions")
      .select(TX_COLUMNS)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false });
    if (data.month) {
      const start = firstOfMonth(new Date(data.month));
      const end = firstOfNextMonth(new Date(data.month));
      q = q.gte("occurred_on", start).lt("occurred_on", end);
    }
    if (data.limit) q = q.limit(data.limit);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return (rows ?? []) as FinanceTransaction[];
  });

export const upsertTransaction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    id?: string;
    occurred_on: string;
    kind: "expense" | "income";
    amount_cents: number;
    category_id?: string | null;
    note?: string | null;
    status?: "actual" | "planned";
    card_id?: string | null;
    installments_total?: number | null;
    shared_with_partner?: boolean;
  }) => d)
  .handler(async ({ context, data }) => {
    // Helper: inserta un grupo de cuotas (o una sola fila tipo tarjeta).
    const insertCardGroup = async () => {
      const { data: card, error: cErr } = await context.supabase
        .from("finance_cards")
        .select("id, closing_day, due_day")
        .eq("id", data.card_id!)
        .single();
      if (cErr) throw new Error(cErr.message);
      const installments = data.installments_total && data.installments_total > 0 ? data.installments_total : 1;
      const dues = installmentDueDates({
        purchaseDate: data.occurred_on,
        closingDay: card.closing_day,
        dueDay: card.due_day,
        installments,
      });
      const groupId = crypto.randomUUID();
      const per = Math.round(data.amount_cents / installments);
      const rows = dues.map((due, idx) => ({
        occurred_on: due,
        kind: data.kind,
        amount_cents: per,
        category_id: data.category_id ?? null,
        note: data.note ?? null,
        status: "actual" as const,
        card_id: data.card_id ?? null,
        installments_total: installments,
        installment_number: idx + 1,
        installment_group: groupId,
        created_by: context.userId,
        shared_with_partner: data.shared_with_partner ?? false,
        purchase_date: data.occurred_on,
      }));
      const { error } = await context.supabase.from("finance_transactions").insert(rows);
      if (error) throw new Error(error.message);
      return groupId;
    };

    // CREATE con tarjeta
    if (!data.id && data.card_id) {
      const groupId = await insertCardGroup();
      return { ok: true, installment_group: groupId };
    }

    const payload = {
      occurred_on: data.occurred_on,
      kind: data.kind,
      amount_cents: data.amount_cents,
      category_id: data.category_id ?? null,
      note: data.note ?? null,
      status: data.status ?? "actual",
      card_id: data.card_id ?? null,
      installments_total: data.installments_total ?? null,
      created_by: context.userId,
      shared_with_partner: data.shared_with_partner ?? false,
    };
    if (data.id) {
      // Releer original para decidir si hay que regenerar el grupo de cuotas
      const { data: orig, error: oErr } = await context.supabase
        .from("finance_transactions")
        .select("id, card_id, installments_total, installment_group, amount_cents, occurred_on, purchase_date")
        .eq("id", data.id)
        .single();
      if (oErr) throw new Error(oErr.message);

      const newIsCard = !!data.card_id;
      const newInst = newIsCard ? Math.max(1, data.installments_total ?? 1) : 1;
      const cardChanged = (orig.card_id ?? null) !== (data.card_id ?? null);
      const instChanged = (orig.installments_total ?? 1) !== newInst;
      const origDate = orig.purchase_date ?? orig.occurred_on;
      const dateChanged = origDate !== data.occurred_on;
      const amountChanged = orig.amount_cents !== data.amount_cents;

      const hadGroup = !!orig.installment_group;
      const needsRegenerate =
        (newIsCard && newInst > 1) ||
        (hadGroup && (cardChanged || instChanged || dateChanged || amountChanged)) ||
        (hadGroup && !newIsCard) ||
        (newIsCard && !hadGroup && (cardChanged || dateChanged));

      if (needsRegenerate) {
        // Borrar filas anteriores (grupo completo si existe, sino la fila)
        if (hadGroup) {
          const { error: dErr } = await context.supabase
            .from("finance_transactions")
            .delete()
            .eq("installment_group", orig.installment_group!);
          if (dErr) throw new Error(dErr.message);
        } else {
          const { error: dErr } = await context.supabase
            .from("finance_transactions")
            .delete()
            .eq("id", data.id);
          if (dErr) throw new Error(dErr.message);
        }
        if (newIsCard) {
          const groupId = await insertCardGroup();
          return { ok: true, regenerated: true, installment_group: groupId };
        }
        // Insertar una sola fila (gasto real / previsto)
        const { data: row, error } = await context.supabase
          .from("finance_transactions")
          .insert(payload)
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        return { id: row.id, regenerated: true };
      }

      // No regenerar: si es parte de un grupo de cuotas, actualizá metadatos
      // (nota, categoría, kind, shared) en TODAS las filas del grupo y NO toques las fechas.
      if (orig.installment_group) {
        const groupPatch = {
          kind: data.kind,
          category_id: data.category_id ?? null,
          note: data.note ?? null,
          shared_with_partner: data.shared_with_partner ?? false,
          purchase_date: data.occurred_on,
        };
        const { error } = await context.supabase
          .from("finance_transactions")
          .update(groupPatch)
          .eq("installment_group", orig.installment_group);
        if (error) throw new Error(error.message);
        return { id: data.id };
      }
      const { error } = await context.supabase
        .from("finance_transactions")
        .update(payload)
        .eq("id", data.id);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    const { data: row, error } = await context.supabase
      .from("finance_transactions")
      .insert(payload)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

// ───────────────────────────── Planned tx actions
export const confirmPlanned = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; amount_cents?: number; occurred_on?: string }) => d)
  .handler(async ({ context, data }) => {
    const patch: { status: "actual"; amount_cents?: number; occurred_on?: string } = { status: "actual" };
    if (typeof data.amount_cents === "number") patch.amount_cents = data.amount_cents;
    if (data.occurred_on) patch.occurred_on = data.occurred_on;
    const { error } = await context.supabase.from("finance_transactions").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const skipPlanned = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("finance_transactions")
      .delete()
      .eq("id", data.id)
      .eq("status", "planned");
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const payCardStatement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { card_id: string; month: string; occurred_on?: string }) => d)
  .handler(async ({ context, data }) => {
    const start = firstOfMonth(new Date(data.month));
    const end = firstOfNextMonth(new Date(data.month));
    const patch: { status: "actual"; occurred_on?: string } = { status: "actual" };
    if (data.occurred_on) patch.occurred_on = data.occurred_on;
    const { error } = await context.supabase
      .from("finance_transactions")
      .update(patch)
      .eq("card_id", data.card_id)
      .eq("status", "planned")
      .gte("occurred_on", start)
      .lt("occurred_on", end);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ───────────────────────────── Cards
export const listCards = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FinanceCard[]> => {
    const { data, error } = await context.supabase
      .from("finance_cards")
      .select("id, name, alias, closing_day, due_day, color, active")
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as FinanceCard[];
  });

export const upsertCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    id?: string;
    name: string;
    alias?: string | null;
    closing_day: number;
    due_day: number;
    color?: string | null;
    active?: boolean;
  }) => d)
  .handler(async ({ context, data }) => {
    const payload = {
      name: data.name,
      alias: data.alias ?? null,
      closing_day: data.closing_day,
      due_day: data.due_day,
      color: data.color ?? null,
      active: data.active ?? true,
    };
    if (data.id) {
      const { error } = await context.supabase.from("finance_cards").update(payload).eq("id", data.id);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    const { data: row, error } = await context.supabase
      .from("finance_cards")
      .insert({ ...payload, created_by: context.userId })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

export const deleteCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.from("finance_cards").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ───────────────────────────── Recurring
export const listRecurring = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FinanceRecurring[]> => {
    const { data, error } = await context.supabase
      .from("finance_recurring")
      .select("id, name, kind, amount_cents, category_id, card_id, day_of_month, starts_on, ends_on, active, note")
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as FinanceRecurring[];
  });

export const upsertRecurring = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    id?: string;
    name: string;
    kind: "expense" | "income";
    amount_cents: number;
    category_id?: string | null;
    card_id?: string | null;
    day_of_month: number;
    starts_on?: string;
    ends_on?: string | null;
    active?: boolean;
    note?: string | null;
  }) => d)
  .handler(async ({ context, data }) => {
    const payload: {
      name: string;
      kind: "expense" | "income";
      amount_cents: number;
      category_id: string | null;
      card_id: string | null;
      day_of_month: number;
      ends_on: string | null;
      note: string | null;
      active: boolean;
      starts_on?: string;
      created_by?: string;
    } = {
      name: data.name,
      kind: data.kind,
      amount_cents: data.amount_cents,
      category_id: data.category_id ?? null,
      card_id: data.card_id ?? null,
      day_of_month: data.day_of_month,
      ends_on: data.ends_on ?? null,
      note: data.note ?? null,
      active: data.active ?? true,
    };
    if (data.starts_on) payload.starts_on = data.starts_on;
    if (data.id) {
      const { error } = await context.supabase.from("finance_recurring").update(payload).eq("id", data.id);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    payload.created_by = context.userId;
    const { data: row, error } = await context.supabase
      .from("finance_recurring")
      .insert(payload)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

export const deleteRecurring = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.from("finance_recurring").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Materializa filas planned para todas las recurrentes activas vigentes en el mes.
 * Es idempotente gracias al índice único (recurring_id, recurring_month).
 */
export const materializeMonth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { month: string }) => d)
  .handler(async ({ context, data }) => {
    const monthStart = firstOfMonth(new Date(data.month));
    const monthEnd = firstOfNextMonth(new Date(data.month));
    const { data: rules, error: rErr } = await context.supabase
      .from("finance_recurring")
      .select("id, name, kind, amount_cents, category_id, card_id, day_of_month, starts_on, ends_on, active")
      .eq("active", true)
      .lte("starts_on", monthEnd)
      .or(`ends_on.is.null,ends_on.gte.${monthStart}`);
    if (rErr) throw new Error(rErr.message);
    if (!rules || rules.length === 0) return { inserted: 0 };

    const ids = rules.map((r) => r.id);
    const { data: existing, error: eErr } = await context.supabase
      .from("finance_transactions")
      .select("recurring_id")
      .eq("recurring_month", monthStart)
      .in("recurring_id", ids);
    if (eErr) throw new Error(eErr.message);
    const have = new Set((existing ?? []).map((r) => r.recurring_id as string));

    const [y, m] = monthStart.split("-").map(Number);
    const rows = rules
      .filter((r) => !have.has(r.id))
      .map((r) => {
        const occurred = clampDayToMonth(y, m - 1, r.day_of_month);
        return {
          occurred_on: isoDate(occurred),
          kind: r.kind,
          amount_cents: r.amount_cents,
          category_id: r.category_id,
          note: r.name,
          status: "planned" as const,
          card_id: r.card_id,
          recurring_id: r.id,
          recurring_month: monthStart,
          created_by: context.userId,
        };
      });
    if (rows.length === 0) return { inserted: 0 };
    const { error } = await context.supabase.from("finance_transactions").insert(rows);
    if (error) throw new Error(error.message);
    return { inserted: rows.length };
  });

export const deleteTransaction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; scope?: "one" | "group" }) => d)
  .handler(async ({ context, data }) => {
    const scope = data.scope ?? "group";
    if (scope === "group") {
      const { data: orig, error: oErr } = await context.supabase
        .from("finance_transactions")
        .select("installment_group")
        .eq("id", data.id)
        .single();
      if (oErr) throw new Error(oErr.message);
      if (orig?.installment_group) {
        const { error } = await context.supabase
          .from("finance_transactions")
          .delete()
          .eq("installment_group", orig.installment_group);
        if (error) throw new Error(error.message);
        return { ok: true, scope: "group" as const };
      }
    }
    const { error } = await context.supabase
      .from("finance_transactions")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true, scope: "one" as const };
  });

// ───────────────────────────── Budgets
export const listBudgets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { month: string }) => d)
  .handler(async ({ context, data }): Promise<FinanceBudget[]> => {
    const month = firstOfMonth(new Date(data.month));
    const { data: rows, error } = await context.supabase
      .from("finance_budgets")
      .select("id, category_id, month, amount_cents")
      .eq("month", month);
    if (error) throw new Error(error.message);
    return (rows ?? []) as FinanceBudget[];
  });

export const upsertBudget = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { category_id: string; month: string; amount_cents: number }) => d)
  .handler(async ({ context, data }) => {
    const month = firstOfMonth(new Date(data.month));
    const { error } = await context.supabase
      .from("finance_budgets")
      .upsert(
        { category_id: data.category_id, month, amount_cents: data.amount_cents },
        { onConflict: "category_id,month" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ───────────────────────────── Savings Goals
export const listSavingsGoals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SavingsGoal[]> => {
    const { data, error } = await context.supabase
      .from("finance_savings_goals")
      .select("id, name, emoji, target_cents, current_cents, target_date, completed_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as SavingsGoal[];
  });

export const upsertSavingsGoal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    id?: string;
    name: string;
    emoji?: string | null;
    target_cents: number;
    current_cents?: number;
    target_date?: string | null;
  }) => d)
  .handler(async ({ context, data }) => {
    const payload: {
      name: string;
      emoji: string | null;
      target_cents: number;
      target_date: string | null;
      current_cents?: number;
      created_by?: string;
    } = {
      name: data.name,
      emoji: data.emoji ?? null,
      target_cents: data.target_cents,
      target_date: data.target_date ?? null,
    };
    if (data.current_cents !== undefined) payload.current_cents = data.current_cents;
    if (data.id) {
      const { error } = await context.supabase
        .from("finance_savings_goals")
        .update(payload)
        .eq("id", data.id);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    payload.created_by = context.userId;
    const { data: row, error } = await context.supabase
      .from("finance_savings_goals")
      .insert(payload)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

export const contributeToGoal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; amount_cents: number }) => d)
  .handler(async ({ context, data }) => {
    const { data: g, error: e1 } = await context.supabase
      .from("finance_savings_goals")
      .select("current_cents, target_cents, completed_at")
      .eq("id", data.id)
      .single();
    if (e1) throw new Error(e1.message);
    const newCurrent = Math.max(0, (g.current_cents ?? 0) + data.amount_cents);
    const completed = !g.completed_at && newCurrent >= (g.target_cents ?? 0)
      ? new Date().toISOString()
      : g.completed_at;
    const { error } = await context.supabase
      .from("finance_savings_goals")
      .update({ current_cents: newCurrent, completed_at: completed })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true, current_cents: newCurrent };
  });

export const deleteSavingsGoal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("finance_savings_goals")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ───────────────────────────── Debts
export const listDebts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Debt[]> => {
    const { data, error } = await context.supabase
      .from("finance_debts")
      .select("id, name, total_cents, paid_cents, installments_total, installments_paid, next_due_on, note")
      .order("next_due_on", { ascending: true, nullsFirst: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as Debt[];
  });

export const upsertDebt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    id?: string;
    name: string;
    total_cents: number;
    paid_cents?: number;
    installments_total?: number | null;
    installments_paid?: number;
    next_due_on?: string | null;
    note?: string | null;
  }) => d)
  .handler(async ({ context, data }) => {
    const payload: {
      name: string;
      total_cents: number;
      installments_total: number | null;
      next_due_on: string | null;
      note: string | null;
      paid_cents?: number;
      installments_paid?: number;
      created_by?: string;
    } = {
      name: data.name,
      total_cents: data.total_cents,
      installments_total: data.installments_total ?? null,
      next_due_on: data.next_due_on ?? null,
      note: data.note ?? null,
    };
    if (data.paid_cents !== undefined) payload.paid_cents = data.paid_cents;
    if (data.installments_paid !== undefined) payload.installments_paid = data.installments_paid;
    if (data.id) {
      const { error } = await context.supabase.from("finance_debts").update(payload).eq("id", data.id);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    payload.created_by = context.userId;
    const { data: row, error } = await context.supabase
      .from("finance_debts")
      .insert(payload)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

export const registerDebtPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; amount_cents: number; category_id?: string | null }) => d)
  .handler(async ({ context, data }) => {
    const { data: debt, error: e1 } = await context.supabase
      .from("finance_debts")
      .select("name, paid_cents, installments_paid, installments_total, total_cents")
      .eq("id", data.id)
      .single();
    if (e1) throw new Error(e1.message);
    const newPaid = Math.min(debt.total_cents, (debt.paid_cents ?? 0) + data.amount_cents);
    const newInstall = (debt.installments_paid ?? 0) + 1;
    const { error } = await context.supabase
      .from("finance_debts")
      .update({ paid_cents: newPaid, installments_paid: newInstall })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    // crea transacción asociada
    await context.supabase.from("finance_transactions").insert({
      occurred_on: new Date().toISOString().slice(0, 10),
      kind: "expense",
      amount_cents: data.amount_cents,
      category_id: data.category_id ?? null,
      note: `Pago deuda: ${debt.name}`,
      created_by: context.userId,
    });
    return { ok: true };
  });

export const deleteDebt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.from("finance_debts").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ───────────────────────────── AI: parse transaction text
export const parseTransactionWithAI = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { text: string }) => {
    if (!d || typeof d.text !== "string") throw new Error("text requerido");
    const text = d.text.trim();
    if (text.length === 0) throw new Error("text vacío");
    if (text.length > 500) throw new Error("text demasiado largo (máx 500)");
    return { text };
  })
  .handler(async ({ context, data }) => {
    const { data: cats, error } = await context.supabase
      .from("finance_categories")
      .select("id, name, kind, emoji")
      .order("sort_order", { ascending: true });
    if (error) throw new Error(error.message);
    const { parseTransactionText } = await import("./finance.server");
    return parseTransactionText(data.text, (cats ?? []) as FinanceCategory[]);
  });

// ───────────────────────────── Monthly summary
export const getMonthlySummary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { month: string }) => d)
  .handler(async ({ context, data }): Promise<MonthlySummary | null> => {
    const month = firstOfMonth(new Date(data.month));
    const { data: row, error } = await context.supabase
      .from("finance_monthly_summaries")
      .select("id, month, summary, highlights, created_at")
      .eq("month", month)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (row as MonthlySummary | null) ?? null;
  });

export const generateMonthlySummary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { month: string }) => d)
  .handler(async ({ data, context }): Promise<MonthlySummary> => {
    const month = firstOfMonth(new Date(data.month));
    const { generateAndStoreMonthlySummary } = await import("./finance.server");
    return generateAndStoreMonthlySummary(month, context.userId);
  });