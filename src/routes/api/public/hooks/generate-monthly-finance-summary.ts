import { createFileRoute } from "@tanstack/react-router";

function checkCronAuth(request: Request) {
  const expected = process.env.CRON_SECRET;
  if (!expected) return new Response("CRON_SECRET no configurado", { status: 503 });
  const provided = request.headers.get("x-cron-secret");
  if (provided !== expected) return new Response("Unauthorized", { status: 401 });
  return null;
}

/**
 * Cron mensual: día 1 a las 6 AM UTC. Genera el resumen IA del mes anterior.
 * Itera por usuario para no mezclar finanzas entre cuentas.
 */
export const Route = createFileRoute("/api/public/hooks/generate-monthly-finance-summary")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const unauth = checkCronAuth(request);
        if (unauth) return unauth;
        try {
          const now = new Date();
          const prev = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
          const month = prev.toISOString().slice(0, 10);
          const monthStart = month;
          const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
            .toISOString().slice(0, 10);
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { generateAndStoreMonthlySummary } = await import("@/lib/finance.server");
          const { data: rows, error } = await supabaseAdmin
            .from("finance_transactions")
            .select("created_by")
            .gte("occurred_on", monthStart)
            .lt("occurred_on", monthEnd);
          if (error) throw error;
          const userIds = Array.from(new Set((rows ?? []).map((r) => r.created_by).filter(Boolean)));
          const results = [] as Array<{ user_id: string; id: string }>;
          for (const uid of userIds) {
            try {
              const s = await generateAndStoreMonthlySummary(month, uid as string);
              results.push({ user_id: uid as string, id: s.id });
            } catch (e) {
              console.error("monthly summary failed for", uid, e);
            }
          }
          return Response.json({ ok: true, month, generated: results.length });
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          console.error("generate-monthly-finance-summary error", message);
          return new Response(JSON.stringify({ ok: false, error: message }), {
            status: 500,
            headers: { "content-type": "application/json" },
          });
        }
      },
    },
  },
});