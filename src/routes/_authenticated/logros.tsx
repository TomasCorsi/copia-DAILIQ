import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { motion } from "framer-motion";
import { listAchievements, getMyStats } from "@/lib/gamification.functions";
import { Trophy, Flame, Lock, Sparkles } from "lucide-react";
import { BlobCard } from "@/components/blob/BlobCard";
import { PageTransition } from "@/components/blob/PageTransition";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/logros")({
  head: () => ({
    meta: [
      { title: "Logros — DAILYQ" },
      { name: "description", content: "Desbloqueá logros y niveles a medida que sostenés tus hábitos y metas." },
      { property: "og:title", content: "Logros — DAILYQ" },
      { property: "og:description", content: "Desbloqueá logros y niveles a medida que sostenés tus hábitos y metas." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://our-life-nest.lovable.app/logros" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Logros — DAILYQ" },
      { name: "twitter:description", content: "Desbloqueá logros y niveles a medida que sostenés tus hábitos y metas." },
    ],
    links: [{ rel: "canonical", href: "https://our-life-nest.lovable.app/logros" }],
  }),
  component: Page,
  loader: ({ context }) => {
    const qc = context.queryClient;
    qc.prefetchQuery({ queryKey: ["achievements"], queryFn: () => listAchievements(), staleTime: 5 * 60_000 });
    qc.prefetchQuery({ queryKey: ["stats"], queryFn: () => getMyStats(), staleTime: 60_000 });
  },
});

const TILE_COLORS = [
  "var(--blob-yellow)",
  "var(--blob-sage)",
  "var(--blob-pink)",
  "var(--blob-sky)",
  "var(--blob-lavender)",
  "var(--blob-coral)",
];

function Page() {
  const fetchA = useServerFn(listAchievements);
  const fetchS = useServerFn(getMyStats);
  const a = useQuery({ queryKey: ["achievements"], queryFn: () => fetchA() });
  const s = useQuery({ queryKey: ["stats"], queryFn: () => fetchS() });
  const stats = s.data ?? ({} as any);
  const list = a.data ?? [];
  const unlocked = list.filter((x: any) => x.mine.level > 0).length;
  const xp = stats.total_xp ?? 0;
  const pct = (xp % 1000) / 1000;

  return (
    <PageTransition>
      <div className="space-y-6">
        <header className="px-1">
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Tu progreso</p>
          <h1 className="mt-1 font-display text-4xl text-balance">Logros <span className="italic">y rachas</span></h1>
        </header>

        <BlobCard className="bg-[var(--blob-pink)] p-6 text-[var(--ink)]">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] opacity-70">Nivel</p>
              <p className="font-display text-6xl leading-none">{stats.level ?? 1}</p>
              <p className="mt-2 text-xs opacity-80">{xp} XP · {unlocked}/{list.length} logros</p>
            </div>
            <div className="flex items-center gap-2 rounded-full bg-[var(--ink)] px-3 py-1.5 text-background">
              <Flame className="h-4 w-4" strokeWidth={1.7} />
              <span className="font-bold tabular-nums">{stats.current_streak ?? 0}</span>
            </div>
          </div>
          <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[var(--ink)]/15">
            <motion.span
              initial={{ width: 0 }}
              animate={{ width: `${pct * 100}%` }}
              transition={{ duration: 1, ease: "easeOut" }}
              className="block h-full bg-[var(--ink)]"
            />
          </div>
          <p className="mt-1 text-right text-[10px] opacity-70">
            {1000 - (xp % 1000)} XP para nivel {(stats.level ?? 1) + 1}
          </p>
        </BlobCard>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {list.map((a: any, i: number) => {
            const lvl = a.mine.level;
            const target = a.targets[Math.min(lvl, a.max_level - 1)];
            const p = Math.min(100, Math.round((a.mine.progress / target) * 100));
            const locked = lvl === 0;
            const color = TILE_COLORS[i % TILE_COLORS.length];
            const tilt = (i % 3) - 1;
            return (
              <BlobCard
                key={a.key}
                tilt={tilt}
                interactive
                className={cn("flex flex-col items-start gap-3 p-4", locked && "opacity-70")}
                style={{ background: locked ? "var(--muted)" : color, color: "var(--ink)" }}
              >
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[var(--ink)]/10">
                  {locked ? <Lock className="h-5 w-5" strokeWidth={1.6} /> : <Trophy className="h-5 w-5" strokeWidth={1.6} />}
                </div>
                <div className="w-full">
                  <p className="font-display text-lg leading-tight uppercase tracking-tight">{a.name}</p>
                  <p className="mt-0.5 text-[11px] opacity-70">{a.description}</p>
                </div>
                <div className="mt-auto w-full">
                  <div className="h-1.5 overflow-hidden rounded-full bg-[var(--ink)]/15">
                    <motion.span
                      initial={{ width: 0 }}
                      animate={{ width: `${p}%` }}
                      transition={{ duration: 0.8, delay: 0.05 * i }}
                      className="block h-full bg-[var(--ink)]"
                    />
                  </div>
                  <p className="mt-1 flex items-center justify-between text-[10px] opacity-70">
                    <span>Nv {lvl}/{a.max_level}</span>
                    <span>{a.mine.progress}/{target}</span>
                  </p>
                </div>
              </BlobCard>
            );
          })}
          {list.length === 0 && (
            <BlobCard className="col-span-full p-8 text-center bg-card">
              <Sparkles className="mx-auto h-6 w-6 text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground">Aún no hay logros configurados.</p>
            </BlobCard>
          )}
        </div>
      </div>
    </PageTransition>
  );
}