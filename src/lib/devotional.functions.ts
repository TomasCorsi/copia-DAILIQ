import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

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

export const getTodayDevotionalServer = createServerFn({ method: "GET" }).handler(async () => {
  const { ensureTodayDevotional } = await import("./devotional.server");
  const today = todayISOInTZ();
  const row = await ensureTodayDevotional(today);
  return {
    id: `${row.date}`,
    date: row.date,
    verse_text: row.verse_text,
    verse_reference: row.verse_reference,
    reflection: row.reflection,
    application: row.application,
    question: row.question,
  };
});

export const listRecentDevotionalsServer = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ limit: z.number().int().min(1).max(60).default(14) }).parse(input))
  .handler(async ({ data }) => {
    const { createClient } = await import("@supabase/supabase-js");
    const supa = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    });
    const today = todayISOInTZ();
    const { data: rows } = await supa
      .from("daily_devotionals")
      .select("*")
      .lt("date", today)
      .order("date", { ascending: false })
      .limit(data.limit);
    return (rows ?? []).map((r) => ({
      id: r.date,
      date: r.date,
      verse_text: r.verse_text,
      verse_reference: r.verse_reference,
      reflection: r.reflection,
      application: r.application,
      question: r.question,
    }));
  });