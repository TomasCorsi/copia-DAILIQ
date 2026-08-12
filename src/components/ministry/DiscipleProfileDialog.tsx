import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { listDiscipleHistory } from "@/lib/disciples.functions";
import { format, differenceInYears, differenceInCalendarDays } from "date-fns";
import { es } from "date-fns/locale";
import { TYPE_META } from "@/lib/ministry";
import { MOOD_META } from "./mood-meta";
import { MoodFace } from "@/components/mood/MoodFace";
import { AGE_GROUPS } from "./DiscipleDialog";
import { Phone, Cake, Pencil, Plus, Clock } from "lucide-react";

function nextBirthdayInfo(birthday: string | null | undefined) {
  if (!birthday) return null;
  const today = new Date();
  const b = new Date(birthday);
  const year = today.getFullYear();
  let next = new Date(year, b.getMonth(), b.getDate());
  if (next < new Date(year, today.getMonth(), today.getDate())) {
    next = new Date(year + 1, b.getMonth(), b.getDate());
  }
  const days = differenceInCalendarDays(next, new Date(year, today.getMonth(), today.getDate()));
  const age = differenceInYears(today, b);
  return { next, days, age };
}

export function DiscipleProfileDialog({
  open, onOpenChange, disciple, onEdit, onRecord,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  disciple: any | null;
  onEdit: (d: any) => void;
  onRecord: (d: any) => void;
}) {
  const fetchHistory = useServerFn(listDiscipleHistory);
  const q = useQuery({
    queryKey: ["disciple_history", disciple?.id],
    queryFn: () => fetchHistory({ data: { disciple_id: disciple!.id } }),
    enabled: open && !!disciple?.id,
  });
  const rows = q.data ?? [];
  if (!disciple) return null;

  const ageLabel = AGE_GROUPS.find((g) => g.v === disciple.age_group)?.l;
  const bInfo = nextBirthdayInfo(disciple.birthday);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl">{disciple.name}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {ageLabel && <span className="rounded-full border border-border px-2 py-0.5">{ageLabel}</span>}
          {bInfo && (
            <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5">
              <Cake className="h-3 w-3" />
              {format(new Date(disciple.birthday), "d MMM", { locale: es })} · {bInfo.age} años
              {bInfo.days <= 14 && <span className="font-medium text-foreground">· en {bInfo.days}d</span>}
            </span>
          )}
          {disciple.phone && (
            <a href={`tel:${disciple.phone}`} className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 hover:bg-muted">
              <Phone className="h-3 w-3" />{disciple.phone}
            </a>
          )}
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <Button size="sm" variant="outline" onClick={() => onEdit(disciple)}>
            <Pencil className="h-4 w-4" /> Editar datos
          </Button>
          <Button size="sm" onClick={() => onRecord(disciple)}>
            <Plus className="h-4 w-4" /> Registrar juntada
          </Button>
        </div>

        {disciple.notes && (
          <div className="rounded-xl border border-border bg-muted/30 p-3 text-sm whitespace-pre-wrap">
            {disciple.notes}
          </div>
        )}

        <div className="pt-2">
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
            <Clock className="h-4 w-4 text-accent" /> Juntadas ({rows.length})
          </h3>
          {q.isLoading ? (
            <p className="text-sm text-muted-foreground">Cargando…</p>
          ) : rows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center">
              <p className="text-sm text-muted-foreground">Aún no registraste juntadas.</p>
              <Button size="sm" className="mt-3" onClick={() => onRecord(disciple)}>
                Registrar la primera
              </Button>
            </div>
          ) : (
            <ol className="relative space-y-3 border-l border-border/60 pl-4">
              {rows.map((r: any) => {
                const when = r.scheduled_at ?? r.created_at;
                const mood = r.mood ? MOOD_META[r.mood] : null;
                const typeLabel = TYPE_META[r.type]?.label ?? r.type;
                return (
                  <li key={r.id} className="relative rounded-xl border border-border bg-card p-3">
                    <span className="absolute -left-[22px] top-4 h-3 w-3 rounded-full border-2 border-background bg-accent" />
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">{typeLabel}</span>
                      <span>{format(new Date(when), "d MMM yyyy · HH:mm", { locale: es })}</span>
                    </div>
                    {mood && (
                      <div className="mt-1 flex items-center gap-1.5 text-xs">
                        <MoodFace variant={mood.face} size={18} />
                        <span style={{ color: mood.color as any }} className="font-medium">{mood.label}</span>
                      </div>
                    )}
                    {r.title && <p className="mt-1 text-sm font-medium">{r.title}</p>}
                    {r.notes && <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{r.notes}</p>}
                    {r.minutes != null && r.minutes > 0 && (
                      <p className="mt-1 text-xs text-accent">{r.minutes} min</p>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}