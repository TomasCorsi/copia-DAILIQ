import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Internal helper: increment progress for all achievements with given source,
// update user_achievements rows, accumulate XP into user_stats, return unlocked levels.
export async function applyProgress(
  supabase: any,
  userId: string,
  source: string,
  increment: number,
): Promise<{ unlocked: { key: string; name: string; level: number; xp: number }[]; xpGained: number }> {
  if (increment <= 0) return { unlocked: [], xpGained: 0 };

  const { data: achs } = await supabase.from("achievements").select("*").eq("source", source);
  if (!achs || achs.length === 0) return { unlocked: [], xpGained: 0 };

  const unlocked: { key: string; name: string; level: number; xp: number }[] = [];
  let xpGained = 0;

  for (const ach of achs) {
    const { data: existing } = await supabase
      .from("user_achievements")
      .select("*")
      .eq("user_id", userId)
      .eq("achievement_key", ach.key)
      .maybeSingle();
    const prevLevel = existing?.level ?? 0;
    const newProgress = (existing?.progress ?? 0) + increment;
    let newLevel = prevLevel;
    const targets: number[] = ach.targets;
    const rewards: number[] = ach.xp_rewards;
    while (newLevel < ach.max_level && newProgress >= targets[newLevel]) {
      newLevel++;
      const reward = rewards[newLevel - 1] ?? 0;
      xpGained += reward;
      unlocked.push({ key: ach.key, name: ach.name, level: newLevel, xp: reward });
    }
    const upsert = {
      user_id: userId,
      achievement_key: ach.key,
      progress: newProgress,
      level: newLevel,
      unlocked_at: newLevel > 0 ? existing?.unlocked_at ?? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    };
    if (existing) {
      await supabase.from("user_achievements").update(upsert).eq("id", existing.id);
    } else {
      await supabase.from("user_achievements").insert(upsert);
    }
  }

  // Update user_stats XP / level
  if (xpGained > 0) {
    const { data: stats } = await supabase.from("user_stats").select("*").eq("user_id", userId).maybeSingle();
    const newXP = (stats?.total_xp ?? 0) + xpGained;
    // Level: every 1000 xp = 1 level (simple curve)
    const newLvl = Math.max(1, Math.floor(newXP / 1000) + 1);
    if (stats) {
      await supabase.from("user_stats").update({ total_xp: newXP, level: newLvl, updated_at: new Date().toISOString() }).eq("user_id", userId);
    } else {
      await supabase.from("user_stats").insert({ user_id: userId, total_xp: newXP, level: newLvl });
    }
  }
  return { unlocked, xpGained };
}

// Update streak: pass today's date string. If yesterday active -> +1, else reset to 1.
export async function bumpStreak(supabase: any, userId: string) {
  const today = new Date().toISOString().slice(0, 10);
  const { data: stats } = await supabase.from("user_stats").select("*").eq("user_id", userId).maybeSingle();
  const last = stats?.last_active_date;
  if (last === today) return stats;
  let current = 1;
  if (last) {
    const lastDate = new Date(last);
    const diff = Math.round((new Date(today).getTime() - lastDate.getTime()) / 86400000);
    current = diff === 1 ? (stats.current_streak ?? 0) + 1 : 1;
  }
  const longest = Math.max(stats?.longest_streak ?? 0, current);
  const payload = { user_id: userId, current_streak: current, longest_streak: longest, last_active_date: today, updated_at: new Date().toISOString() };
  if (stats) {
    await supabase.from("user_stats").update(payload).eq("user_id", userId);
  } else {
    await supabase.from("user_stats").insert(payload);
  }
  // streak achievement
  await applyProgress(supabase, userId, "streak", current - (stats?.current_streak ?? 0));
  return { ...stats, ...payload };
}

// ============ PUBLIC server fns ============

export const getMyStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("user_stats").select("*").eq("user_id", context.userId).maybeSingle();
    return data ?? { user_id: context.userId, total_xp: 0, level: 1, current_streak: 0, longest_streak: 0, last_active_date: null };
  });

export const listAchievements = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [{ data: catalog }, { data: mine }] = await Promise.all([
      context.supabase.from("achievements").select("*").order("category"),
      context.supabase.from("user_achievements").select("*").eq("user_id", context.userId),
    ]);
    const byKey = new Map<string, any>();
    (mine ?? []).forEach((m: any) => byKey.set(m.achievement_key, m));
    return (catalog ?? []).map((a: any) => ({ ...a, mine: byKey.get(a.key) ?? { level: 0, progress: 0 } }));
  });