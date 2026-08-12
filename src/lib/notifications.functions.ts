import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Persist the current browser notification permission state on the user's
 * profile so we can show warnings later when the user opens the app on a
 * device that has push disabled.
 */
export const updateNotifPermission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ permission: z.enum(["default", "granted", "denied", "unsupported"]) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("profiles")
      .update({ notif_permission: data.permission })
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Log a single push lifecycle event for the current user. Used by the client
 * to make it visible in the "Notificaciones" diagnostic panel why a step
 * failed (permission denied, SW timeout, save 401, etc.) without requiring
 * the user to share devtools logs.
 */
export const logPushDiagnostic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        stage: z.string().min(1).max(64),
        level: z.enum(["info", "warn", "error"]).default("info"),
        message: z.string().max(500).optional().nullable(),
        user_agent: z.string().max(500).optional().nullable(),
        endpoint: z.string().max(2000).optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("push_diagnostics").insert({
      user_id: context.userId,
      stage: data.stage,
      level: data.level,
      message: data.message ?? null,
      user_agent: data.user_agent ?? null,
      endpoint: data.endpoint ?? null,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listPushDiagnostics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("push_diagnostics")
      .select("id, stage, level, message, created_at, endpoint")
      .order("created_at", { ascending: false })
      .limit(15);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

/**
 * Diagnostic snapshot for the "Notificaciones" panel in Ajustes.
 * Returns the saved permission state, last push timestamp, and the
 * most recent cron run timestamp so the UI can show "Último chequeo: hace X min".
 */
export const getNotifDiagnostics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [{ data: profile }, { data: runs }, { count: subsCount }, { data: deliveries }] = await Promise.all([
      context.supabase
        .from("profiles")
        .select("notif_permission, last_push_sent_at, time_zone")
        .eq("id", context.userId)
        .maybeSingle(),
      context.supabase
        .from("cron_runs")
        .select("job_name, ran_at, payload")
        .in("job_name", ["send-event-reminders", "send-habit-reminders"])
        .order("ran_at", { ascending: false })
        .limit(10),
      context.supabase
        .from("push_subscriptions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", context.userId),
      context.supabase
        .from("push_delivery_log")
        .select("direction, source, status, error, created_at, endpoint, payload_title, tag")
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);
    const lastEventRun = (runs ?? []).find((r) => r.job_name === "send-event-reminders") ?? null;
    const lastHabitRun = (runs ?? []).find((r) => r.job_name === "send-habit-reminders") ?? null;
    const lastSent = (deliveries ?? []).find((d) => d.direction === "send") ?? null;
    const lastReceived = (deliveries ?? []).find((d) => d.direction === "received") ?? null;
    const lastError = (deliveries ?? []).find((d) => d.error || (typeof d.status === "number" && d.status >= 400)) ?? null;
    return {
      notif_permission: profile?.notif_permission ?? null,
      time_zone: profile?.time_zone ?? null,
      last_push_sent_at: profile?.last_push_sent_at ?? null,
      subscriptions_count: subsCount ?? 0,
      last_event_cron_at: lastEventRun?.ran_at ?? null,
      last_habit_cron_at: lastHabitRun?.ran_at ?? null,
      last_event_cron_payload: lastEventRun?.payload ?? null,
      last_habit_cron_payload: lastHabitRun?.payload ?? null,
      last_delivery_sent_at: lastSent?.created_at ?? null,
      last_delivery_received_at: lastReceived?.created_at ?? null,
      last_delivery_error: lastError ?? null,
    };
  });