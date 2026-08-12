import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Trash2, Search, StickyNote, ListChecks, RotateCcw, X, ChevronLeft, Check, MoreHorizontal, SquarePen, Palette, Undo2, Redo2 } from "lucide-react";
import { format, isToday, isYesterday, differenceInCalendarDays } from "date-fns";
import { es } from "date-fns/locale";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  listNotes, upsertNote, deleteNote, toggleChecklistItem, toggleDailyItem,
} from "@/lib/notes.functions";
import { tempId } from "@/lib/optimistic";
import { useUIState } from "@/lib/ui-state";
import { useConfirm } from "@/components/ConfirmDialog";
import { RichNoteEditor, htmlToPlainText } from "@/components/notes/RichNoteEditor";

export const Route = createFileRoute("/_authenticated/notas")({
  head: () => ({
    meta: [
      { title: "Notas — DAILYQ" },
      { name: "description", content: "Escribí notas con formato enriquecido, listas y checklists, siempre sincronizadas." },
      { property: "og:title", content: "Notas — DAILYQ" },
      { property: "og:description", content: "Escribí notas con formato enriquecido, listas y checklists, siempre sincronizadas." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://our-life-nest.lovable.app/notas" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Notas — DAILYQ" },
      { name: "twitter:description", content: "Escribí notas con formato enriquecido, listas y checklists, siempre sincronizadas." },
    ],
    links: [{ rel: "canonical", href: "https://our-life-nest.lovable.app/notas" }],
  }),
  component: NotesPage,
  loader: ({ context }) => {
    context.queryClient.prefetchQuery({
      queryKey: ["notes"],
      queryFn: () => listNotes(),
      staleTime: 60_000,
    });
  },
});

type NoteKind = "note" | "checklist" | "daily_checklist";
type Item = { id: string; text: string; done?: boolean };
type Note = {
  id: string;
  kind: NoteKind;
  title: string;
  body: string | null;
  items: Item[];
  daily_state: Record<string, string[]>;
  color: string;
  pinned: boolean;
  updated_at: string;
};

const COLORS = [
  { v: "yellow", c: "var(--blob-yellow)" },
  { v: "pink", c: "var(--blob-pink)" },
  { v: "sky", c: "var(--blob-sky)" },
  { v: "sage", c: "var(--blob-sage)" },
  { v: "lavender", c: "var(--blob-lavender)" },
];

const KIND_LABEL: Record<NoteKind, string> = {
  note: "Nota",
  checklist: "Checklist",
  daily_checklist: "Checklist diaria",
};

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function relativeLabel(iso: string) {
  const d = new Date(iso);
  if (isToday(d)) return format(d, "HH:mm");
  if (isYesterday(d)) return "ayer";
  const diff = Math.abs(differenceInCalendarDays(d, new Date()));
  if (diff < 7) return format(d, "EEEE", { locale: es });
  return format(d, "d/M/yy");
}

function previewText(n: Note, today: string): string {
  if (n.kind === "note") {
    const txt = htmlToPlainText(n.body ?? "");
    return txt || "Sin texto adicional";
  }
  const items = n.items ?? [];
  if (items.length === 0) return "Lista vacía";
  const done = n.kind === "daily_checklist"
    ? items.filter((i) => (n.daily_state?.[today] ?? []).includes(i.id)).length
    : items.filter((i) => i.done).length;
  return `${done}/${items.length} completados`;
}

function groupKey(iso: string): { key: string; label: string; order: number } {
  const d = new Date(iso);
  const diff = differenceInCalendarDays(new Date(), d);
  if (diff < 7) return { key: "7d", label: "Últimos 7 días", order: 0 };
  if (diff < 30) return { key: "30d", label: "Últimos 30 días", order: 1 };
  const label = format(d, "MMMM yyyy", { locale: es });
  return { key: `m-${format(d, "yyyy-MM")}`, label: label.charAt(0).toUpperCase() + label.slice(1), order: 2 };
}

function NotesPage() {
  const qc = useQueryClient();
  const fetchNotes = useServerFn(listNotes);
  const { data, isLoading } = useQuery({ queryKey: ["notes"], queryFn: () => fetchNotes() });
  const notes = (data ?? []) as unknown as Note[];

  const [query, setQuery] = useUIState<string>("notas.query", "");
  const [editing, setEditing] = useState<Note | null>(null);
  const [creating, setCreating] = useState<NoteKind | null>(null);

  const toggleItem = useServerFn(toggleChecklistItem);
  const toggleDay = useServerFn(toggleDailyItem);
  const today = format(new Date(), "yyyy-MM-dd");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes.filter((n) => {
      if (!q) return true;
      const hay = [n.title, n.body ?? "", ...(n.items ?? []).map((i) => i.text)].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }, [notes, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, { label: string; order: number; key: string; items: Note[] }>();
    for (const n of filtered) {
      const g = groupKey(n.updated_at);
      if (!map.has(g.key)) map.set(g.key, { ...g, items: [] });
      map.get(g.key)!.items.push(n);
    }
    return Array.from(map.values()).sort((a, b) =>
      a.order !== b.order ? a.order - b.order : a.key < b.key ? 1 : -1,
    );
  }, [filtered]);

  async function onToggle(n: Note, item: Item) {
    // Optimistic local update — UI shows the change immediately.
    const prev = qc.getQueryData<any[]>(["notes"]);
    qc.setQueryData<any[]>(["notes"], (old = []) =>
      old.map((o: any) => {
        if (o.id !== n.id) return o;
        if (n.kind === "daily_checklist") {
          const ds = { ...(o.daily_state ?? {}) };
          const arr: string[] = Array.isArray(ds[today]) ? [...ds[today]] : [];
          const idx = arr.indexOf(item.id);
          if (idx >= 0) arr.splice(idx, 1);
          else arr.push(item.id);
          ds[today] = arr;
          return { ...o, daily_state: ds };
        }
        return {
          ...o,
          items: (o.items ?? []).map((it: any) => (it.id === item.id ? { ...it, done: !it.done } : it)),
        };
      }),
    );
    try {
      if (n.kind === "daily_checklist") {
        await toggleDay({ data: { id: n.id, itemId: item.id, date: today } });
      } else if (n.kind === "checklist") {
        await toggleItem({ data: { id: n.id, itemId: item.id, done: !item.done } });
      }
    } catch {
      if (prev) qc.setQueryData(["notes"], prev);
      toast.error("No se pudo actualizar el ítem");
    }
  }

  return (
    <div className="stagger-in -mx-4 -mb-24 -mt-2 flex min-h-[calc(100vh-8rem)] flex-col sm:mx-0">
      <header className="px-4 pt-4 sm:px-0">
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Notas</h1>
        <p className="mt-1 text-sm text-muted-foreground">{notes.length} {notes.length === 1 ? "nota" : "notas"}</p>
        <div className="mt-4 flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar"
              className="h-12 rounded-full border-border bg-card pl-10 shadow-sm"
            />
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                onContextMenu={(e) => e.preventDefault()}
                className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-card shadow-sm transition active:scale-95"
                aria-label="Nueva nota"
              >
                <SquarePen className="h-5 w-5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={8}>
              <DropdownMenuLabel>Nuevo</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setCreating("note")}>
                <StickyNote className="mr-2 h-4 w-4" /> Nota libre
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setCreating("checklist")}>
                <ListChecks className="mr-2 h-4 w-4" /> Checklist
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setCreating("daily_checklist")}>
                <RotateCcw className="mr-2 h-4 w-4" /> Checklist diaria
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="flex-1 px-4 pb-8 pt-4 sm:px-0">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Cargando…</p>
        ) : filtered.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
            {notes.length === 0 ? "Aún no tienes notas. Crea la primera con el botón ✎." : "Sin resultados."}
          </p>
        ) : (
          <div className="space-y-6">
            {grouped.map((group) => (
              <section key={group.key}>
                <h2 className="mb-2 px-1 text-lg font-bold tracking-tight">{group.label}</h2>
                <ul className="overflow-hidden rounded-2xl border border-border bg-card">
                  {group.items.map((n, idx) => (
                    <li key={n.id} className={cn(idx > 0 && "border-t border-border/60")}>
                      <button
                        type="button"
                        onClick={() => setEditing(n)}
                        className="block w-full px-4 py-3 text-left transition active:bg-muted/60"
                      >
                        <p className="truncate text-[15px] font-semibold">
                          {n.title || "Sin título"}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          <span className="font-medium text-foreground/70">{relativeLabel(n.updated_at)}</span>
                          <span className="mx-1.5">·</span>
                          {previewText(n, today)}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>

      <NoteEditor
        key={editing?.id ?? creating ?? "closed"}
        open={!!editing || !!creating}
        note={editing}
        kind={creating ?? editing?.kind ?? "note"}
        onToggleItem={onToggle}
        onClose={() => { setEditing(null); setCreating(null); }}
      />
    </div>
  );
}

const DRAFT_KEY = "dailyq:note-draft:v1";
type Snapshot = { title: string; body: string; items: Item[] };

function isEmptySnap(s: Snapshot, kind: NoteKind) {
  const t = s.title.trim();
  if (kind === "note") return !t && !s.body.trim();
  return !t && s.items.every((i) => !i.text.trim());
}

function NoteEditor({
  open, note, kind, onClose, onToggleItem,
}: { open: boolean; note: Note | null; kind: NoteKind; onClose: () => void; onToggleItem: (n: Note, i: Item) => void }) {
  const qc = useQueryClient();
  const save = useServerFn(upsertNote);
  const del = useServerFn(deleteNote);

  // Persistent id once a new note is autosaved, so subsequent saves UPDATE
  const [persistedId, setPersistedId] = useState<string | undefined>(note?.id);
  const [title, setTitle] = useState(note?.title ?? "");
  const [body, setBody] = useState(note?.body ?? "");
  const [items, setItems] = useState<Item[]>(note?.items ?? []);
  const [color, setColor] = useState(note?.color ?? "yellow");
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<"idle" | "dirty" | "saving" | "saved" | "error">("idle");

  // Undo / Redo history of snapshots
  const historyRef = useRef<Snapshot[]>([]);
  const futureRef = useRef<Snapshot[]>([]);
  const skipHistoryRef = useRef(false);
  const [historyTick, setHistoryTick] = useState(0);

  // Reset when target note changes
  useEffect(() => {
    if (!open) return;
    setPersistedId(note?.id);

    // Try to recover a local draft for new notes (no note id)
    let initTitle = note?.title ?? "";
    let initBody = note?.body ?? "";
    let initItems: Item[] = note?.items ?? [];
    const initColor = note?.color ?? "yellow";
    if (!note?.id && typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(DRAFT_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.kind === kind) {
            initTitle = parsed.title ?? "";
            initBody = parsed.body ?? "";
            initItems = Array.isArray(parsed.items) ? parsed.items : [];
            if (initTitle.trim() || initBody.trim() || initItems.some((i: Item) => i.text?.trim())) {
              toast.message("Borrador recuperado", { description: "Se restauró lo que estabas escribiendo." });
            }
          }
        }
      } catch { /* ignore */ }
    }

    skipHistoryRef.current = true;
    setTitle(initTitle);
    setBody(initBody);
    setItems(initItems);
    setColor(initColor);
    setDraft("");
    setStatus("idle");
    historyRef.current = [{ title: initTitle, body: initBody, items: initItems }];
    futureRef.current = [];
    setHistoryTick((t) => t + 1);
  }, [note?.id, kind, open]);

  // Push history snapshot (debounced) whenever content changes
  useEffect(() => {
    if (!open) return;
    if (skipHistoryRef.current) { skipHistoryRef.current = false; return; }
    const snap: Snapshot = { title, body, items };
    const t = setTimeout(() => {
      const top = historyRef.current[historyRef.current.length - 1];
      if (top && top.title === snap.title && top.body === snap.body && JSON.stringify(top.items) === JSON.stringify(snap.items)) return;
      historyRef.current.push(snap);
      if (historyRef.current.length > 100) historyRef.current.shift();
      futureRef.current = [];
      setHistoryTick((x) => x + 1);
    }, 350);
    return () => clearTimeout(t);
  }, [title, body, items, open]);

  // Local-storage draft (only meaningful for new notes)
  useEffect(() => {
    if (!open || persistedId) return;
    if (typeof window === "undefined") return;
    const snap = { kind, title, body, items, color };
    if (isEmptySnap({ title, body, items }, kind)) {
      localStorage.removeItem(DRAFT_KEY);
      return;
    }
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(snap)); } catch { /* ignore */ }
  }, [title, body, items, color, kind, open, persistedId]);

  const saveMutation = useMutation({
    mutationFn: save,
    onMutate: async (vars: any) => {
      await qc.cancelQueries({ queryKey: ["notes"] });
      const prev = qc.getQueryData<any[]>(["notes"]);
      const d = vars.data;
      const newId = d.id ?? tempId();
      const nowIso = new Date().toISOString();
      qc.setQueryData<any[]>(["notes"], (old = []) => {
        if (d.id) return old.map((o) => (o.id === d.id ? { ...o, ...d, updated_at: nowIso } : o));
        return [{ ...d, id: newId, pinned: false, daily_state: {}, updated_at: nowIso }, ...old];
      });
      return { prev, newId };
    },
    onError: (_e: unknown, _v: unknown, ctx: any) => { if (ctx?.prev) qc.setQueryData(["notes"], ctx.prev); },
    onSuccess: (row: any, _v, ctx: any) => {
      if (!row?.id || !ctx?.newId) return;
      qc.setQueryData<any[]>(["notes"], (old = []) =>
        old.map((o) => (o.id === ctx.newId ? { ...o, ...row } : o)),
      );
    },
  });
  const delMutation = useMutation({
    mutationFn: del,
    onMutate: async (vars: any) => {
      await qc.cancelQueries({ queryKey: ["notes"] });
      const prev = qc.getQueryData<any[]>(["notes"]);
      qc.setQueryData<any[]>(["notes"], (old = []) => old.filter((o) => o.id !== vars.data.id));
      return { prev };
    },
    onError: (_e: unknown, _v: unknown, ctx: any) => { if (ctx?.prev) qc.setQueryData(["notes"], ctx.prev); toast.error("Error al borrar"); },
  });
  const { confirm, dialog } = useConfirm();

  const performSave = useCallback(async (opts?: { silent?: boolean }): Promise<{ ok: boolean; id?: string }> => {
    const snap: Snapshot = { title, body, items };
    if (isEmptySnap(snap, kind) && !persistedId) {
      return { ok: true };
    }
    setStatus("saving");
    try {
      const row: any = await saveMutation.mutateAsync({
        data: {
          id: persistedId,
          kind,
          title,
          body: kind === "note" ? body : null,
          items: kind === "note" ? [] : items,
          color,
        },
      });
      const newId = row?.id ?? persistedId;
      if (newId && newId !== persistedId) setPersistedId(newId);
      setStatus("saved");
      try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
      return { ok: true, id: newId };
    } catch (e) {
      setStatus("error");
      if (!opts?.silent) toast.error("No se pudo guardar. Tu texto sigue acá.");
      return { ok: false };
    }
  }, [title, body, items, color, kind, persistedId, saveMutation]);

  const performSaveRef = useRef(performSave);
  useEffect(() => { performSaveRef.current = performSave; }, [performSave]);

  // Dedupe concurrent saves: if a save is in flight, reuse its promise.
  const inFlightRef = useRef<Promise<{ ok: boolean; id?: string }> | null>(null);
  const queuedRef = useRef<Promise<{ ok: boolean; id?: string }> | null>(null);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dedupedSave = useCallback((opts?: { silent?: boolean }) => {
    if (inFlightRef.current) {
      // Coalesce: queue at most one follow-up that runs after the current save
      if (!queuedRef.current) {
        queuedRef.current = inFlightRef.current.then(() => {
          queuedRef.current = null;
          return runSave(opts);
        });
      }
      return queuedRef.current;
    }
    return runSave(opts);

    function runSave(o?: { silent?: boolean }) {
      const p = performSaveRef.current(o).finally(() => {
        if (inFlightRef.current === p) inFlightRef.current = null;
      });
      inFlightRef.current = p;
      return p;
    }
  }, []);

  // Autosave (debounced) while editing
  useEffect(() => {
    if (!open) return;
    if (status !== "dirty") return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => { dedupedSave({ silent: true }); }, 1200);
    return () => { if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current); };
  }, [status, open, title, body, items, color, dedupedSave]);

  // Mark dirty on any change
  const markDirty = () => setStatus((s) => (s === "saving" ? s : "dirty"));

  const closingRef = useRef(false);
  async function onCloseRequested() {
    if (closingRef.current) return;
    closingRef.current = true;
    // Cancel any pending autosave so it can't fire a duplicate insert
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    try {
      const res = await dedupedSave();
      if (res.ok) onClose();
    } finally {
      closingRef.current = false;
    }
  }

  function undo() {
    if (historyRef.current.length <= 1) return;
    const current = historyRef.current.pop()!;
    futureRef.current.push(current);
    const prev = historyRef.current[historyRef.current.length - 1];
    skipHistoryRef.current = true;
    setTitle(prev.title); setBody(prev.body); setItems(prev.items);
    markDirty();
    setHistoryTick((x) => x + 1);
  }
  function redo() {
    const next = futureRef.current.pop();
    if (!next) return;
    historyRef.current.push(next);
    skipHistoryRef.current = true;
    setTitle(next.title); setBody(next.body); setItems(next.items);
    markDirty();
    setHistoryTick((x) => x + 1);
  }
  const canUndo = historyRef.current.length > 1;
  const canRedo = futureRef.current.length > 0;
  // Keep referenced so eslint sees historyTick used:
  void historyTick;

  function onDelete() {
    if (!note) return;
    confirm({
      description: `¿Eliminar la nota "${note.title || "(sin título)"}"? Esta acción no se puede deshacer.`,
      onConfirm: () => {
        delMutation.mutate({ data: { id: note.id } });
        try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
        toast.success("Nota eliminada");
        onClose();
      },
    });
  }

  function addItem() {
    const t = draft.trim();
    if (!t) return;
    setItems((arr) => [...arr, { id: uid(), text: t, done: false }]);
    setDraft("");
    markDirty();
  }

  const today = format(new Date(), "yyyy-MM-dd");
  const accent = COLORS.find((c) => c.v === color)?.c ?? "var(--blob-yellow)";

  const statusLabel =
    status === "saving" ? "Guardando…" :
    status === "saved" ? "Guardado" :
    status === "dirty" ? "Sin guardar" :
    status === "error" ? "Error al guardar" : "";

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onCloseRequested(); }}>
      <DialogContent
        className="left-0 top-0 max-h-none h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 gap-0 rounded-none border-0 bg-background p-0 [&>button.absolute]:hidden"
      >
        <DialogTitle className="sr-only">{note ? "Editar nota" : "Nueva nota"}</DialogTitle>

        {/* Top bar */}
        <div className="flex items-center justify-between gap-2 px-3 pt-3">
          <button
            type="button"
            onClick={onCloseRequested}
            className="grid h-10 w-10 place-items-center rounded-full bg-card shadow-sm transition active:scale-95"
            aria-label="Volver"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={undo}
              disabled={!canUndo}
              className="grid h-10 w-10 place-items-center rounded-full bg-card shadow-sm transition active:scale-95 disabled:opacity-40"
              aria-label="Deshacer"
            >
              <Undo2 className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={!canRedo}
              className="grid h-10 w-10 place-items-center rounded-full bg-card shadow-sm transition active:scale-95 disabled:opacity-40"
              aria-label="Rehacer"
            >
              <Redo2 className="h-5 w-5" />
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="grid h-10 w-10 place-items-center rounded-full bg-card shadow-sm transition active:scale-95"
                  aria-label="Más"
                >
                  <MoreHorizontal className="h-5 w-5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel className="flex items-center gap-2"><Palette className="h-4 w-4" /> Color</DropdownMenuLabel>
                <div className="flex gap-2 px-2 py-1.5">
                  {COLORS.map((c) => (
                    <button
                      key={c.v}
                      type="button"
                      onClick={() => { setColor(c.v); markDirty(); }}
                      className={cn("h-7 w-7 rounded-full border-2", color === c.v ? "border-foreground" : "border-transparent")}
                      style={{ background: c.c }}
                      aria-label={c.v}
                    />
                  ))}
                </div>
                {note && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={onDelete} className="text-destructive focus:text-destructive">
                      <Trash2 className="mr-2 h-4 w-4" /> Eliminar
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <button
              type="button"
              onClick={onCloseRequested}
              disabled={saveMutation.isPending}
              className="grid h-10 w-10 place-items-center rounded-full text-[var(--ink,#0a0a0d)] shadow-sm transition active:scale-95"
              style={{ background: accent }}
              aria-label="Guardar"
            >
              <Check className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 pb-10 pt-4">
          <input
            value={title}
            onChange={(e) => { setTitle(e.target.value); markDirty(); }}
            placeholder="Título"
            className="w-full border-0 bg-transparent font-display text-3xl font-bold leading-tight tracking-tight outline-none placeholder:text-muted-foreground/50"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            {note ? format(new Date(note.updated_at), "d/M/yy · HH:mm") : "Ahora"} · {KIND_LABEL[kind]}
            {statusLabel && <span className="ml-2 italic">· {statusLabel}</span>}
          </p>

          {kind === "note" ? (
            <RichNoteEditor
              value={body}
              onChange={(html) => { setBody(html); markDirty(); }}
            />
          ) : (
            <div className="mt-4 space-y-2">
              {kind === "daily_checklist" && (
                <p className="text-xs text-muted-foreground">Se reinicia cada día automáticamente.</p>
              )}
              <ul className="space-y-1.5">
                {items.map((it, idx) => {
                  const isDoneDaily = note && kind === "daily_checklist" && (note.daily_state?.[today] ?? []).includes(it.id);
                  return (
                    <li key={it.id} className="flex items-center gap-3">
                      {kind === "checklist" ? (
                        <Checkbox
                          checked={!!it.done}
                          onCheckedChange={(v) => {
                            const next = [...items];
                            next[idx] = { ...it, done: !!v };
                            setItems(next); markDirty();
                          }}
                          className="h-5 w-5"
                        />
                      ) : (
                        <Checkbox
                          checked={!!isDoneDaily}
                          onCheckedChange={() => note && onToggleItem(note, it)}
                          disabled={!note}
                          className="h-5 w-5"
                        />
                      )}
                      <input
                        value={it.text}
                        onChange={(e) => {
                          const next = [...items];
                          next[idx] = { ...it, text: e.target.value };
                          setItems(next); markDirty();
                        }}
                        className={cn(
                          "flex-1 border-0 bg-transparent text-base outline-none",
                          (it.done || isDoneDaily) && "text-muted-foreground line-through",
                        )}
                      />
                      <button
                        type="button"
                        onClick={() => confirm({
                          description: `¿Eliminar el item "${it.text || "(vacío)"}"?`,
                          onConfirm: () => { setItems((arr) => arr.filter((_, i) => i !== idx)); markDirty(); },
                        })}
                        className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition hover:bg-muted"
                        aria-label="Eliminar item"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="flex items-center gap-2 pt-2">
                <span className="h-5 w-5 rounded-sm border-2 border-muted-foreground/40" />
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addItem(); } }}
                  placeholder="Agregar item"
                  className="flex-1 border-0 bg-transparent text-base outline-none placeholder:text-muted-foreground/60"
                />
              </div>
            </div>
          )}
        </div>
        {dialog}
      </DialogContent>
    </Dialog>
  );
}