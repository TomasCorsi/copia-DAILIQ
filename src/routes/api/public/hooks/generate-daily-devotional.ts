import { createFileRoute } from "@tanstack/react-router";

function checkCronAuth(request: Request) {
  const expectedSecret = process.env.CRON_SECRET;
  const expectedApiKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  const provided = request.headers.get("x-cron-secret");
  const apiKey = request.headers.get("apikey");
  if (expectedSecret && provided === expectedSecret) return null;
  if (expectedApiKey && apiKey === expectedApiKey) return null;
  return new Response("Unauthorized", { status: 401 });
}

function todayISOInTZ(tz = "America/Argentina/Buenos_Aires"): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "1970";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

/** Cron diario: genera y guarda el devocional del día si aún no existe. */
export const Route = createFileRoute("/api/public/hooks/generate-daily-devotional")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const unauth = checkCronAuth(request);
        if (unauth) return unauth;
        try {
          const { ensureTodayDevotional } = await import("@/lib/devotional.server");
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const today = todayISOInTZ();
          const row = await ensureTodayDevotional(today);
          const summary = { ok: true, date: today, reference: row.verse_reference };
          await supabaseAdmin.from("cron_runs").insert({
            job_name: "generate-daily-devotional",
            payload: summary,
          });
          return Response.json(summary);
        } catch (err: any) {
          console.error("generate-daily-devotional error", err);
          return new Response(JSON.stringify({ ok: false, error: err?.message ?? String(err) }), {
            status: 500,
            headers: { "content-type": "application/json" },
          });
        }
      },
    },
  },
});