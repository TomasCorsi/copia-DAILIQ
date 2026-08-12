import { createFileRoute } from "@tanstack/react-router";

function checkCronAuth(request: Request) {
  const expectedSecret = process.env.CRON_SECRET;
  const provided = request.headers.get("x-cron-secret");
  if (expectedSecret && provided === expectedSecret) return null;
  return new Response("Unauthorized", { status: 401 });
}

/**
 * Cron endpoint called every minute by pg_cron.
 * Finds habits with reminder_time matching "now" in the owner's local timezone
 * that are not yet marked done today, and sends a web push to
 * all of the owner's subscriptions.
 */
export const Route = createFileRoute("/api/public/hooks/send-habit-reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const unauth = checkCronAuth(request);
        if (unauth) return unauth;
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { sendWebPush } = await import("@/lib/web-push.server");
          const serverVapidKey = process.env.VAPID_PUBLIC_KEY ?? "";

          const now = new Date();
          const localMinute = (timeZone: string) => {
            const parts = new Intl.DateTimeFormat("en-GB", {
              timeZone,
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            }).formatToParts(now);
            return `${parts.find((p) => p.type === "hour")?.value ?? "00"}:${parts.find((p) => p.type === "minute")?.value ?? "00"}:00`;
          };
          const localDate = (timeZone: string) => {
            const parts = new Intl.DateTimeFormat("en-CA", {
              timeZone,
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
            }).formatToParts(now);
            const y = parts.find((p) => p.type === "year")?.value ?? now.getUTCFullYear();
            const m = parts.find((p) => p.type === "month")?.value ?? "01";
            const d = parts.find((p) => p.type === "day")?.value ?? "01";
            return `${y}-${m}-${d}`;
          };

          // Pull habits with a reminder set; compare in the owner's local time.
          const { data: habits, error: hErr } = await supabaseAdmin
            .from("habits")
            .select("id, name, emoji, created_by, reminder_time")
            .eq("archived", false)
            .not("reminder_time", "is", null);
          if (hErr) throw hErr;
          if (!habits || habits.length === 0) {
            const summary = { ok: true, checked: 0, sent: 0 };
            await supabaseAdmin.from("cron_runs").insert({
              job_name: "send-habit-reminders",
              payload: summary,
            });
            return Response.json(summary);
          }

          const ownerIds = Array.from(new Set(habits.map((h) => h.created_by)));
          const { data: profiles } = await supabaseAdmin
            .from("profiles")
            .select("id, time_zone")
            .in("id", ownerIds);
          const tzByUser = new Map((profiles ?? []).map((p) => [p.id, p.time_zone || "America/Argentina/Buenos_Aires"]));
          const due = habits.filter((h) => {
            const tz = tzByUser.get(h.created_by) ?? "America/Argentina/Buenos_Aires";
            return h.reminder_time === localMinute(tz);
          });
          if (due.length === 0) {
            const summary = { ok: true, checked: habits.length, due: 0, sent: 0 };
            await supabaseAdmin.from("cron_runs").insert({
              job_name: "send-habit-reminders",
              payload: summary,
            });
            return Response.json(summary);
          }

          // Filter out habits already marked done today.
          const ids = due.map((h) => h.id);
          const localDates = Array.from(new Set(due.map((h) => localDate(tzByUser.get(h.created_by) ?? "America/Argentina/Buenos_Aires"))));
          const { data: doneLogs } = await supabaseAdmin
            .from("habit_logs")
            .select("habit_id, date")
            .in("habit_id", ids)
            .in("date", localDates)
            .eq("status", "done");
          const doneSet = new Set((doneLogs ?? []).map((l) => `${l.habit_id}:${l.date}`));
          const pending = due.filter((h) => {
            const day = localDate(tzByUser.get(h.created_by) ?? "America/Argentina/Buenos_Aires");
            return !doneSet.has(`${h.id}:${day}`);
          });
          if (pending.length === 0) {
            const summary = { ok: true, checked: habits.length, due: due.length, sent: 0 };
            await supabaseAdmin.from("cron_runs").insert({
              job_name: "send-habit-reminders",
              payload: summary,
            });
            return Response.json(summary);
          }

          // Group by owner.
          const byUser = new Map<string, typeof pending>();
          for (const h of pending) {
            const arr = byUser.get(h.created_by) ?? [];
            arr.push(h);
            byUser.set(h.created_by, arr);
          }

          const userIds = Array.from(byUser.keys());
          const { data: subs } = await supabaseAdmin
            .from("push_subscriptions")
            .select("user_id, endpoint, p256dh, auth_key, application_server_key")
            .in("user_id", userIds);

          let sent = 0, gone = 0, failed = 0, attempts = 0;
          const failures: Array<{
            userId: string;
            habitId: string;
            host: string;
            status: number;
            statusText?: string;
            text?: string;
            error?: string;
          }> = [];
          for (const sub of subs ?? []) {
            const userHabits = byUser.get(sub.user_id) ?? [];
            for (const h of userHabits) {
              attempts++;
              if (
                serverVapidKey &&
                sub.application_server_key &&
                sub.application_server_key !== serverVapidKey
              ) {
                failed++;
                gone++;
                await supabaseAdmin
                  .from("push_subscriptions")
                  .delete()
                  .eq("endpoint", sub.endpoint);
                failures.push({
                  userId: sub.user_id,
                  habitId: h.id,
                  host: new URL(sub.endpoint).host,
                  status: 0,
                  error: "stale_vapid_key",
                });
                await supabaseAdmin.from("push_delivery_log").insert({
                  user_id: sub.user_id,
                  endpoint: sub.endpoint,
                  direction: "send",
                  source: "habit",
                  status: 0,
                  error: "stale_vapid_key",
                  payload: {
                    title: `${h.emoji ?? "✅"} ${h.name}`,
                    body: "Es la hora de tu hábito",
                    url: "/habitos",
                    tag: `habit-${h.id}-${localDate(tzByUser.get(sub.user_id) ?? "America/Argentina/Buenos_Aires")}`,
                    entity: "habit",
                    entityId: h.id,
                  },
                  payload_title: `${h.emoji ?? "✅"} ${h.name}`,
                  tag: `habit-${h.id}-${localDate(tzByUser.get(sub.user_id) ?? "America/Argentina/Buenos_Aires")}`,
                });
                continue;
              }
              const habitDay = localDate(tzByUser.get(sub.user_id) ?? "America/Argentina/Buenos_Aires");
              const payload = {
                title: `${h.emoji ?? "✅"} ${h.name}`,
                body: "Es la hora de tu hábito",
                url: "/habitos",
                tag: `habit-${h.id}-${habitDay}`,
                entity: "habit",
                entityId: h.id,
              };
              const r = await sendWebPush(
                { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth_key },
                payload,
              );
              if (r.ok) sent++;
              else {
                failed++;
                failures.push({
                  userId: sub.user_id,
                  habitId: h.id,
                  host: r.endpointHost,
                  status: r.status,
                  statusText: r.statusText,
                  text: r.text,
                  error: r.error,
                });
              }
              if (r.gone) {
                gone++;
                await supabaseAdmin.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
              }
              await supabaseAdmin.from("push_delivery_log").insert({
                user_id: sub.user_id,
                endpoint: sub.endpoint,
                direction: "send",
                source: "habit",
                status: r.status,
                status_text: r.statusText ?? null,
                provider_body: r.text ?? null,
                error: r.error ?? null,
                payload,
                payload_title: payload.title,
                tag: payload.tag,
              });
            }
          }

          if (sent > 0) {
            const recipientIds = Array.from(new Set((subs ?? []).map((s) => s.user_id)));
            await supabaseAdmin
              .from("profiles")
              .update({ last_push_sent_at: new Date().toISOString() })
              .in("id", recipientIds);
          }
          const summary = {
            ok: true,
            checked: habits.length,
            due: due.length,
            pending: pending.length,
            subscriptions: subs?.length ?? 0,
            attempts,
            sent,
            gone,
            failed,
            failures: failures.slice(0, 10),
          };
          await supabaseAdmin.from("cron_runs").insert({
            job_name: "send-habit-reminders",
            payload: summary,
          });
          return Response.json(summary);
        } catch (err: any) {
          console.error("send-habit-reminders error", err);
          return new Response(JSON.stringify({ ok: false, error: err?.message ?? String(err) }), {
            status: 500,
            headers: { "content-type": "application/json" },
          });
        }
      },
    },
  },
});