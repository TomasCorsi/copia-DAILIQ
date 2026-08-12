import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
import { useUIState } from "@/lib/ui-state";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { tempId } from "@/lib/optimistic";
import { Plus, Trash2, MapPin, CheckCircle2, Circle, Clock, Settings2 } from "lucide-react";
import { format, startOfMonth, endOfMonth, isAfter, isSameDay, addDays, differenceInCalendarDays } from "date-fns";
import { es } from "date-fns/locale";
import { listMinistry, upsertMinistry, toggleMinistry, deleteMinistry, getMinistryProfile } from "@/lib/data.functions";
import { listDisciples } from "@/lib/disciples.functions";
import { MinistryOnboarding } from "@/components/ministry/MinistryOnboarding";
import { DiscipleDialog, AGE_GROUPS } from "@/components/ministry/DiscipleDialog";
import { DiscipleProfileDialog } from "@/components/ministry/DiscipleProfileDialog";
import { MOOD_META } from "@/components/ministry/mood-meta";
import { MoodFace } from "@/components/mood/MoodFace";
import { TYPE_META, typesForMinistries, templatesForMinistries, MINISTRIES } from "@/lib/ministry";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Phone, Plus as PlusIcon, UserPlus, Cake } from "lucide-react";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/components/ConfirmDialog";

export const Route = createFileRoute("/_authenticated/ministerio")({
  head: () => ({
    meta: [
      { title: "Ministerio — DAILYQ" },
      { name: "description", content: "Seguí tus discípulos, reuniones y actividades de ministerio mes a mes." },
      { property: "og:title", content: "Ministerio — DAILYQ" },
      { property: "og:description", content: "Seguí tus discípulos, reuniones y actividades de ministerio mes a mes." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://our-life-nest.lovable.app/ministerio" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Ministerio — DAILYQ" },
      { name: "twitter:description", content: "Seguí tus discípulos, reuniones y actividades de ministerio mes a mes." },
    ],
    links: [{ rel: "canonical", href: "https://our-life-nest.lovable.app/ministerio" }],
  }),
  component: MinistryPage,
  loader: ({ context }) => {
    const qc = context.queryClient;
    qc.prefetchQuery({ queryKey: ["ministry"], queryFn: () => listMinistry(), staleTime: 60_000 });
    qc.prefetchQuery({ queryKey: ["ministry_profile"], queryFn: () => getMinistryProfile(), staleTime: Infinity });
    qc.prefetchQuery({ queryKey: ["disciples"], queryFn: () => listDisciples(), staleTime: 5 * 60_000 });
  },
});

function MinistryPage() {
  const fetchMinistry = useServerFn(listMinistry);
  const fetchProfile = useServerFn(getMinistryProfile);
  const fetchDisciples = useServerFn(listDisciples);
  const items = useQuery({ queryKey: ["ministry"], queryFn: () => fetchMinistry() });
  const profile = useQuery({ queryKey: ["ministry_profile"], queryFn: () => fetchProfile() });
  const disciples = useQuery({ queryKey: ["disciples"], queryFn: () => fetchDisciples() });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [prefill, setPrefill] = useState<{ type?: string; title?: string; minutes?: number; disciple_id?: string } | null>(null);
  const [tab, setTab] = useUIState<string>("ministerio.tab", "todos");
  const [onbOpen, setOnbOpen] = useState(false);
  const [discOpen, setDiscOpen] = useState(false);
  const [editingDisc, setEditingDisc] = useState<any>(null);
  const [profileDisc, setProfileDisc] = useState<any>(null);

  const ministries = profile.data?.ministries ?? [];
  const availableTypes = useMemo(() => typesForMinistries(ministries), [ministries]);
  const templates = useMemo(() => templatesForMinistries(ministries), [ministries]);

  useEffect(() => {
    if (profile.isSuccess && (!profile.data || profile.data.ministries.length === 0)) {
      setOnbOpen(true);
    }
  }, [profile.isSuccess, profile.data]);

  const filtered = (items.data ?? []).filter((i) => tab === "todos" || i.type === tab);
  const monthStart = startOfMonth(new Date());
  const minutesThisMonth = useMemo(
    () => (items.data ?? []).reduce((acc: number, m: any) => {
      const when = m.scheduled_at ? new Date(m.scheduled_at) : new Date(m.created_at);
      return isAfter(when, monthStart) ? acc + (m.minutes ?? 0) : acc;
    }, 0),
    [items.data, monthStart],
  );

  function openNew(pref?: { type?: string; title?: string; minutes?: number; disciple_id?: string }) {
    setEditing(null);
    setPrefill(pref ?? null);
    setOpen(true);
  }

  const activeMinistryLabels = MINISTRIES.filter((m) => ministries.includes(m.id)).map((m) => m.label);
  const needsSetup = profile.isSuccess && ministries.length === 0;
  const role = profile.data?.role as ("principal" | "lider" | "colaborador" | null | undefined);
  void role;

  return (
    <div className="stagger-in space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Ministerio</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {activeMinistryLabels.length > 0 ? activeMinistryLabels.join(" · ") : "Configurá tu ministerio"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="icon" variant="ghost" onClick={() => setOnbOpen(true)} title="Configurar ministerios">
            <Settings2 className="h-4 w-4" />
          </Button>
          {!needsSetup && (
            <Button size="sm" onClick={() => openNew()}><Plus className="h-4 w-4" /> Añadir</Button>
          )}
        </div>
      </header>

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditing(null); setPrefill(null); } }}>
        <MinistryDialog
          key={editing?.id ?? prefill?.type ?? "new"}
          item={editing}
          prefill={prefill}
          availableTypes={availableTypes}
          disciples={disciples.data ?? []}
          onDone={() => { setOpen(false); setEditing(null); setPrefill(null); }}
        />
      </Dialog>

      <MinistryOnboarding open={onbOpen} onOpenChange={setOnbOpen} initial={ministries} initialRole={role ?? null} />

      <DiscipleDialog open={discOpen} onOpenChange={(v) => { setDiscOpen(v); if (!v) setEditingDisc(null); }} disciple={editingDisc} />
      <DiscipleProfileDialog
        open={!!profileDisc}
        onOpenChange={(v: boolean) => { if (!v) setProfileDisc(null); }}
        disciple={profileDisc}
        onEdit={(d) => { setProfileDisc(null); setEditingDisc(d); setDiscOpen(true); }}
        onRecord={(d) => { setProfileDisc(null); openNew({ type: "pastoral", title: `Pastoral con ${d.name}`, disciple_id: d.id }); }}
      />

      {needsSetup ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
          <p className="text-base font-medium">Configurá tu ministerio</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Respondé un cuestionario corto para adaptar esta sección a tu rol en la iglesia.
          </p>
          <Button className="mt-4" onClick={() => setOnbOpen(true)}>
            Empezar cuestionario
          </Button>
        </div>
      ) : (
      <>
      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="mb-1 flex items-center justify-between text-sm">
          <span className="flex items-center gap-1.5 font-medium"><Clock className="h-4 w-4 text-accent" /> Este mes</span>
          <span className="tabular-nums text-muted-foreground">{minutesThisMonth} min</span>
        </div>
        <p className="text-xs text-muted-foreground capitalize">Minutos registrados en {format(monthStart, "MMMM", { locale: es })}.</p>
      </div>

      <DisciplesSection
        disciples={disciples.data ?? []}
        onNew={() => { setEditingDisc(null); setDiscOpen(true); }}
        onOpenProfile={(d) => setProfileDisc(d)}
        onEdit={(d) => { setEditingDisc(d); setDiscOpen(true); }}
        onRecord={(d) => openNew({ type: "pastoral", title: `Pastoral con ${d.name}`, disciple_id: d.id })}
      />

      {templates.length > 0 && (
        <section>
          <p className="mb-2 text-sm font-medium">Crear rápido</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {templates.map((t, i) => {
              const meta = TYPE_META[t.type];
              const Icon = meta?.icon;
              return (
                <button
                  key={`${t.type}-${i}`}
                  onClick={() => openNew({ type: t.type, title: t.title, minutes: t.minutes })}
                  className="flex items-center gap-2 rounded-2xl border border-border bg-card p-3 text-left text-sm hover:bg-accent/10"
                >
                  {Icon && <Icon className="h-4 w-4 shrink-0 text-accent" />}
                  <span className="truncate">{t.title}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="todos">Todos</TabsTrigger>
          {availableTypes.map((t) => (
            <TabsTrigger key={t} value={t}>{TYPE_META[t]?.label ?? t}</TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={tab} className="mt-4 space-y-3">
          {filtered.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Sin items aquí.
            </div>
          )}
          <MinistryGroups items={filtered} onEdit={(m) => { setEditing(m); setPrefill(null); setOpen(true); }} />
        </TabsContent>
      </Tabs>
      </>
      )}
    </div>
  );
}

function MinistryGroups({ items, onEdit }: { items: any[]; onEdit: (m: any) => void }) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = addDays(today, 1);
  const weekEnd = addDays(today, 7);
  const monthEnd = endOfMonth(today);

  type Bucket = { key: string; label: string; items: any[] };
  const buckets: Bucket[] = [
    { key: "vencidos", label: "Vencidos", items: [] },
    { key: "hoy", label: "Hoy", items: [] },
    { key: "manana", label: "Mañana", items: [] },
    { key: "semana", label: "Esta semana", items: [] },
    { key: "mes", label: "Este mes", items: [] },
    { key: "futuro", label: "Más adelante", items: [] },
    { key: "sinfecha", label: "Sin fecha", items: [] },
    { key: "hechos", label: "Completados", items: [] },
  ];
  const byKey = Object.fromEntries(buckets.map((b) => [b.key, b])) as Record<string, Bucket>;

  for (const m of items) {
    if (m.completed) { byKey.hechos.items.push(m); continue; }
    if (!m.scheduled_at) { byKey.sinfecha.items.push(m); continue; }
    const d = new Date(m.scheduled_at);
    if (d < today) byKey.vencidos.items.push(m);
    else if (isSameDay(d, today)) byKey.hoy.items.push(m);
    else if (isSameDay(d, tomorrow)) byKey.manana.items.push(m);
    else if (d <= weekEnd) byKey.semana.items.push(m);
    else if (d <= monthEnd) byKey.mes.items.push(m);
    else byKey.futuro.items.push(m);
  }

  // Sort within each bucket by scheduled date asc (vencidos desc), completed by created desc
  for (const b of buckets) {
    if (b.key === "vencidos") {
      b.items.sort((a, z) => new Date(z.scheduled_at).getTime() - new Date(a.scheduled_at).getTime());
    } else if (b.key === "hechos" || b.key === "sinfecha") {
      b.items.sort((a, z) => new Date(z.scheduled_at ?? z.created_at).getTime() - new Date(a.scheduled_at ?? a.created_at).getTime());
    } else {
      b.items.sort((a, z) => new Date(a.scheduled_at).getTime() - new Date(z.scheduled_at).getTime());
    }
  }

  return (
    <div className="space-y-5">
      {buckets.filter((b) => b.items.length > 0).map((b) => (
        <section key={b.key} className="space-y-2">
          <header className="flex items-center gap-2 px-1">
            <h3 className={"text-sm font-semibold " + (b.key === "vencidos" ? "text-destructive" : "")}>{b.label}</h3>
            <span className="text-xs text-muted-foreground">· {b.items.length}</span>
            {b.key !== "hoy" && b.key !== "manana" && b.key !== "vencidos" && b.key !== "sinfecha" && b.items[0]?.scheduled_at && (
              <span className="text-xs text-muted-foreground">
                · {differenceInCalendarDays(new Date(b.items[0].scheduled_at), today)}d
              </span>
            )}
          </header>
          <div className={"space-y-3 " + (b.key === "hechos" ? "opacity-60" : "")}>
            {b.items.map((m: any) => (
              <MinistryCard key={m.id} item={m} onEdit={() => onEdit(m)} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function MinistryCard({ item, onEdit }: { item: any; onEdit: () => void }) {
  const qc = useQueryClient();
  const toggle = useServerFn(toggleMinistry);
  const del = useServerFn(deleteMinistry);
  const typeLabel = TYPE_META[item.type]?.label ?? item.type;
  const { confirm, dialog } = useConfirm();

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <button onClick={() => {
          const prev = qc.getQueryData<any[]>(["ministry"]);
          qc.setQueryData<any[]>(["ministry"], (old = []) =>
            old.map((m: any) => (m.id === item.id ? { ...m, completed: !item.completed } : m)),
          );
          toggle({ data: { id: item.id, completed: !item.completed } })
            .catch(() => { if (prev) qc.setQueryData(["ministry"], prev); toast.error("No se pudo actualizar"); });
        }} className="mt-0.5 shrink-0">
          {item.completed ? <CheckCircle2 className="h-5 w-5 text-accent" /> : <Circle className="h-5 w-5 text-muted-foreground" />}
        </button>
        <div className="min-w-0 flex-1 cursor-pointer" onClick={onEdit}>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{typeLabel}</span>
            {item.scheduled_at && (
              <span className="text-xs text-muted-foreground">· {format(new Date(item.scheduled_at), "d MMM HH:mm", { locale: es })}</span>
            )}
          </div>
          <p className="mt-1 font-medium">{item.title}</p>
          {item.location && <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{item.location}</p>}
          {item.minutes != null && item.minutes > 0 && (
            <p className="mt-0.5 flex items-center gap-1 text-xs text-accent"><Clock className="h-3 w-3" />{item.minutes} min</p>
          )}
          {item.notes && <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{item.notes}</p>}
        </div>
        <Button size="icon" variant="ghost" onClick={() => confirm({
          description: `¿Eliminar "${item.title}"? Esta acción no se puede deshacer.`,
          onConfirm: () => {
            const prev = qc.getQueryData<any[]>(["ministry"]);
            qc.setQueryData<any[]>(["ministry"], (old = []) => old.filter((m: any) => m.id !== item.id));
            del({ data: { id: item.id } })
              .catch(() => { if (prev) qc.setQueryData(["ministry"], prev); toast.error("No se pudo eliminar"); });
          },
        })}><Trash2 className="h-4 w-4 text-destructive" /></Button>
      </div>
      {dialog}
    </div>
  );
}

function MinistryDialog({
  item,
  prefill,
  availableTypes,
  disciples,
  onDone,
}: {
  item: any;
  prefill?: { type?: string; title?: string; minutes?: number; disciple_id?: string } | null;
  availableTypes: string[];
  disciples: any[];
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const save = useServerFn(upsertMinistry);
  const defaultType = item?.type ?? prefill?.type ?? availableTypes[0] ?? "otro";
  const [type, setType] = useState(defaultType);
  const [title, setTitle] = useState(item?.title ?? prefill?.title ?? "");
  const [when, setWhen] = useState(item?.scheduled_at ? format(new Date(item.scheduled_at), "yyyy-MM-dd'T'HH:mm") : "");
  const [location, setLocation] = useState(item?.location ?? "");
  const [minutes, setMinutes] = useState<string>(
    item?.minutes != null ? String(item.minutes) : prefill?.minutes != null ? String(prefill.minutes) : "",
  );
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [discipleId, setDiscipleId] = useState<string>(item?.disciple_id ?? prefill?.disciple_id ?? "");
  const [mood, setMood] = useState<string>(item?.mood ?? "");

  const isPastoralType = type === "pastoral" || type === "seguimiento" || type === "consejeria";

  const mutation = useMutation({
    mutationFn: save,
    onMutate: async (vars: any) => {
      await qc.cancelQueries({ queryKey: ["ministry"] });
      const prev = qc.getQueryData<any[]>(["ministry"]);
      const d = vars.data;
      const newId = d.id ?? tempId();
      const nowIso = new Date().toISOString();
      qc.setQueryData<any[]>(["ministry"], (old = []) => {
        if (d.id) return old.map((o) => (o.id === d.id ? { ...o, ...d } : o));
        return [{ ...d, id: newId, completed: false, created_at: nowIso }, ...old];
      });
      return { prev, newId };
    },
    onError: (_e: unknown, _v: unknown, ctx: any) => { if (ctx?.prev) qc.setQueryData(["ministry"], ctx.prev); toast.error("Error al guardar"); },
    onSuccess: (row: any, _v, ctx: any) => {
      if (!row?.id || !ctx?.newId) return;
      qc.setQueryData<any[]>(["ministry"], (old = []) =>
        old.map((o: any) => (o.id === ctx.newId ? { ...o, ...row } : o)),
      );
    },
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (mutation.isPending) return;
    mutation.mutate({ data: {
      id: item?.id,
      type: type as any,
      title,
      scheduled_at: when ? new Date(when).toISOString() : null,
      location: location || null,
      notes: notes || null,
      minutes: minutes ? Number(minutes) : null,
      disciple_id: isPastoralType && discipleId ? discipleId : null,
      mood: isPastoralType && mood ? (mood as any) : null,
    } });
    toast.success("Guardado"); onDone();
  }

  const typeOptions = useMemo(() => {
    const set = new Set<string>(availableTypes);
    if (item?.type) set.add(item.type);
    set.add("otro");
    return Array.from(set);
  }, [availableTypes, item?.type]);

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto">
      <DialogHeader><DialogTitle>{item ? "Editar" : "Nuevo item"}</DialogTitle></DialogHeader>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <Label>Tipo</Label>
          <Select value={type} onValueChange={setType}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {typeOptions.map((t) => (
                <SelectItem key={t} value={t}>{TYPE_META[t]?.label ?? t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div><Label>Título</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} required /></div>
        <div><Label>Fecha y hora</Label><Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></div>
        <div><Label>Lugar</Label><Input value={location} onChange={(e) => setLocation(e.target.value)} /></div>
        <div><Label>Minutos invertidos</Label><Input type="number" inputMode="numeric" min="0" value={minutes} onChange={(e) => setMinutes(e.target.value)} placeholder="ej. 45" /></div>
        {isPastoralType && disciples.length > 0 && (
          <div>
            <Label>Discípulo (opcional)</Label>
            <Select value={discipleId || "__none"} onValueChange={(v) => setDiscipleId(v === "__none" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="Sin vincular" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">Sin vincular</SelectItem>
                {disciples.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}
        {isPastoralType && (
          <div>
            <Label>¿Con qué ánimo lo viste?</Label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {(["excelente","bien","neutro","bajo","mal"] as const).map((m) => {
                const meta = MOOD_META[m];
                const active = mood === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMood(active ? "" : m)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition",
                      active ? "border-foreground bg-foreground/5" : "border-border hover:bg-muted/50",
                    )}
                  >
                    <MoodFace variant={meta.face} size={18} />
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <div>
          <Label>{isPastoralType ? "¿Qué se habló?" : "Notas / ideas"}</Label>
          <Textarea
            rows={isPastoralType ? 6 : 5}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={isPastoralType ? "Temas, oraciones, compromisos, próximo paso…" : ""}
          />
        </div>
        <DialogFooter><Button type="submit" disabled={mutation.isPending}>Guardar</Button></DialogFooter>
      </form>
    </DialogContent>
  );
}

function DisciplesSection({
  disciples, onNew, onOpenProfile, onEdit, onRecord,
}: {
  disciples: any[];
  onNew: () => void;
  onOpenProfile: (d: any) => void;
  onEdit: (d: any) => void;
  onRecord: (d: any) => void;
}) {
  return (
    <section className="space-y-3">
      <header className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold">Discípulos</h2>
          <p className="text-xs text-muted-foreground">Seguí cada pastoral con un toque.</p>
        </div>
        <Button size="sm" variant="outline" onClick={onNew}>
          <UserPlus className="h-4 w-4" /> Discípulo
        </Button>
      </header>
      {disciples.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          Aún no cargaste discípulos. Agregá el primero para llevar el seguimiento.
        </div>
      ) : (
        <ul className="space-y-2">
          {disciples.map((d) => {
            const ageLabel = AGE_GROUPS.find((g) => g.v === d.age_group)?.l;
            const last = d.last_pastoral_at ? new Date(d.last_pastoral_at) : null;
            const days = last ? differenceInCalendarDays(new Date(), last) : null;
            const mood = d.last_mood ? MOOD_META[d.last_mood] : null;
            let bDays: number | null = null;
            let age: number | null = null;
            if (d.birthday) {
              const b = new Date(d.birthday);
              const today = new Date();
              age = today.getFullYear() - b.getFullYear() - (
                today.getMonth() < b.getMonth() ||
                (today.getMonth() === b.getMonth() && today.getDate() < b.getDate()) ? 1 : 0
              );
              let next = new Date(today.getFullYear(), b.getMonth(), b.getDate());
              if (next < new Date(today.getFullYear(), today.getMonth(), today.getDate())) {
                next = new Date(today.getFullYear() + 1, b.getMonth(), b.getDate());
              }
              bDays = differenceInCalendarDays(next, new Date(today.getFullYear(), today.getMonth(), today.getDate()));
            }
            return (
              <li key={d.id} className="rounded-2xl border border-border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <button onClick={() => onOpenProfile(d)} className="min-w-0 flex-1 text-left">
                    <p className="truncate font-medium">{d.name}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {ageLabel ?? "—"}
                      {age != null ? ` · ${age}a` : ""}
                      {d.phone ? ` · ${d.phone}` : ""}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs">
                      {mood && <MoodFace variant={mood.face} size={18} />}
                      <span className="text-muted-foreground">
                        {last ? `Última pastoral: hace ${days}d` : "Sin pastorales aún"}
                      </span>
                      {d.pastoral_count > 0 && (
                        <span className="text-muted-foreground/70">· {d.pastoral_count} total</span>
                      )}
                      {bDays != null && bDays <= 14 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                          <Cake className="h-3 w-3" />{bDays === 0 ? "hoy" : `${bDays}d`}
                        </span>
                      )}
                    </p>
                  </button>
                  <div className="flex shrink-0 gap-1">
                    {d.phone && (
                      <a
                        href={`tel:${d.phone}`}
                        className="grid h-8 w-8 place-items-center rounded-full border border-border text-muted-foreground hover:bg-muted"
                        aria-label="Llamar"
                      >
                        <Phone className="h-4 w-4" />
                      </a>
                    )}
                    <button
                      onClick={() => onRecord(d)}
                      className="grid h-8 w-8 place-items-center rounded-full bg-foreground text-background hover:opacity-90"
                      aria-label="Registrar pastoral"
                    >
                      <PlusIcon className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}