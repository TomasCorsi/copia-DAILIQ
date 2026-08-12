import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { applyProgress, bumpStreak } from "./gamification.functions";

export const listHabits = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("habits")
      .select("*, habit_logs(id, date, status, created_by)")
      .eq("archived", false)
      .order("order_index", { ascending: true });
    if (error) throw new Error(error.message);
    return data;
  });

const habitInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1),
  emoji: z.string().nullable().optional(),
  color: z.string().default("#22c55e"),
  frequency: z.enum(["daily", "weekdays", "weekly"]).default("daily"),
  target_per_week: z.number().int().nullable().optional(),
  order_index: z.number().int().default(0),
  reminder_time: z.string().nullable().optional(),
  is_shared: z.boolean().default(false),
});
export const upsertHabit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => habitInput.parse(d))
  .handler(async ({ data, context }) => {
    const payload = { ...data, created_by: context.userId };
    const { data: row, error } = data.id
      ? await context.supabase.from("habits").update(payload).eq("id", data.id).select().single()
      : await context.supabase.from("habits").insert(payload).select().single();
    if (error) throw new Error(error.message);
    return row;
  });

export const deleteHabit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("habits").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const toggleHabitLog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      habit_id: z.string().uuid(),
      date: z.string(),
      status: z.enum(["done", "failed", "none"]),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: existing } = await context.supabase
      .from("habit_logs")
      .select("*")
      .eq("habit_id", data.habit_id)
      .eq("date", data.date)
      .eq("created_by", context.userId)
      .maybeSingle();
    let unlocks: any = { unlocked: [], xpGained: 0 };
    let awardBaseXP = false;
    if (data.status === "none") {
      if (existing) await context.supabase.from("habit_logs").delete().eq("id", existing.id);
    } else if (existing) {
      await context.supabase.from("habit_logs").update({ status: data.status }).eq("id", existing.id);
      if (data.status === "done" && existing.status !== "done") {
        unlocks = await applyProgress(context.supabase, context.userId, "habit_done", 1);
        await bumpStreak(context.supabase, context.userId);
        awardBaseXP = true;
      }
    } else {
      await context.supabase.from("habit_logs").insert({
        habit_id: data.habit_id,
        date: data.date,
        status: data.status,
        created_by: context.userId,
      });
      if (data.status === "done") {
        unlocks = await applyProgress(context.supabase, context.userId, "habit_done", 1);
        await bumpStreak(context.supabase, context.userId);
        awardBaseXP = true;
        const hour = new Date().getHours();
        if (hour < 8) {
          const extra = await applyProgress(context.supabase, context.userId, "early_log", 1);
          unlocks.unlocked.push(...extra.unlocked);
          unlocks.xpGained += extra.xpGained;
        }
      }
    }
    // Base XP per habit done (guaranteed, even if achievements catalog is empty)
    if (awardBaseXP) {
      const BASE_XP = 10;
      const { data: stats } = await context.supabase
        .from("user_stats").select("*").eq("user_id", context.userId).maybeSingle();
      const newXP = (stats?.total_xp ?? 0) + BASE_XP;
      const newLvl = Math.max(1, Math.floor(newXP / 1000) + 1);
      if (stats) {
        await context.supabase.from("user_stats")
          .update({ total_xp: newXP, level: newLvl, updated_at: new Date().toISOString() })
          .eq("user_id", context.userId);
      } else {
        await context.supabase.from("user_stats")
          .insert({ user_id: context.userId, total_xp: newXP, level: newLvl });
      }
      unlocks.xpGained += BASE_XP;
    }
    return unlocks;
  });