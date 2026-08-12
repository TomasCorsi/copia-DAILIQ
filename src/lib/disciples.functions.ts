import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const PASTORAL_TYPES = ["pastoral", "seguimiento", "consejeria"] as const;

export const listDisciples = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: disciples, error } = await context.supabase
      .from("ministry_disciples")
      .select("*")
      .eq("user_id", context.userId)
      .order("name", { ascending: true });
    if (error) throw new Error(error.message);
    const list = disciples ?? [];
    if (list.length === 0) return [];
    const ids = list.map((d: any) => d.id);
    const { data: items } = await context.supabase
      .from("ministry_items")
      .select("id, disciple_id, type, scheduled_at, created_at, mood, notes, title")
      .in("disciple_id", ids)
      .in("type", PASTORAL_TYPES as unknown as string[]);
    const byDisc: Record<string, any[]> = {};
    for (const it of items ?? []) {
      const k = it.disciple_id as string;
      (byDisc[k] ||= []).push(it);
    }
    return list.map((d: any) => {
      const its = byDisc[d.id] ?? [];
      its.sort((a, b) => {
        const ta = new Date(a.scheduled_at ?? a.created_at).getTime();
        const tb = new Date(b.scheduled_at ?? b.created_at).getTime();
        return tb - ta;
      });
      const last = its[0];
      return {
        ...d,
        pastoral_count: its.length,
        last_pastoral_at: last ? (last.scheduled_at ?? last.created_at) : null,
        last_mood: last?.mood ?? null,
      };
    });
  });

export const listDiscipleHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ disciple_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("ministry_items")
      .select("*")
      .eq("disciple_id", data.disciple_id)
      .order("scheduled_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

const discipleInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1),
  age_group: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  started_at: z.string().nullable().optional(),
  birthday: z.string().nullable().optional(),
});

export const upsertDisciple = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => discipleInput.parse(d))
  .handler(async ({ data, context }) => {
    const payload = { ...data, user_id: context.userId };
    const { data: row, error } = data.id
      ? await context.supabase.from("ministry_disciples").update(payload).eq("id", data.id).select().single()
      : await context.supabase.from("ministry_disciples").insert(payload).select().single();
    if (error) throw new Error(error.message);
    return row;
  });

export const deleteDisciple = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("ministry_disciples").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });