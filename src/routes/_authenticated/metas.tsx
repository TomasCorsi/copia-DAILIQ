import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Trash2, Pencil, CheckCircle2, Circle, X } from "lucide-react";
import { listGoals, upsertGoal, deleteGoal, upsertSubtask, deleteSubtask } from "@/lib/goals.functions";
import { ShareWithPartnerToggle } from "@/components/couple/ShareWithPartnerToggle";
import { useCouple } from "@/hooks/useCouple";
import { useAuth } from "@/hooks/useAuth";
import { tempId } from "@/lib/optimistic";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { celebrate } from "@/lib/celebrate";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { format, differenceInDays } from "date-fns";
import { es } from "date-fns/locale";
import { BlobCard } from "@/components/blob/BlobCard";
import { StickerLabel } from "@/components/blob/StickerLabel";
import { PageTransition } from "@/components/blob/PageTransition";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfirm } from "@/components/ConfirmDialog";

export const Route = createFileRoute("/_authenticated/metas")({
  head: () => ({
    meta: [
      { title: "Metas — DAILYQ" },
      { name: "description", content: "Definí metas con subtareas, fecha objetivo y progreso, y compartilas con tu pareja." },
      { property: "og:title", content: "Metas — DAILYQ" },
      { property: "og:description", content: "Definí metas con subtareas, fecha objetivo y progreso, y compartilas con tu pareja." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://our-life-nest.lovable.app/metas" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Metas — DAILYQ" },
      { name: "twitter:description", content: "Definí metas con subtareas, fecha objetivo y progreso, y compartilas con tu pareja." },
    ],
    links: [{ rel: "canonical", href: "https://our-life-nest.lovable.app/metas" }],
  }),
  component: GoalsPage,
  loader: ({ context }) => {
    context.queryClient.prefetchQuery({
      queryKey: ["goals"],
      queryFn: () => listGoals(),
      staleTime: 60_000,
    });
  },
});

const CATS = [
  { v: "personal", label: "Personal", bg: "var(--blob-sky)" },
  { v: "carrera", label: "Carrera", bg: "var(--blob-coral)" },
  { v: "salud", label: "Salud", bg: "var(--blob-sage)" },
  { v: "finanzas", label: "Finanzas", bg: "var(--blob-yellow)" },
  { v: "viajes", label: "Viajes", bg: "var(--blob-lavender)" },
  { v: "ministerio", label: "Ministerio", bg: "var(--blob-pink)" },
];

function progressOf(g: any): number {
  if (g.progress_override != null) return g.progress_override;
  const subs = g.goal_subtasks ?? [];
  if (subs.length === 0) return g.status === "completed" ? 100 : 0;
  const done = subs.filter((s: any) => s.completed).length;
  return Math.round((done / subs.length) * 100);
}

function GoalsPage() {
  const fetchGoals = useServerFn(listGoals);
  const goals = useQuery({ queryKey: ["goals"], queryFn: () => fetchGoals() });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [filter, setFilter] = useState<"todas" | "activas" | "completadas" | "pareja">("todas");
  const all = goals.data ?? [];
  const visible = all.filter((g: any) => {
    if (filter === "activas") return g.status !== "completed";
    if (filter === "completadas") return g.status === "completed";
    if (filter === "pareja") return g.category === "ministerio" || g.category === "viajes" || g.category === "finanzas";
    return true;
  });

  return (
    <PageTransition>
      <div className="stagger-in space-y-6">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Tus metas</p>
            <h1 className="mt-1 font-display text-4xl text-balance leading-tight">
              Sueños <span className="italic">solo para ustedes</span>
            </h1>
          </div>
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null); }}>
            <DialogTrigger asChild>
              <Button className="h-11 rounded-full bg-[var(--ink)] text-background hover:bg-[var(--ink)]/90">
                <Plus className="h-4 w-4" /> Meta
              </Button>
            </DialogTrigger>
            <GoalDialog key={editing?.id ?? "new"} goal={editing} onDone={() => { setOpen(false); setEditing(null); }} />
          </Dialog>
        </header>

        <Tabs value={filter} onValueChange={(v) => setFilter(v as any)}>
          <TabsList className="w-full">
            <TabsTrigger value="todas" className="flex-1">Todas <span className="ml-1 text-xs opacity-60">{all.length}</span></TabsTrigger>
            <TabsTrigger value="activas" className="flex-1">Activas</TabsTrigger>
            <TabsTrigger value="pareja" className="flex-1">Pareja</TabsTrigger>
            <TabsTrigger value="completadas" className="flex-1">Hechas</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="grid gap-4 sm:grid-cols-2">
          {visible.length === 0 && (
            <BlobCard className="sm:col-span-2 bg-card p-10 text-center text-sm text-muted-foreground">
              {all.length === 0 ? "Definí tu primera meta. Soñá en grande." : "Sin metas en este filtro."}
            </BlobCard>
          )}
        </div>

        <div className="space-y-6">
          {CATS.map((cat) => {
            const groupGoals = visible.filter((g: any) => g.category === cat.v);
            if (groupGoals.length === 0) return null;
            return (
              <section key={cat.v} className="space-y-3">
                <header className="flex items-center gap-2 px-1">
                  <span
                    className="inline-block h-3 w-3 rounded-full"
                    style={{ background: cat.bg }}
                    aria-hidden
                  />
                  <h2 className="font-display text-xl leading-none">{cat.label}</h2>
                  <span className="text-xs text-muted-foreground">
                    · {groupGoals.length} {groupGoals.length === 1 ? "meta" : "metas"}
                  </span>
                </header>
                <div className="grid gap-4 sm:grid-cols-2">
                  {groupGoals.map((g: any, i: number) => (
                    <GoalCard key={g.id} goal={g} index={i} onEdit={() => { setEditing(g); setOpen(true); }} />
                  ))}
                </div>
              </section>
            );
          })}
          {/* Metas con categoría desconocida */}
          {(() => {
            const known = new Set(CATS.map((c) => c.v));
            const others = visible.filter((g: any) => !known.has(g.category));
            if (others.length === 0) return null;
            return (
              <section className="space-y-3">
                <header className="flex items-center gap-2 px-1">
                  <h2 className="font-display text-xl leading-none">Otras</h2>
                  <span className="text-xs text-muted-foreground">· {others.length}</span>
                </header>
                <div className="grid gap-4 sm:grid-cols-2">
                  {others.map((g: any, i: number) => (
                    <GoalCard key={g.id} goal={g} index={i} onEdit={() => { setEditing(g); setOpen(true); }} />
                  ))}
                </div>
              </section>
            );
          })()}
        </div>
      </div>
    </PageTransition>
  );
}

