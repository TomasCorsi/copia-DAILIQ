import { createFileRoute } from "@tanstack/react-router";

function checkCronAuth(request: Request) {
  // Accept either the legacy x-cron-secret header OR the standard apikey
  // header containing the project's anon/publishable key. The anon key is
  // public and intended for this purpose.
  const expectedSecret = process.env.CRON_SECRET;
  const provided = request.headers.get("x-cron-secret");
  if (expectedSecret && provided === expectedSecret) return null;
  return new Response("Unauthorized", { status: 401 });
  return new Response("Unauthorized", { status: 401 });
}

/**
 * Cron endpoint called every minute. Finds events whose
 * (start_at - reminder_minutes) falls in the last few minutes and that
 * haven't been notified yet, then sends a web push to the owner (and the
 * partner when the event is shared).
 */
export const Route = createFileRoute("/api/public/hooks/send-event-reminders")({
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
          // Look back 15 minutes so a user that activates push shortly after
          // creating an instant event still gets the notification.
          const lookbackMs = 15 * 60 * 1000;
          const horizonIso = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
          const earliestIso = new Date(now.getTime() - lookbackMs).toISOString();

          const { data: events, error } = await supabaseAdmin
            .from("events")
            .select("id, title, location, start_at, created_by, shared_with_partner, reminder_minutes")
            .is("notified_at", null)
            .not("reminder_minutes", "is", null)
            .gte("start_at", earliestIso)
            .lte("start_at", horizonIso);
          if (error) throw error;

          const due = (events ?? []).filter((e) => {
            const start = new Date(e.start_at).getTime();
            const fireAt = start - (e.reminder_minutes ?? 0) * 60_000;
            return fireAt <= now.getTime() && start >= now.getTime() - lookbackMs;
          });
          if (due.length === 0) {
            const summary = { ok: true, checked: events?.length ?? 0, sent: 0 };
            await supabaseAdmin.from("cron_runs").insert({
              job_name: "send-event-reminders",
              payload: summary,
            });
            return Response.json(summary);
          }

          // Collect recipients per event.
          type Target = { userId: string; event: typeof due[number] };
          const targets: Target[] = [];
          const ownerIds = Array.from(new Set(due.map((e) => e.created_by)));
          // Optimization: get partners for all owners in a single query
          const { data: couples } = await supabaseAdmin
            .from("couples")
            .select("user_a, user_b")
            .or(`user_a.in.(${ownerIds.join(",")}),user_b.in.(${ownerIds.join(",")})`);
          
          const partnerByOwner = new Map<string, string | null>();
          for (const ownerId of ownerIds) {
            const couple = couples?.find(c => c.user_a === ownerId || c.user_b === ownerId);
            if (couple) {
              partnerByOwner.set(ownerId, couple.user_a === ownerId ? couple.user_b : couple.user_a);
            } else {
              partnerByOwner.set(ownerId, null);
            }
          }
          for (const e of due) {
            targets.push({ userId: e.created_by, event: e });
            if (e.shared_with_partner) {
              const pid = partnerByOwner.get(e.created_by);
              if (pid) targets.push({ userId: pid, event: e });
            }
          }

          const userIds = Array.from(new Set(targets.map((t) => t.userId)));
          const { data: subs } = await supabaseAdmin
            .from("push_subscriptions")
            .select("user_id, endpoint, p256dh, auth_key, application_server_key")
            .in("user_id", userIds);

          const subsByUser = new Map<
            string,
            { endpoint: string; p256dh: string; auth_key: string; application_server_key: string | null }[]
          >();
          for (const s of subs ?? []) {
            const arr = subsByUser.get(s.user_id) ?? [];
            arr.push(s);
            subsByUser.set(s.user_id, arr);
          }

          let sent = 0, gone = 0, failed = 0, attempts = 0;
          const attemptsByEvent = new Map<string, number>();
          const sentEventIds = new Set<string>();
          const failures: Array<{
            userId: string;
            eventId: string;
            host: string;
            status: number;
            statusText?: string;
            text?: string;
            error?: string;
          }> = [];
          for (const { userId, event } of targets) {
            const list = subsByUser.get(userId) ?? [];
            const start = new Date(event.start_at);
            const hh = String(start.getHours()).padStart(2, "0");
            const mm = String(start.getMinutes()).padStart(2, "0");
            const rm = event.reminder_minutes ?? 0;
            const when =
              rm === 0 ? "Ahora" :
              rm < 60 ? `En ${rm} min · ${hh}:${mm}` :
              rm === 60 ? `En 1 h · ${hh}:${mm}` :
              rm === 1440 ? `Mañana ${hh}:${mm}` :
              `${hh}:${mm}`;
            const body = event.location ? `${when} · ${event.location}` : when;
            for (const sub of list) {
              attempts++;
              attemptsByEvent.set(event.id, (attemptsByEvent.get(event.id) ?? 0) + 1);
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
                  userId,
                  eventId: event.id,
                  host: new URL(sub.endpoint).host,
                  status: 0,
                  error: "stale_vapid_key",
                });
                await supabaseAdmin.from("push_delivery_log").insert({
                  user_id: userId,
                  endpoint: sub.endpoint,
                  direction: "send",
                  source: "event",
                  status: 0,
                  error: "stale_vapid_key",
                  payload: {
                    title: `📅 ${event.title}`,
                    body,
                    url: `/calendario?eventId=${event.id}`,
                    tag: `event-${event.id}`,
                    entity: "event",
                    entityId: event.id,
                  },
                  payload_title: `📅 ${event.title}`,
                  tag: `event-${event.id}`,
                });
                continue;
              }
              const payload = {
                title: `📅 ${event.title}`,
                body,
                url: `/calendario?eventId=${event.id}`,
                tag: `event-${event.id}`,
                entity: "event",
                entityId: event.id,
              };
              const r = await sendWebPush(
                { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth_key },
                payload,
              );
              if (r.ok) {
                sent++;
                sentEventIds.add(event.id);
              }
              else {
                failed++;
                failures.push({
                  userId,
                  eventId: event.id,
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
                user_id: userId,
                endpoint: sub.endpoint,
                direction: "send",
                source: "event",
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

          // Mark as fired only when the push provider actually accepted at
          // least one attempt. If there were no subscribed devices (user
          // hadn't enabled push yet), leave notified_at NULL so the next
          // cron retries while the event is still inside the lookback
          // window — this is the main fix for "creé un evento al instante
          // y no llegó".
          const dueIds = Array.from(new Set(due.map((e) => e.id).filter((id) => sentEventIds.has(id))));
          if (dueIds.length) {
            await supabaseAdmin
              .from("events")
              .update({ notified_at: new Date().toISOString() })
              .in("id", dueIds);
          }

          // Bump last_push_sent_at on recipients with at least one successful send.
          if (sent > 0) {
            const recipientIds = Array.from(new Set(targets.map((t) => t.userId)));
            await supabaseAdmin
              .from("profiles")
              .update({ last_push_sent_at: new Date().toISOString() })
              .in("id", recipientIds);
          }

          const summary = {
            ok: true,
            checked: events?.length ?? 0,
            due: due.length,
            targets: targets.length,
            subscriptions: subs?.length ?? 0,
            attempts,
            sent,
            gone,
            failed,
            failures: failures.slice(0, 10),
          };
          await supabaseAdmin.from("cron_runs").insert({
            job_name: "send-event-reminders",
            payload: summary,
          });
          return Response.json(summary);
        } catch (err: any) {
          console.error("send-event-reminders error", err);
          return new Response(JSON.stringify({ ok: false, error: err?.message ?? String(err) }), {
            status: 500,
            headers: { "content-type": "application/json" },
          });
        }
      },
    },
  },
});