import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AnimatePresence, motion } from "framer-motion";
import { X, Sparkles, BookOpen } from "lucide-react";
import { MOODS, type MoodDef } from "./moods";
import { MoodBlob } from "./MoodBlob";
import { saveMoodWithMessage, type MoodEntry } from "@/lib/mood.functions";

function localDateISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

export function MoodCheckInDialog({
  open,
  onClose,
  onSaved,
  currentMood,
}: {
  open: boolean;
  onClose: () => void;
  onSaved?: (entry: MoodEntry) => void;
  currentMood?: string | null;
}) {
  const qc = useQueryClient();
  const save = useServerFn(saveMoodWithMessage);
  const [selected, setSelected] = useState<MoodDef | null>(null);
  const [result, setResult] = useState<MoodEntry | null>(null);

  const mutation = useMutation({
    mutationFn: (mood: MoodDef) => save({ data: { mood: mood.key, entryDate: localDateISO() } }),
    onSuccess: (entry) => {
      setResult(entry);
      qc.invalidateQueries({ queryKey: ["mood", "today"] });
      qc.invalidateQueries({ queryKey: ["mood", "recent"] });
      onSaved?.(entry);
    },
  });

  function handleClose() {
    setSelected(null);
    setResult(null);
    mutation.reset();
    onClose();
  }

  function handlePick(m: MoodDef) {
    setSelected(m);
    mutation.mutate(m);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
        >
          <motion.div
            className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-[36px] bg-background p-6 shadow-2xl sm:rounded-[36px]"
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={handleClose}
              aria-label="Cerrar"
              className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-muted text-muted-foreground"
            >
              <X className="h-4 w-4" />
            </button>

            {!result ? (
              <>
                <header className="pr-10">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                    {currentMood ? "Cambiar ánimo de hoy" : "Check-in del día"}
                  </p>
                  <h2 className="mt-1 font-display text-2xl leading-tight">
                    {currentMood ? "¿Cómo te sentís ahora?" : "¿Cómo te sentís hoy?"}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {currentMood
                      ? "Elegí otro estado para reemplazar el de hoy."
                      : "Elegí una y te dejo un mensaje para acompañarte."}
                  </p>
                </header>

                <div className="mt-5 grid grid-cols-4 gap-x-2 gap-y-4 sm:grid-cols-5">
                  {MOODS.map((m) => {
                    const isPicking = selected?.key === m.key && mutation.isPending;
                    const isCurrent = currentMood === m.key;
                    return (
                      <button
                        key={m.key}
                        onClick={() => handlePick(m)}
                        disabled={mutation.isPending}
                        className={`group flex flex-col items-center gap-1.5 rounded-2xl p-1.5 transition active:scale-95 disabled:opacity-50 ${isCurrent ? "ring-2 ring-[var(--ink)]/40 bg-muted/40" : "hover:bg-muted/40"}`}
                      >
                        <motion.div
                          animate={isPicking ? { scale: [1, 1.1, 1] } : {}}
                          transition={{ duration: 0.8, repeat: isPicking ? Infinity : 0 }}
                        >
                          <MoodBlob mood={m} size={60} animated={!mutation.isPending || isPicking} />
                        </motion.div>
                        <span className="text-[11px] leading-tight text-foreground text-center">{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                {mutation.isError && (
                  <p className="mt-4 rounded-2xl bg-destructive/10 p-3 text-center text-xs text-destructive">
                    {(mutation.error as Error)?.message ?? "Algo salió mal, probá de nuevo."}
                  </p>
                )}

                <button
                  onClick={handleClose}
                  className="mt-5 w-full rounded-full py-2 text-center text-xs text-muted-foreground"
                >
                  Más tarde
                </button>
              </>
            ) : (
              <MoodResult mood={selected!} entry={result} onClose={handleClose} />
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function MoodResult({ mood, entry, onClose }: { mood: MoodDef; entry: MoodEntry; onClose: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="text-center"
    >
      <div className="mx-auto flex flex-col items-center gap-3">
        <MoodBlob mood={mood} size={120} />
        <span className="rounded-full bg-muted px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Hoy te sentís {mood.label.toLowerCase()}
        </span>
      </div>

      <h2 className="mt-5 font-display text-2xl leading-tight text-balance">
        {entry.ai_title}
      </h2>
      <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
        {entry.ai_message}
      </p>

      {entry.ai_suggestion && (
        <div className="mt-5 rounded-3xl bg-[var(--blob-lavender)] p-4 text-left text-[var(--ink)]">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--ink)]/70">
            <Sparkles className="h-3 w-3" /> Probá esto
          </p>
          <p className="mt-1.5 text-sm leading-snug">{entry.ai_suggestion}</p>
        </div>
      )}

      {entry.ai_verse && (
        <div className="mt-3 rounded-3xl bg-muted p-4 text-left">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            <BookOpen className="h-3 w-3" /> Palabra para hoy
          </p>
          <p className="mt-1.5 font-display text-sm leading-snug italic text-foreground">
            "{entry.ai_verse}"
          </p>
        </div>
      )}

      <button
        onClick={onClose}
        className="mt-6 w-full rounded-full bg-[var(--ink)] py-3 text-sm font-semibold text-background"
      >
        Gracias
      </button>
    </motion.div>
  );
}