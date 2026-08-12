import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { applyProgress } from "./gamification.functions";

export const listGoals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("goals")
      .select("*, goal_subtasks(*)")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  });

const goalInput = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  category: z.enum(["personal", "carrera", "salud", "finanzas", "viajes", "ministerio"]).default("personal"),
  image_url: z.string().nullable().optional(),
  target_date: z.string().nullable().optional(),
  status: z.enum(["active", "completed", "paused"]).default("active"),
  progress_override: z.number().int().nullable().optional(),
  shared_with_partner: z.boolean().optional(),
});
export const upsertGoal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => goalInput.parse(d))
  .handler(async ({ data, context }) => {
    const payload = { ...data, created_by: context.userId };
    const wasCompleted = data.id
      ? (await context.supabase.from("goals").select("status").eq("id", data.id).maybeSingle()).data?.status === "completed"
      : false;
    const { data: row, error } = data.id
      ? await context.supabase.from("goals").update(payload).eq("id", data.id).select().single()
      : await context.supabase.from("goals").insert(payload).select().single();
    if (error) throw new Error(error.message);
    if (!wasCompleted && data.status === "completed") {
      await applyProgress(context.supabase, context.userId, "goal_done", 1);
    }
    return row;
  });

export const deleteGoal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("goals").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const subtaskInput = z.object({
  id: z.string().uuid().optional(),
  goal_id: z.string().uuid(),
  title: z.string().min(1),
  completed: z.boolean().default(false),
  order_index: z.number().int().default(0),
});
export const upsertSubtask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => subtaskInput.parse(d))
  .handler(async ({ data, context }) => {
    const { data: row, error } = data.id
      ? await context.supabase.from("goal_subtasks").update(data).eq("id", data.id).select().single()
      : await context.supabase.from("goal_subtasks").insert(data).select().single();
    if (error) throw new Error(error.message);
    return row;
  });

export const deleteSubtask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("goal_subtasks").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });