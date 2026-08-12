import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Body = z.object({
  endpoint: z.string().url(),
  direction: z.enum(["received", "click"]),
  source: z.enum(["test", "event", "habit", "unknown"]).default("unknown"),
  status: z.number().int().optional().nullable(),
  error: z.string().max(1000).optional().nullable(),
  payload: z.record(z.string(), z.unknown()).optional().nullable(),
});

export const Route = createFileRoute("/api/public/hooks/push-received")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: z.infer<typeof Body>;
        try {
          body = Body.parse(await request.json());
        } catch (err: any) {
          return Response.json({ ok: false, error: err?.message ?? "bad_request" }, { status: 400 });
        }
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: sub, error: subError } = await supabaseAdmin
            .from("push_subscriptions")
            .select("user_id")
            .eq("endpoint", body.endpoint)
            .maybeSingle();
          if (subError) throw subError;
          if (!sub?.user_id) {
            return Response.json({ ok: false, error: "subscription_not_found" }, { status: 404 });
          }
          const payloadTitle = typeof body.payload?.title === "string" ? body.payload.title : null;
          const tag = typeof body.payload?.tag === "string" ? body.payload.tag : null;
          const payloadJson = body.payload ? JSON.parse(JSON.stringify(body.payload)) : null;
          const { error } = await supabaseAdmin.from("push_delivery_log").insert({
            user_id: sub.user_id,
            endpoint: body.endpoint,
            direction: body.direction,
            source: body.source,
            status: body.status ?? (body.error ? 500 : 200),
            error: body.error ?? null,
            payload: payloadJson,
            payload_title: payloadTitle,
            tag,
          });
          if (error) throw error;
          return Response.json({ ok: true });
        } catch (err: any) {
          return Response.json({ ok: false, error: err?.message ?? String(err) }, { status: 500 });
        }
      },
    },
  },
});