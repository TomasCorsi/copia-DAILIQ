import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getRecentMoods } from "@/lib/mood.functions";
import { BlobCard } from "@/components/blob/BlobCard";
import { MoodBlob } from "./MoodBlob";
import { MOODS, getMood } from "./moods";
import { format, subDays } from "date-fns";
import { es } from "date-fns/locale";

export function MoodWeekCard({ onOpenCheckIn }: { onOpenCheckIn?: () => void }) {
  const fetchRecent = useServerFn(getRecentMoods);
  const q = useQuery({ queryKey: ["mood", "recent"], queryFn: () => fetchRecent() });

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = subDays(new Date(), 6 - i);
    const iso = format(d, "yyyy-MM-dd");
    const entry = (q.data ?? []).find((m) => m.entry_date === iso);
    return { date: d, iso, entry };
  });

  const today = last7[last7.length - 1];
  const hasToday = !!today.entry;

  return (
    <BlobCard className="bg-card p-5">
      <div className="mb-3 flex items-end justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Tu ánimo
          </p>
          <h3 className="mt-0.5 font-display text-xl">Últimos 7 días</h3>
        </div>
        <button
          onClick={onOpenCheckIn}
          className={
            hasToday
              ? "rounded-full bg-muted px-3 py-1.5 text-[11px] font-semibold text-foreground"
              : "rounded-full bg-[var(--ink)] px-3 py-1.5 text-[11px] font-semibold text-background"
          }
        >
          {hasToday ? "Cambiar" : "Cargar hoy"}
        </button>
      </div>
      <div className="flex justify-between gap-1">
        {last7.map(({ date, iso, entry }) => {
          const mood = getMood(entry?.mood) ?? MOODS[3]; // "En paz" como placeholder neutro
          const isToday = iso === format(new Date(), "yyyy-MM-dd");
          return (
            <div key={iso} className="flex flex-1 flex-col items-center gap-1">
              {entry ? (
                <button
                  type="button"
                  onClick={isToday ? onOpenCheckIn : undefined}
                  className={isToday ? "transition active:scale-90" : "cursor-default"}
                  aria-label={isToday ? "Cambiar ánimo de hoy" : undefined}
                >
                  <MoodBlob mood={mood} size={36} animated={false} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={isToday ? onOpenCheckIn : undefined}
                  className="h-9 w-9 rounded-full border-2 border-dashed border-muted-foreground/30"
                  aria-label={isToday ? "Cargar ánimo de hoy" : undefined}
                />
              )}
              <span
                className={`text-[10px] ${isToday ? "font-semibold text-foreground" : "text-muted-foreground"}`}
              >
                {format(date, "EEEEE", { locale: es })}
              </span>
            </div>
          );
        })}
      </div>
    </BlobCard>
  );
}