import { useMemo, useState } from "react";
import { Plus, Search, X } from "lucide-react";
import { z } from "zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  EXERCISE_LIBRARY,
  EQUIPMENT_LABEL,
  EQUIPMENT_VALUES,
  MUSCLE_LABEL,
  MUSCLE_VALUES,
  searchExercises,
  type LibraryEquipment,
  type LibraryExercise,
  type LibraryMuscle,
} from "@/lib/exercise-library";
import { cn } from "@/lib/utils";

export type PickedExercise = {
  exercise_id: string | null;
  name: string;
  muscle_group: string | null;
  equipment: string | null;
};

const customSchema = z.object({
  name: z.string().trim().min(1, "Escribí un nombre").max(80, "Máximo 80 caracteres"),
});

export function ExerciseLibraryPicker({
  open,
  onOpenChange,
  onPick,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onPick: (ex: PickedExercise) => void;
}) {
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState<LibraryMuscle | "all">("all");
  const [equipment, setEquipment] = useState<LibraryEquipment | "all">("all");
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customMuscle, setCustomMuscle] = useState<LibraryMuscle | "none">("none");
  const [customEquipment, setCustomEquipment] = useState<LibraryEquipment | "none">("none");
  const [customError, setCustomError] = useState<string | null>(null);

  const results = useMemo(
    () => searchExercises(q, muscle === "all" ? null : muscle, equipment === "all" ? null : equipment),
    [q, muscle, equipment],
  );

  function reset() {
    setQ("");
    setMuscle("all");
    setEquipment("all");
    setCustomOpen(false);
    setCustomName("");
    setCustomMuscle("none");
    setCustomEquipment("none");
    setCustomError(null);
  }

  function pick(ex: LibraryExercise) {
    onPick({
      exercise_id: ex.id,
      name: ex.name,
      muscle_group: ex.muscle,
      equipment: ex.equipment,
    });
    reset();
    onOpenChange(false);
  }

  function openCustom() {
    setCustomName(q.trim());
    setCustomOpen(true);
    setCustomError(null);
  }

  function submitCustom(e: React.FormEvent) {
    e.preventDefault();
    const parsed = customSchema.safeParse({ name: customName });
    if (!parsed.success) {
      setCustomError(parsed.error.issues[0]?.message ?? "Nombre inválido");
      return;
    }
    onPick({
      exercise_id: null,
      name: parsed.data.name,
      muscle_group: customMuscle === "none" ? null : customMuscle,
      equipment: customEquipment === "none" ? null : customEquipment,
    });
    reset();
    onOpenChange(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) reset();
        onOpenChange(v);
      }}
    >
      <DialogContent
        className="flex max-w-lg flex-col gap-3 overflow-hidden p-0"
        style={{
          maxHeight: "calc(100dvh - max(2rem, env(safe-area-inset-top)) - max(2rem, env(safe-area-inset-bottom)))",
          marginTop: "max(0px, env(safe-area-inset-top))",
          marginBottom: "max(0px, env(safe-area-inset-bottom))",
        }}
      >
        <DialogHeader className="px-4 pt-4">
          <DialogTitle>{customOpen ? "Nuevo ejercicio personalizado" : "Biblioteca de ejercicios"}</DialogTitle>
        </DialogHeader>

        {!customOpen ? (
          <>
            <div className="space-y-2 px-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  autoFocus
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Buscar por nombre, músculo o equipo"
                  className="pl-9"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Select value={muscle} onValueChange={(v) => setMuscle(v as any)}>
                  <SelectTrigger><SelectValue placeholder="Grupo muscular" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los músculos</SelectItem>
                    {MUSCLE_VALUES.map((m) => (
                      <SelectItem key={m} value={m}>{MUSCLE_LABEL[m]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={equipment} onValueChange={(v) => setEquipment(v as any)}>
                  <SelectTrigger><SelectValue placeholder="Equipo" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todo el equipo</SelectItem>
                    {EQUIPMENT_VALUES.map((eq) => (
                      <SelectItem key={eq} value={eq}>{EQUIPMENT_LABEL[eq]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{results.length} de {EXERCISE_LIBRARY.length} ejercicios</span>
                {(muscle !== "all" || equipment !== "all" || q) && (
                  <button
                    type="button"
                    onClick={() => { setQ(""); setMuscle("all"); setEquipment("all"); }}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    <X className="h-3 w-3" /> Limpiar
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto border-y border-border">
              {results.length === 0 ? (
                <div className="space-y-3 px-4 py-8 text-center">
                  <p className="text-sm text-muted-foreground">Ningún ejercicio coincide con la búsqueda.</p>
                  <Button type="button" size="sm" onClick={openCustom}>
                    <Plus className="h-4 w-4" /> Crear "{q.trim() || "personalizado"}"
                  </Button>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {results.map((ex) => (
                    <li key={ex.id}>
                      <button
                        type="button"
                        onClick={() => pick(ex)}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-muted/60",
                        )}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{ex.name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {MUSCLE_LABEL[ex.muscle]} · {EQUIPMENT_LABEL[ex.equipment]}
                          </p>
                        </div>
                        <Plus className="h-4 w-4 shrink-0 text-muted-foreground" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="px-4 pb-4">
              <Button type="button" variant="outline" size="sm" className="w-full" onClick={openCustom}>
                <Plus className="h-4 w-4" /> Crear ejercicio personalizado
              </Button>
            </div>
          </>
        ) : (
          <form onSubmit={submitCustom} className="space-y-4 px-4 pb-4">
            <div>
              <Label>Nombre</Label>
              <Input
                autoFocus
                value={customName}
                onChange={(e) => { setCustomName(e.target.value); setCustomError(null); }}
                placeholder="Ej. Sentadilla con kettlebell"
                maxLength={80}
              />
              {customError && <p className="mt-1 text-xs text-destructive">{customError}</p>}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Grupo muscular</Label>
                <Select value={customMuscle} onValueChange={(v) => setCustomMuscle(v as any)}>
                  <SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">—</SelectItem>
                    {MUSCLE_VALUES.map((m) => (
                      <SelectItem key={m} value={m}>{MUSCLE_LABEL[m]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Equipo</Label>
                <Select value={customEquipment} onValueChange={(v) => setCustomEquipment(v as any)}>
                  <SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">—</SelectItem>
                    {EQUIPMENT_VALUES.map((eq) => (
                      <SelectItem key={eq} value={eq}>{EQUIPMENT_LABEL[eq]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setCustomOpen(false)}>Cancelar</Button>
              <Button type="submit">Agregar a la rutina</Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}