function GoalCard({ goal, index, onEdit }: { goal: any; index: number; onEdit: () => void }) {
  const qc = useQueryClient();
  const del = useServerFn(deleteGoal);
  const save = useServerFn(upsertGoal);
  const toggleSub = useServerFn(upsertSubtask);
  const delSub = useServerFn(deleteSubtask);
  const [newSub, setNewSub] = useState("");
  const { confirm, dialog } = useConfirm();
  const p = progressOf(goal);
  const cat = CATS.find((c) => c.v === goal.category) ?? CATS[0];
  const overdue = goal.target_date && goal.status !== "completed" && new Date(goal.target_date) < new Date();
  const daysLeft = goal.target_date && goal.status !== "completed" && !overdue
    ? differenceInDays(new Date(goal.target_date), new Date())
    : null;
  const tilt = ((index % 4) - 1.5) * 1.4;

  function complete() {
    const prev = qc.getQueryData<any[]>(["goals"]);
    qc.setQueryData<any[]>(["goals"], (old = []) =>
      old.map((g: any) => (g.id === goal.id ? { ...g, status: "completed", progress_override: 100 } : g)),
    );
    save({ data: { id: goal.id, title: goal.title, description: goal.description, category: goal.category, image_url: goal.image_url, target_date: goal.target_date, status: "completed", progress_override: 100 } })
      .then((r: any) => { celebrate(r); })
      .catch(() => { if (prev) qc.setQueryData(["goals"], prev); toast.error("No se pudo completar la meta"); });
  }

  function addSub(e: React.FormEvent) {
    e.preventDefault();
    const text = newSub.trim();
    if (!text) return;
    setNewSub("");
    const prev = qc.getQueryData<any[]>(["goals"]);
    const newId = tempId();
    const orderIndex = goal.goal_subtasks?.length ?? 0;
    const sub = { id: newId, goal_id: goal.id, title: text, completed: false, order_index: orderIndex };
    qc.setQueryData<any[]>(["goals"], (old = []) =>
      old.map((g: any) => (g.id === goal.id ? { ...g, goal_subtasks: [...(g.goal_subtasks ?? []), sub] } : g)),
    );
    toggleSub({ data: { goal_id: goal.id, title: text, completed: false, order_index: orderIndex } })
      .then((row: any) => {
        if (!row?.id) return;
        qc.setQueryData<any[]>(["goals"], (old = []) =>
          old.map((g: any) =>
            g.id === goal.id
              ? { ...g, goal_subtasks: (g.goal_subtasks ?? []).map((s: any) => (s.id === newId ? { ...s, ...row } : s)) }
              : g,
          ),
        );
      })
      .catch(() => { if (prev) qc.setQueryData(["goals"], prev); toast.error("No se pudo añadir la sub-tarea"); });
  }

  function toggleSubLocal(s: any) {
    const prev = qc.getQueryData<any[]>(["goals"]);
    qc.setQueryData<any[]>(["goals"], (old = []) =>
      old.map((g: any) =>
        g.id === goal.id
          ? { ...g, goal_subtasks: (g.goal_subtasks ?? []).map((x: any) => (x.id === s.id ? { ...x, completed: !x.completed } : x)) }
          : g,
      ),
    );
    toggleSub({ data: { id: s.id, goal_id: goal.id, title: s.title, completed: !s.completed, order_index: s.order_index } })
      .catch(() => { if (prev) qc.setQueryData(["goals"], prev); toast.error("No se pudo actualizar la sub-tarea"); });
  }

  function deleteSubLocal(s: any) {
    const prev = qc.getQueryData<any[]>(["goals"]);
    qc.setQueryData<any[]>(["goals"], (old = []) =>
      old.map((g: any) =>
        g.id === goal.id ? { ...g, goal_subtasks: (g.goal_subtasks ?? []).filter((x: any) => x.id !== s.id) } : g,
      ),
    );
    delSub({ data: { id: s.id } })
      .catch(() => { if (prev) qc.setQueryData(["goals"], prev); toast.error("No se pudo eliminar la sub-tarea"); });
  }

  function deleteGoalLocal() {
    const prev = qc.getQueryData<any[]>(["goals"]);
    qc.setQueryData<any[]>(["goals"], (old = []) => old.filter((g: any) => g.id !== goal.id));
    del({ data: { id: goal.id } })
      .catch(() => { if (prev) qc.setQueryData(["goals"], prev); toast.error("No se pudo eliminar la meta"); });
  }

  function confirmDeleteGoal() {
    confirm({
      description: `¿Eliminar la meta "${goal.title}"? Se perderán también sus sub-tareas.`,
      onConfirm: deleteGoalLocal,
    });
  }

  function confirmDeleteSub(s: any) {
    confirm({
      description: `¿Eliminar la sub-tarea "${s.title}"?`,
      onConfirm: () => deleteSubLocal(s),
    });
  }

  return (
    <BlobCard tilt={tilt} interactive className="overflow-hidden p-0" style={{ background: cat.bg, color: "var(--ink)" }}>
      {goal.image_url && <img src={goal.image_url} alt={`Imagen de la meta ${goal.title}`} className="h-32 w-full object-cover" />}
      <div className="p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <StickerLabel color="var(--card)" rotate={-tilt * 2}>{cat.label}</StickerLabel>
              {goal.status === "completed" && (
                <StickerLabel color="var(--blob-sage)" rotate={tilt}>✓ Completada</StickerLabel>
              )}
              {overdue && (
                <StickerLabel color="var(--blob-coral)" rotate={-tilt}>
                  Atrasada {differenceInDays(new Date(), new Date(goal.target_date))}d
                </StickerLabel>
              )}
              {daysLeft != null && daysLeft <= 30 && (
                <StickerLabel color="var(--blob-yellow)" rotate={tilt}>
                  {daysLeft === 0 ? "¡Hoy!" : `${daysLeft}d restantes`}
                </StickerLabel>
              )}
            </div>
            <h3 className="mt-3 font-display text-2xl leading-tight">{goal.title}</h3>
            {goal.description && <p className="mt-1 text-sm opacity-80">{goal.description}</p>}
          </div>
          <div className="flex gap-1">
            <Button size="icon" variant="ghost" onClick={onEdit}><Pencil className="h-4 w-4" /></Button>
            <Button size="icon" variant="ghost" onClick={confirmDeleteGoal}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="opacity-70">Progreso</span>
            <span className="font-semibold">{p}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[var(--ink)]/15">
            <span className="block h-full rounded-full bg-[var(--ink)] transition-all" style={{ width: `${p}%` }} />
          </div>
          {goal.target_date && (
            <p className="mt-2 text-xs opacity-70">
              Objetivo: {format(new Date(goal.target_date), "d 'de' MMM yyyy", { locale: es })}
            </p>
          )}
        </div>

        {(goal.goal_subtasks ?? []).length > 0 && (
          <ul className="mt-4 space-y-1">
            {goal.goal_subtasks.sort((a: any, b: any) => a.order_index - b.order_index).map((s: any) => (
              <li key={s.id} className="flex items-center gap-2 rounded-full px-2 py-1 hover:bg-[var(--ink)]/10">
                <button onClick={() => toggleSubLocal(s)}>
                  {s.completed ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4 opacity-60" />}
                </button>
                <span className={cn("flex-1 text-sm", s.completed && "line-through opacity-50")}>{s.title}</span>
                <button onClick={() => confirmDeleteSub(s)}>
                  <X className="h-3 w-3 opacity-60" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={addSub} className="mt-3 flex gap-2">
          <Input placeholder="+ Sub-tarea" value={newSub} onChange={(e) => setNewSub(e.target.value)} className="h-9 rounded-full bg-card/60" />
          <Button type="submit" size="sm" variant="ghost" className="rounded-full">Añadir</Button>
        </form>

        {goal.status !== "completed" && (
          <Button onClick={complete} size="sm" className="mt-3 w-full rounded-full bg-[var(--ink)] text-background hover:bg-[var(--ink)]/90">
            ✓ Marcar como completada
          </Button>
        )}
      </div>
      {dialog}
    </BlobCard>
  );
}

function GoalDialog({ goal, onDone }: { goal: any; onDone: () => void }) {
  const qc = useQueryClient();
  const save = useServerFn(upsertGoal);
  const [title, setTitle] = useState(goal?.title ?? "");
  const [desc, setDesc] = useState(goal?.description ?? "");
  const [category, setCategory] = useState(goal?.category ?? "personal");
  const [image, setImage] = useState(goal?.image_url ?? "");
  const [date, setDate] = useState(goal?.target_date ?? "");
  const couple = useCouple();
  const { user } = useAuth();
  const myId = user?.id;
  const isPartnerCreated = !!goal?.id && goal?.created_by && myId && goal.created_by !== myId;
  const [shared, setShared] = useState<boolean>(
    goal?.shared_with_partner ?? couple.defaultFor("goals"),
  );

  const mutation = useMutation({
    mutationFn: save,
    onMutate: async (vars: any) => {
      await qc.cancelQueries({ queryKey: ["goals"] });
      const prev = qc.getQueryData<any[]>(["goals"]);
      const d = vars.data;
      const newId = d.id ?? tempId();
      qc.setQueryData<any[]>(["goals"], (old = []) => {
        if (d.id) return old.map((o) => (o.id === d.id ? { ...o, ...d } : o));
        return [{ ...d, id: newId, goal_subtasks: [] }, ...old];
      });
      return { prev, newId };
    },
    onError: (_e: unknown, _v: unknown, ctx: any) => { if (ctx?.prev) qc.setQueryData(["goals"], ctx.prev); toast.error("Error al guardar"); },
    onSuccess: (row: any, _v, ctx: any) => {
      if (!row?.id || !ctx?.newId) return;
      qc.setQueryData<any[]>(["goals"], (old = []) =>
        old.map((o) => (o.id === ctx.newId ? { ...o, ...row, goal_subtasks: o.goal_subtasks ?? [] } : o)),
      );
    },
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (mutation.isPending) return;
    mutation.mutate({ data: { id: goal?.id, title, description: desc || null, category: category as any, image_url: image || null, target_date: date || null, status: goal?.status ?? "active", shared_with_partner: shared } });
    toast.success("Guardado"); onDone();
  }

  return (
    <DialogContent>
      <DialogHeader><DialogTitle>{goal ? "Editar meta" : "Nueva meta"}</DialogTitle></DialogHeader>
      <form onSubmit={submit} className="space-y-3">
        {goal?.id && (
          <div className="rounded-full bg-muted px-3 py-1.5 text-xs text-muted-foreground">
            {isPartnerCreated
              ? <>💞 Compartido por <span className="font-medium">{couple.partner?.display_name ?? "tu pareja"}</span></>
              : <>✨ Creado por vos</>}
          </div>
        )}
        <div><Label>Título</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} required /></div>
        <div><Label>Descripción</Label><Textarea value={desc} onChange={(e) => setDesc(e.target.value)} /></div>
        <div>
          <Label>Categoría</Label>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{CATS.map((c) => <SelectItem key={c.v} value={c.v}>{c.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div><Label>Imagen (URL)</Label><Input value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://..." /></div>
        <div><Label>Fecha objetivo</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <ShareWithPartnerToggle section="goals" value={shared} onChange={setShared} />
        <DialogFooter><Button type="submit" disabled={mutation.isPending}>Guardar</Button></DialogFooter>
      </form>
    </DialogContent>
  );
}