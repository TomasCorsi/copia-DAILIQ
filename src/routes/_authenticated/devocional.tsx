import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { BookOpen, Copy, Share2, ChevronDown, ChevronUp, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { BlobCard } from "@/components/blob/BlobCard";
import { PageTransition } from "@/components/blob/PageTransition";
import type { Devotional } from "@/lib/devotional";
import { getTodayDevotionalServer, listRecentDevotionalsServer } from "@/lib/devotional.functions";

export const Route = createFileRoute("/_authenticated/devocional")({
  head: () => ({
    meta: [
      { title: "Devocional diario — DAILYQ" },
      { name: "description", content: "Un devocional nuevo cada día: versículo, reflexión, aplicación y pregunta para meditar." },
      { property: "og:title", content: "Devocional diario — DAILYQ" },
      { property: "og:description", content: "Un devocional nuevo cada día: versículo, reflexión, aplicación y pregunta para meditar." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://our-life-nest.lovable.app/devocional" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Devocional diario — DAILYQ" },
      { name: "twitter:description", content: "Un devocional nuevo cada día: versículo, reflexión, aplicación y pregunta para meditar." },
    ],
    links: [{ rel: "canonical", href: "https://our-life-nest.lovable.app/devocional" }],
  }),
  component: DevocionalPage,
});

function formatPlainText(d: Devotional) {
  return [
    `📖 Versículo del día`,
    `"${d.verse_text}" (${d.verse_reference})`,
    ``,
    `✨ Reflexión`,
    d.reflection,
    ``,
    `🙏 Para hoy`,
    d.application,
    ``,
    `💭 Pregunta`,
    d.question,
  ].join("\n");
}

function DevocionalPage() {
  const fetchToday = useServerFn(getTodayDevotionalServer);
  const fetchRecent = useServerFn(listRecentDevotionalsServer);
  const todayQ = useQuery({
    queryKey: ["devotional", "today"],
    queryFn: () => fetchToday(),
    staleTime: 30 * 60_000,
  });
  const recentQ = useQuery({
    queryKey: ["devotional", "recent", 14],
    queryFn: () => fetchRecent({ data: { limit: 14 } }),
    staleTime: 30 * 60_000,
  });
  const d = todayQ.data;
  const recent = recentQ.data ?? [];

  async function copy() {
    if (!d) return;
    await navigator.clipboard.writeText(formatPlainText(d));
    toast.success("Devocional copiado");
  }

  async function share() {
    if (!d) return;
    const text = formatPlainText(d);
    if (navigator.share) {
      try {
        await navigator.share({ title: "Versículo del día", text });
      } catch {
        /* user cancelled */
      }
    } else {
      await navigator.clipboard.writeText(text);
      toast.success("Copiado al portapapeles");
    }
  }

  return (
    <PageTransition>
      <div className="stagger-in space-y-6 pb-4">
        <header className="flex items-center gap-3 px-1">
          <Link
            to="/dashboard"
            className="grid h-9 w-9 place-items-center rounded-full bg-muted text-muted-foreground hover:text-foreground"
            aria-label="Volver"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
              {format(new Date(), "EEEE d 'de' MMMM", { locale: es })}
            </p>
            <h1 className="font-display text-3xl leading-tight">Devocional del día</h1>
          </div>
        </header>

        {!d ? (
          <BlobCard className="bg-[var(--blob-lavender)] p-6 text-[var(--ink)]">
            <p className="text-sm text-[var(--ink)]/80">Preparando tu devocional del día…</p>
          </BlobCard>
        ) : (
        <>
            <BlobCard tilt={-0.6} className="bg-[var(--blob-lavender)] p-6 text-[var(--ink)]">
              <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--ink)]/70">
                <BookOpen className="h-3.5 w-3.5" /> Versículo del día
              </p>
              <p className="mt-3 font-display text-2xl leading-snug">
                “{d.verse_text}”
              </p>
              <p className="mt-2 text-sm font-semibold text-[var(--ink)]/80">{d.verse_reference}</p>
            </BlobCard>

            <BlobCard tilt={0.6} className="bg-[var(--blob-sky)] p-6 text-[var(--ink)]">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--ink)]/70">
                ✨ Reflexión
              </p>
              <p className="mt-3 text-base leading-relaxed">{d.reflection}</p>
            </BlobCard>

            <BlobCard tilt={-0.4} className="bg-[var(--blob-sage)] p-6 text-[var(--ink)]">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--ink)]/70">
                🙏 Para hoy
              </p>
              <p className="mt-3 text-base leading-relaxed">{d.application}</p>
            </BlobCard>

            <BlobCard tilt={0.4} className="bg-[var(--blob-yellow)] p-6 text-[var(--ink)]">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--ink)]/70">
                💭 Pregunta para meditar
              </p>
              <p className="mt-3 text-base italic leading-relaxed">{d.question}</p>
            </BlobCard>

            <div className="flex gap-2 px-1">
              <button
                onClick={copy}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-muted px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted/70"
              >
                <Copy className="h-4 w-4" /> Copiar
              </button>
              <button
                onClick={share}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[var(--ink)] px-4 py-2.5 text-sm font-semibold text-background"
              >
                <Share2 className="h-4 w-4" /> Compartir
              </button>
            </div>
        </>
        )}

        <HistorySection items={recent} />
      </div>
    </PageTransition>
  );
}

function HistorySection({ items }: { items: Devotional[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  if (items.length === 0) return null;

  return (
    <section className="space-y-2 pt-2">
      <h2 className="px-1 font-display text-xl">Días anteriores</h2>
      <div className="space-y-2">
        {items.map((it) => {
          const open = expanded === it.id;
          return (
            <BlobCard key={it.id} className="bg-card overflow-hidden">
              <button
                onClick={() => setExpanded(open ? null : it.id)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    {format(parseISO(it.date), "EEE d MMM", { locale: es })}
                  </p>
                  <p className="truncate text-sm font-semibold text-foreground">{it.verse_reference}</p>
                </div>
                {open ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                )}
              </button>
              {open && (
                <div className="space-y-3 border-t border-border/40 px-4 py-4 text-sm text-foreground">
                  <p className="font-display text-base leading-snug">“{it.verse_text}”</p>
                  <p>
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Reflexión · </span>
                    {it.reflection}
                  </p>
                  <p>
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Para hoy · </span>
                    {it.application}
                  </p>
                  <p className="italic">
                    <span className="not-italic text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Pregunta · </span>
                    {it.question}
                  </p>
                </div>
              )}
            </BlobCard>
          );
        })}
      </div>
    </section>
  );
}