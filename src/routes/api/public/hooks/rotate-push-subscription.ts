import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Body = z.object({
  oldEndpoint: z.string().url().nullable().optional(),
  endpoint: z.string().url(),
  p256dh: z.string().min(1),
  auth: z.string().min(1),
  application_server_key: z.string().optional().nullable(),
});

/**
 * Public endpoint called by the Service Worker on `pushsubscriptionchange`.
 * Updates the existing `push_subscriptions` row keyed by the old endpoint so
 * the user keeps receiving notifications after a silent FCM/APNS rotation.
 *
 * Unauthenticated by design: a service worker that wakes up from a system
 * event has no Supabase session. The only side effect is replacing one
 * endpoint with another for the same user, which is harmless if abused
 * (the old endpoint is no longer valid anyway). We never expose data.
 */
export const Route = createFileRoute("/api/public/hooks/rotate-push-subscription")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: z.infer<typeof Body>;
        try {
          body = Body.parse(await request.json());
        } catch {
          return new Response("Bad request", { status: 400 });
        }
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          if (body.oldEndpoint) {
            // Replace the row in place. If no row matches the old endpoint we
            // silently insert nothing — the client-side auto-subscribe will
            // create it next time the user opens the app.
            const { data: existing } = await supabaseAdmin
              .from("push_subscriptions")
              .select("user_id")
              .eq("endpoint", body.oldEndpoint)
              .maybeSingle();
            if (existing?.user_id) {
              await supabaseAdmin
                .from("push_subscriptions")
                .delete()
                .eq("endpoint", body.oldEndpoint);
              await supabaseAdmin.from("push_subscriptions").upsert(
                {
                  user_id: existing.user_id,
                  endpoint: body.endpoint,
                  p256dh: body.p256dh,
                  auth_key: body.auth,
                  application_server_key: body.application_server_key ?? null,
                },
                { onConflict: "endpoint" },
              );
            }
          }
          return Response.json({ ok: true });
        } catch (err: any) {
          return new Response(
            JSON.stringify({ ok: false, error: err?.message ?? String(err) }),
            { status: 500, headers: { "content-type": "application/json" } },
          );
        }
      },
    },
  },
});