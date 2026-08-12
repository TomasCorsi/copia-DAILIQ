import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useUIState } from "@/lib/ui-state";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, startOfWeek, endOfWeek, isSameMonth, isSameDay, addMonths, addWeeks, addDays } from "date-fns";
import { es } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Plus, Trash2, Heart, X } from "lucide-react";
import { listEvents, upsertEvent, deleteEvent, listEventChecklist, upsertChecklistItem, toggleChecklistItem, deleteChecklistItem, type EventChecklistItem } from "@/lib/data.functions";
import { ShareWithPartnerToggle } from "@/components/couple/ShareWithPartnerToggle";
import { tempId } from "@/lib/optimistic";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useNavigate } from "@tanstack/react-router";
import { useConfirm } from "@/components/ConfirmDialog";

export const Route = createFileRoute("/_authenticated/calendario")({
  head: () => ({
    meta: [
      { title: "Calendario — DAILYQ" },
      { name: "description", content: "Organizá eventos, recordatorios y checklists del día en un calendario compartido." },
      { property: "og:title", content: "Calendario — DAILYQ" },
      { property: "og:description", content: "Organizá eventos, recordatorios y checklists del día en un calendario compartido." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://our-life-nest.lovable.app/calendario" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Calendario — DAILYQ" },
      { name: "twitter:description", content: "Organizá eventos, recordatorios y checklists del día en un calendario compartido." },
    ],
    links: [{ rel: "canonical", href: "https://our-life-nest.lovable.app/calendario" }],
  }),
  component: CalendarPage,
  validateSearch: (s: Record<string, unknown>) => ({
    eventId: typeof s.eventId === "string" ? s.eventId : undefined,
  }),
  loader: ({ context }) => {
    context.queryClient.prefetchQuery({
      queryKey: ["events"],
      queryFn: () => listEvents(),
      staleTime: 60_000,
    });
  },
});

const CATS = [
  { v: "personal", l: "Personal", c: "bg-cat-personal" },
  { v: "ministerio", l: "Ministerio", c: "bg-cat-ministerio" },
  { v: "ejercicio", l: "Ejercicio", c: "bg-cat-ejercicio" },
  { v: "casa", l: "Casa", c: "bg-cat-casa" },
  { v: "facultad", l: "Facultad", c: "bg-cat-facultad" },
];

function CalendarPage() {
  const routerNavigate = useNavigate();
  const search = Route.useSearch();
  function handleEventClick(e: any, onNormal: (e: any) => void) {
    if (e.__virtual && e.disciple_id) {
      routerNavigate({ to: "/ministerio" });
      toast("🎂 Cumpleaños — mirá el perfil del discípulo en Ministerio");
      return;
    }
    onNormal(e);
  }
  const [cursorISO, setCursorISO] = useUIState<string>(
    "calendario.cursorISO",
    () => new Date().toISOString(),
  );
  const cursor = new Date(cursorISO);
  const setCursor = (d: Date | ((p: Date) => Date)) =>
    setCursorISO((prev) => {
      const next = typeof d === "function" ? (d as any)(new Date(prev)) : d;
      return next.toISOString();
    });
  const [view, setView] = useUIState<"mes" | "semana" | "dia">("calendario.view", "mes");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [dayOpen, setDayOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [defaultDate, setDefaultDate] = useState<Date | null>(null);
  const fetchEvents = useServerFn(listEvents);
  const events = useQuery({ queryKey: ["events"], queryFn: () => fetchEvents() });
  const fetchChecklist = useServerFn(listEventChecklist);
  const checklist = useQuery({
    queryKey: ["event-checklist"],
    queryFn: () => fetchChecklist(),
    staleTime: 30_000,
  });
  const checklistByEvent = useMemo(() => {
    const map = new Map<string, EventChecklistItem[]>();
    for (const it of checklist.data ?? []) {
      const arr = map.get(it.event_id) ?? [];
      arr.push(it);
      map.set(it.event_id, arr);
    }
    for (const arr of map.values()) {
      arr.sort((a, b) => a.position - b.position);
    }
    return map;
  }, [checklist.data]);

  // Deep-link from a push notification (?eventId=...) — open the event dialog
  // once the events list is loaded, then strip the param so it doesn't reopen
  // on every render.
  const deepLinkHandled = (typeof window !== "undefined")
    ? (window as any).__calDeepLink ?? { id: null as string | null }
    : { id: null };
  if (search.eventId && events.data && deepLinkHandled.id !== search.eventId) {
    const found = (events.data as any[]).find((e) => e.id === search.eventId);
    if (found) {
      deepLinkHandled.id = search.eventId;
      if (typeof window !== "undefined") (window as any).__calDeepLink = deepLinkHandled;
      setTimeout(() => {
        setEditing(found);
        setOpen(true);
        routerNavigate({ to: "/calendario", search: { eventId: undefined }, replace: true });
      }, 0);
    }
  }

  const start = startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 });
  const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start, end });

  const weekDays = eachDayOfInterval({
    start: startOfWeek(cursor, { weekStartsOn: 1 }),
    end: endOfWeek(cursor, { weekStartsOn: 1 }),
  });

  function navigate(dir: -1 | 1) {
    if (view === "mes") setCursor(addMonths(cursor, dir));
    else if (view === "semana") setCursor(addWeeks(cursor, dir));
    else setCursor(addDays(cursor, dir));
  }

  const headerLabel = view === "mes"
    ? format(cursor, "MMMM yyyy", { locale: es })
    : view === "semana"
    ? `${format(weekDays[0], "d MMM", { locale: es })} – ${format(weekDays[6], "d MMM yyyy", { locale: es })}`
    : format(cursor, "EEEE d 'de' MMMM yyyy", { locale: es });

  return (
    <div className="stagger-in space-y-6">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold capitalize sm:text-2xl">{headerLabel}</h1>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1">
          <Button variant="outline" size="icon" aria-label="Período anterior" onClick={() => navigate(-1)}><ChevronLeft className="h-4 w-4" /></Button>
          <Button variant="outline" size="sm" onClick={() => setCursor(new Date())}>Hoy</Button>
          <Button variant="outline" size="icon" aria-label="Período siguiente" onClick={() => navigate(1)}><ChevronRight className="h-4 w-4" /></Button>
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null); }}>
            <DialogTrigger asChild>
              <Button size="sm" className="ml-1"><Plus className="h-4 w-4" /> Nuevo</Button>
            </DialogTrigger>
            <EventDialog key={editing?.id ?? (defaultDate?.toISOString() ?? "new")} event={editing} defaultDate={defaultDate} onDone={() => { setOpen(false); setEditing(null); setDefaultDate(null); }} />
          </Dialog>
        </div>
      </header>

      <Tabs value={view} onValueChange={(v) => setView(v as any)}>
        <TabsList className="w-full">
          <TabsTrigger value="mes" className="flex-1">Mes</TabsTrigger>
          <TabsTrigger value="semana" className="flex-1">Semana</TabsTrigger>
          <TabsTrigger value="dia" className="flex-1">Día</TabsTrigger>
        </TabsList>

        <TabsContent value="mes" className="mt-4">
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="grid grid-cols-7 border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
          {["L","M","X","J","V","S","D"].map((d) => (
            <div key={d} className="px-2 py-2 text-center">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d) => {
            const dayEvents = (events.data ?? []).filter((e) => isSameDay(new Date(e.start_at), d));
            return (
              <button
                type="button"
                key={d.toISOString()}
                onClick={() => { setSelectedDay(d); setDayOpen(true); }}
                className={cn("min-h-[88px] border-b border-r border-border p-1.5 text-left transition hover:bg-muted/40", !isSameMonth(d, cursor) && "bg-muted/30 text-muted-foreground")}
              >
                <div className={cn("mb-1 text-xs", isSameDay(d, new Date()) && "inline-grid h-5 w-5 place-items-center rounded-full bg-accent text-accent-foreground font-semibold")}>
                  {format(d, "d")}
                </div>
                <div className="space-y-1">
                  {dayEvents.slice(0, 3).map((e) => (
                    <div
                      key={e.id}
                      className="block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium text-white"
                      style={{ backgroundColor: e.color ?? `var(--cat-${e.category}, var(--accent))` }}
                    >
                      {e.is_partner && <Heart className="mr-0.5 inline h-2.5 w-2.5 fill-current" />}
                      {format(new Date(e.start_at), "HH:mm")} {e.title}
                    </div>
                  ))}
                  {dayEvents.length > 3 && <p className="px-1 text-[10px] text-muted-foreground">+{dayEvents.length - 3}</p>}
                </div>
              </button>
            );
          })}
        </div>
      </div>
        </TabsContent>

        <TabsContent value="semana" className="mt-4">
          <WeekView
            days={weekDays}
            events={events.data ?? []}
            checklistByEvent={checklistByEvent}
            onEdit={(e) => handleEventClick(e, (ev) => { setEditing(ev); setOpen(true); })}
            onPickDay={(d) => { setSelectedDay(d); setDayOpen(true); }}
          />
        </TabsContent>

        <TabsContent value="dia" className="mt-4">
          <DayView
            day={cursor}
            events={(events.data ?? []).filter((e) => isSameDay(new Date(e.start_at), cursor))}
            checklistByEvent={checklistByEvent}
            onEdit={(e) => handleEventClick(e, (ev) => { setEditing(ev); setOpen(true); })}
          />
        </TabsContent>
      </Tabs>

      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        {CATS.map((c) => (
          <span key={c.v} className="flex items-center gap-1.5">
            <span className={cn("h-2.5 w-2.5 rounded-full", c.c)} />
            {c.l}
          </span>
        ))}
      </div>

      <Dialog open={dayOpen} onOpenChange={setDayOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="capitalize">
              {selectedDay ? format(selectedDay, "EEEE d 'de' MMMM yyyy", { locale: es }) : ""}
            </DialogTitle>
          </DialogHeader>
          {selectedDay && (() => {
            const list = (events.data ?? [])
              .filter((e) => isSameDay(new Date(e.start_at), selectedDay))
              .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime());
            return (
              <div className="space-y-3">
                {list.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Sin eventos para este día.</p>
                ) : (
                  <ul className="space-y-2">
                    {list.map((e) => (
                      <li key={e.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border/60 px-3 py-2">
                        <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: e.color ?? `var(--cat-${e.category}, var(--accent))` }} />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">{e.title}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {format(new Date(e.start_at), "HH:mm")}{e.location ? ` · ${e.location}` : ""}
                          </span>
                          {e.is_partner && (
                            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[var(--blob-pink)]/20 px-2 py-0.5 text-[10px] font-medium text-[var(--ink)]">
                              <Heart className="h-2.5 w-2.5 fill-[var(--blob-pink)] text-[var(--blob-pink)]" />
                              Creado por {e.creator?.display_name ?? "tu pareja"}
                            </span>
                          )}
                          {e.description && <span className="mt-1 block text-xs text-muted-foreground line-clamp-2">{e.description}</span>}
                          <ChecklistInline items={checklistByEvent.get(e.id) ?? []} />
                        </span>
                        <Button size="sm" variant="outline" onClick={() => handleEventClick(e, (ev) => { setEditing(ev); setDayOpen(false); setOpen(true); })}>
                          {e.__virtual || e.is_partner ? "Ver" : "Editar"}
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
                <DialogFooter>
                  <Button onClick={() => { setEditing(null); setDefaultDate(selectedDay); setDayOpen(false); setOpen(true); }}>
                    <Plus className="h-4 w-4" /> Agregar evento
                  </Button>
                </DialogFooter>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function WeekView({ days, events, checklistByEvent, onEdit, onPickDay }: { days: Date[]; events: any[]; checklistByEvent: Map<string, EventChecklistItem[]>; onEdit: (e: any) => void; onPickDay: (d: Date) => void }) {
  return (
    <div className="flex flex-col gap-2">
      {days.map((d) => {
        const dayEvents = events
          .filter((e) => isSameDay(new Date(e.start_at), d))
          .sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime());
        const today = isSameDay(d, new Date());
        return (
          <div
            key={d.toISOString()}
            className={cn(
              "grid grid-cols-[64px_minmax(0,1fr)] items-stretch gap-3 rounded-2xl border border-border bg-card p-3",
              today && "ring-1 ring-accent/40",
            )}
          >
            <button onClick={() => onPickDay(d)} className="flex flex-col items-center justify-center rounded-xl py-2 transition hover:bg-muted/50">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{format(d, "EEE", { locale: es })}</div>
              <div className={cn("mt-1 grid h-9 w-9 place-items-center rounded-full text-lg font-semibold tabular-nums", today && "bg-accent text-accent-foreground")}>
                {format(d, "d")}
              </div>
            </button>
            <div className="min-w-0 space-y-1.5 py-1">
              {dayEvents.length === 0 ? (
                <button onClick={() => onPickDay(d)} className="block w-full rounded-lg border border-dashed border-border px-3 py-2 text-left text-xs text-muted-foreground transition hover:bg-muted/40">
                  Sin eventos
                </button>
              ) : (
                dayEvents.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => onEdit(e)}
                    className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-white"
                    style={{ backgroundColor: `var(--cat-${e.category}, var(--accent))` }}
                  >
                    <span className="text-[11px] font-semibold tabular-nums opacity-90">{format(new Date(e.start_at), "HH:mm")}</span>
                    <span className="min-w-0 truncate text-sm font-medium">
                      {e.is_partner && <Heart className="mr-1 inline h-3 w-3 fill-current" />}
                      {e.title}
                    </span>
                    {(() => {
                      const cl = checklistByEvent.get(e.id) ?? [];
                      if (cl.length === 0) return e.location ? <span className="hidden truncate text-[11px] opacity-80 sm:inline">{e.location}</span> : <span />;
                      const done = cl.filter((c) => c.done).length;
                      return <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold tabular-nums">✓ {done}/{cl.length}</span>;
                    })()}
                  </button>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DayView({ day, events, checklistByEvent, onEdit }: { day: Date; events: any[]; checklistByEvent: Map<string, EventChecklistItem[]>; onEdit: (e: any) => void }) {
  if (events.length === 0) {
    return <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">Sin eventos para {format(day, "EEEE d 'de' MMMM", { locale: es })}.</p>;
  }
  const sorted = [...events].sort((a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime());
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <ul className="space-y-3">
        {sorted.map((e) => (
          <li key={e.id}>
            <div className="rounded-xl border border-border/60 px-3 py-2 transition hover:bg-muted/30">
              <button onClick={() => onEdit(e)} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 text-left">
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: `var(--cat-${e.category}, var(--accent))` }} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">
                    {e.is_partner && <Heart className="mr-1 inline h-3 w-3 fill-[var(--blob-pink)] text-[var(--blob-pink)]" />}
                    {e.title}
                  </span>
                  {e.location && <span className="block truncate text-xs text-muted-foreground">{e.location}</span>}
                  {e.is_partner && (
                    <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                      Creado por {e.creator?.display_name ?? "tu pareja"}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">{format(new Date(e.start_at), "HH:mm")}</span>
              </button>
              <ChecklistInline items={checklistByEvent.get(e.id) ?? []} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChecklistInline({ items }: { items: EventChecklistItem[] }) {
  const qc = useQueryClient();
  const toggle = useServerFn(toggleChecklistItem);
  const mut = useMutation({
    mutationFn: toggle,
    onMutate: async (vars: any) => {
      await qc.cancelQueries({ queryKey: ["event-checklist"] });
      const prev = qc.getQueryData<EventChecklistItem[]>(["event-checklist"]);
      qc.setQueryData<EventChecklistItem[]>(["event-checklist"], (old = []) =>
        old.map((o) => (o.id === vars.data.id ? { ...o, done: vars.data.done } : o)),
      );
      return { prev };
    },
    onError: (_e, _v, ctx: any) => {
      if (ctx?.prev) qc.setQueryData(["event-checklist"], ctx.prev);
      toast.error("No se pudo actualizar");
    },
  });
  if (items.length === 0) return null;
  const done = items.filter((i) => i.done).length;
  return (
    <div className="mt-2 space-y-1.5 border-t border-border/40 pt-2">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        Checklist · {done}/{items.length}
      </div>
      <ul className="space-y-1">
        {items.map((it) => (
          <li key={it.id} className="flex items-center gap-2">
            <Checkbox
              checked={it.done}
              onCheckedChange={(v) => mut.mutate({ data: { id: it.id, done: !!v } })}
            />
            <span className={cn("text-sm", it.done && "text-muted-foreground line-through")}>{it.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChecklistEditor({ eventId }: { eventId: string | null }) {
  const qc = useQueryClient();
  const fetchChecklist = useServerFn(listEventChecklist);
  const upsert = useServerFn(upsertChecklistItem);
  const del = useServerFn(deleteChecklistItem);
  const toggle = useServerFn(toggleChecklistItem);
  const all = useQuery({
    queryKey: ["event-checklist"],
    queryFn: () => fetchChecklist(),
    staleTime: 30_000,
  });
  const items = (all.data ?? [])
    .filter((i) => i.event_id === eventId)
    .sort((a, b) => a.position - b.position);
  const [draft, setDraft] = useState("");

  if (!eventId) {
    return (
      <div className="rounded-xl border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
        Guardá el evento para agregar una checklist.
      </div>
    );
  }

  function add() {
    const text = draft.trim();
    if (!text) return;
    const position = items.length;
    setDraft("");
    upsert({ data: { event_id: eventId!, text, position } }).then(() => {
      qc.invalidateQueries({ queryKey: ["event-checklist"] });
    }).catch(() => toast.error("No se pudo agregar"));
  }

  return (
    <div className="space-y-2">
      {items.length > 0 && (
        <ul className="space-y-1.5">
          {items.map((it) => (
            <li key={it.id} className="flex items-center gap-2">
              <Checkbox
                checked={it.done}
                onCheckedChange={(v) => {
                  toggle({ data: { id: it.id, done: !!v } }).then(() =>
                    qc.invalidateQueries({ queryKey: ["event-checklist"] }),
                  );
                }}
              />
              <span className={cn("flex-1 text-sm", it.done && "text-muted-foreground line-through")}>{it.text}</span>
              <button
                type="button"
                onClick={() => {
                  del({ data: { id: it.id } }).then(() =>
                    qc.invalidateQueries({ queryKey: ["event-checklist"] }),
                  );
                }}
                className="rounded p-1 text-muted-foreground hover:bg-muted"
                aria-label="Eliminar"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Agregar ítem…"
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); add(); }
          }}
        />
        <Button type="button" variant="outline" onClick={add} disabled={!draft.trim()}>
          Agregar
        </Button>
      </div>
    </div>
  );
}

function EventDialog({ event, defaultDate, onDone }: { event: any; defaultDate?: Date | null; onDone: () => void }) {
  const qc = useQueryClient();
  const save = useServerFn(upsertEvent);
  const del = useServerFn(deleteEvent);
  const [title, setTitle] = useState(event?.title ?? "");
  const [desc, setDesc] = useState(event?.description ?? "");
  const [start, setStart] = useState(
    event?.start_at
      ? format(new Date(event.start_at), "yyyy-MM-dd'T'HH:mm")
      : format(defaultDate ?? new Date(), "yyyy-MM-dd'T'HH:mm")
  );
  const [location, setLocation] = useState(event?.location ?? "");
  const [category, setCategory] = useState(event?.category ?? "personal");
  const [shared, setShared] = useState<boolean>(event?.shared_with_partner ?? false);
  const isPartnerEvent = !!event?.is_partner;
  const [reminderMinutes, setReminderMinutes] = useState<string>(
    event?.reminder_minutes == null ? "none" : String(event.reminder_minutes),
  );

  const saveMutation = useMutation({
    mutationFn: save,
    onMutate: async (vars: any) => {
      await qc.cancelQueries({ queryKey: ["events"] });
      const prev = qc.getQueryData<any[]>(["events"]);
      const d = vars.data;
      const newId = d.id ?? tempId();
      qc.setQueryData<any[]>(["events"], (old = []) => {
        if (d.id) return old.map((o) => (o.id === d.id ? { ...o, ...d } : o));
        return [...old, { ...d, id: newId }];
      });
      return { prev, newId };
    },
    onError: (_e: unknown, _v: unknown, ctx: any) => { if (ctx?.prev) qc.setQueryData(["events"], ctx.prev); toast.error("Error al guardar"); },
    onSuccess: (row: any, _v, ctx: any) => {
      if (!row?.id || !ctx?.newId) return;
      qc.setQueryData<any[]>(["events"], (old = []) =>
        old.map((o: any) => (o.id === ctx.newId ? { ...o, ...row } : o)),
      );
    },
  });
  const delMutation = useMutation({
    mutationFn: del,
    onMutate: async (vars: any) => {
      await qc.cancelQueries({ queryKey: ["events"] });
      const prev = qc.getQueryData<any[]>(["events"]);
      qc.setQueryData<any[]>(["events"], (old = []) => old.filter((o) => o.id !== vars.data.id));
      return { prev };
    },
    onError: (_e: unknown, _v: unknown, ctx: any) => { if (ctx?.prev) qc.setQueryData(["events"], ctx.prev); toast.error("Error al borrar"); },
  });
  const { confirm, dialog } = useConfirm();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saveMutation.isPending) return;
    const rm = reminderMinutes === "none" ? null : Number(reminderMinutes);
    saveMutation.mutate({ data: { id: event?.id, title, description: desc || null, start_at: new Date(start).toISOString(), location: location || null, category, shared_with_partner: shared, reminder_minutes: rm } });
    toast.success("Guardado");
    onDone();
  }

  return (
    <DialogContent>
      <DialogHeader><DialogTitle>{isPartnerEvent ? "Evento compartido" : event ? "Editar evento" : "Nuevo evento"}</DialogTitle></DialogHeader>
      {isPartnerEvent && (
        <div className="flex items-center gap-2 rounded-xl bg-[var(--blob-pink)]/20 px-3 py-2 text-sm">
          <Heart className="h-4 w-4 fill-[var(--blob-pink)] text-[var(--blob-pink)]" />
          <span>Compartido por <span className="font-medium">{event?.creator?.display_name ?? "tu pareja"}</span></span>
        </div>
      )}
      <form onSubmit={submit} className="space-y-3">
        <div><Label>Título</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} required disabled={isPartnerEvent} /></div>
        <div><Label>Fecha y hora</Label><Input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} required disabled={isPartnerEvent} /></div>
        <div><Label>Lugar</Label><Input value={location} onChange={(e) => setLocation(e.target.value)} disabled={isPartnerEvent} /></div>
        <div>
          <Label>Categoría</Label>
          <Select value={category} onValueChange={setCategory} disabled={isPartnerEvent}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{CATS.map((c) => <SelectItem key={c.v} value={c.v}>{c.l}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div><Label>Notas</Label><Textarea value={desc} onChange={(e) => setDesc(e.target.value)} disabled={isPartnerEvent} /></div>
        {!isPartnerEvent && (
          <div>
            <Label>Checklist</Label>
            <ChecklistEditor eventId={event?.id ?? null} />
          </div>
        )}
        {!isPartnerEvent && (
        <div>
          <Label>Avisarme</Label>
          <Select value={reminderMinutes} onValueChange={setReminderMinutes}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Sin aviso</SelectItem>
              <SelectItem value="0">En el momento</SelectItem>
              <SelectItem value="10">10 min antes</SelectItem>
              <SelectItem value="30">30 min antes</SelectItem>
              <SelectItem value="60">1 hora antes</SelectItem>
              <SelectItem value="1440">1 día antes</SelectItem>
            </SelectContent>
          </Select>
        </div>
        )}
        {!isPartnerEvent && (
          <ShareWithPartnerToggle section="calendar" value={shared} onChange={setShared} />
        )}
        <DialogFooter className="gap-2">
          {event && !isPartnerEvent && (
            <Button type="button" variant="ghost" size="icon" disabled={delMutation.isPending} onClick={() => confirm({
              description: "¿Eliminar este evento? Esta acción no se puede deshacer.",
              onConfirm: () => {
                delMutation.mutate({ data: { id: event.id } });
                toast.success("Eliminado"); onDone();
              },
            })}><Trash2 className="h-4 w-4 text-destructive" /></Button>
          )}
          {isPartnerEvent ? (
            <Button type="button" variant="outline" onClick={onDone}>Cerrar</Button>
          ) : (
            <Button type="submit" disabled={saveMutation.isPending}>Guardar</Button>
          )}
        </DialogFooter>
      </form>
      {dialog}
    </DialogContent>
  );
}