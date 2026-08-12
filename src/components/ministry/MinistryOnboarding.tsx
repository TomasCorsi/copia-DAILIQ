import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { saveMinistryProfile } from "@/lib/data.functions";
import { MINISTRIES, recommendMinistries, type MinistryId, type OnboardingAnswers } from "@/lib/ministry";
import { toast } from "sonner";

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial?: string[];
  initialRole?: "principal" | "lider" | "colaborador" | null;
};

export function MinistryOnboarding({ open, onOpenChange, initial = [], initialRole = null }: Props) {
  const qc = useQueryClient();
  const save = useServerFn(saveMinistryProfile);
  const [step, setStep] = useState(0);
  const [ages, setAges] = useState<OnboardingAnswers["ages"]>([]);
  const [role, setRole] = useState<OnboardingAnswers["role"]>(initialRole);
  const [teaches, setTeaches] = useState<OnboardingAnswers["teaches"]>(null);
  const [pastorales, setPastorales] = useState<OnboardingAnswers["pastorales"]>(null);
  const [mixedMinistry, setMixedMinistry] = useState<OnboardingAnswers["mixedMinistry"]>(null);
  const [selected, setSelected] = useState<MinistryId[]>(initial as MinistryId[]);

  const mut = useMutation({
    mutationFn: (payload: { ministries: string[]; role: OnboardingAnswers["role"] }) =>
      save({ data: { ministries: payload.ministries, role: payload.role ?? null } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ministry_profile"] });
      toast.success("Ministerios guardados");
      onOpenChange(false);
      setStep(0);
    },
    onError: () => toast.error("No se pudo guardar"),
  });

  function toggle<T>(arr: T[], v: T, set: (x: T[]) => void) {
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  }

  const isMixed = ages.includes("no_aplica" as any);
  // Branch A (ages): 0 ages, 1 role, 2 teaches, 3 pastorales, 4 final
  // Branch B (no_aplica): 0 ages, 1 mixedMinistry, 2 role, 3 final
  const lastQuestionStep = isMixed ? 2 : 3;
  const finalStep = lastQuestionStep + 1;

  const canAdvance = useMemo(() => {
    if (step === 0) return ages.length > 0;
    if (isMixed) {
      if (step === 1) return !!mixedMinistry;
      if (step === 2) return role === "principal" || role === "colaborador";
    } else {
      if (step === 1) return !!role;
      if (step === 2) return !!teaches;
      if (step === 3) return !!pastorales;
    }
    return true;
  }, [step, ages, isMixed, mixedMinistry, role, teaches, pastorales]);

  function next() {
    if (step === lastQuestionStep) {
      const rec = recommendMinistries({ ages, role, teaches, pastorales, mixedMinistry });
      setSelected(rec);
    }
    setStep((s) => s + 1);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Configurá tu ministerio</DialogTitle>
          <DialogDescription>Respondé 4 preguntas y adaptamos la sección a vos.</DialogDescription>
        </DialogHeader>

        {step === 0 && (
          <div className="space-y-3">
            <p className="text-sm font-medium">¿Con qué edades trabajás más?</p>
            {[
              { v: "preadolescentes", l: "Pre-adolescentes" },
              { v: "adolescentes", l: "Adolescentes" },
              { v: "jovenes", l: "Jóvenes" },
              { v: "matrimonios_jovenes", l: "Matrimonios jóvenes" },
              { v: "matrimonios", l: "Matrimonios grandes" },
              { v: "hombres", l: "Hombres" },
              { v: "mujeres", l: "Mujeres" },
              { v: "no_aplica", l: "No aplica" },
            ].map((o) => (
              <label key={o.v} className="flex items-center gap-3 rounded-xl border border-border p-3 cursor-pointer">
                <Checkbox
                  checked={ages.includes(o.v as any)}
                  onCheckedChange={() => {
                    if (o.v === "no_aplica") {
                      setAges(ages.includes("no_aplica" as any) ? [] : (["no_aplica"] as any));
                    } else {
                      const filtered = ages.filter((a) => a !== ("no_aplica" as any));
                      toggle(filtered, o.v as any, setAges);
                    }
                  }}
                />
                <span>{o.l}</span>
              </label>
            ))}
          </div>
        )}

        {/* Branch A: ages selected */}
        {!isMixed && step === 1 && (
          <div className="space-y-3">
            <p className="text-sm font-medium">¿Sos líder principal, líder o colaborador?</p>
            {[
              { v: "principal", l: "Líder principal" },
              { v: "lider", l: "Líder" },
              { v: "colaborador", l: "Colaborador" },
            ].map((o) => (
              <label key={o.v} className="flex items-center gap-3 rounded-xl border border-border p-3 cursor-pointer">
                <input type="radio" name="role" checked={role === o.v} onChange={() => setRole(o.v as any)} />
                <span>{o.l}</span>
              </label>
            ))}
          </div>
        )}

        {!isMixed && step === 2 && (
          <div className="space-y-3">
            <p className="text-sm font-medium">¿Predicás o enseñás?</p>
            {[
              { v: "si", l: "Sí" },
              { v: "no", l: "No" },
            ].map((o) => (
              <label key={o.v} className="flex items-center gap-3 rounded-xl border border-border p-3 cursor-pointer">
                <input type="radio" name="t" checked={teaches === o.v} onChange={() => setTeaches(o.v as any)} />
                <span>{o.l}</span>
              </label>
            ))}
          </div>
        )}

        {!isMixed && step === 3 && (
          <div className="space-y-3">
            <p className="text-sm font-medium">¿Tenés pastorales o discípulos?</p>
            {[
              { v: "si", l: "Sí" },
              { v: "no", l: "No" },
            ].map((o) => (
              <label key={o.v} className="flex items-center gap-3 rounded-xl border border-border p-3 cursor-pointer">
                <input type="radio" name="p" checked={pastorales === o.v} onChange={() => setPastorales(o.v as any)} />
                <span>{o.l}</span>
              </label>
            ))}
          </div>
        )}

        {/* Branch B: no aplica */}
        {isMixed && step === 1 && (
          <div className="space-y-3">
            <p className="text-sm font-medium">¿Cuál es tu ministerio?</p>
            {[
              { v: "audiovisuales", l: "Medios audiovisuales" },
              { v: "evangelismo", l: "Evangelismo" },
              { v: "limpieza", l: "Limpieza" },
              { v: "incorporacion", l: "Incorporación" },
            ].map((o) => (
              <label key={o.v} className="flex items-center gap-3 rounded-xl border border-border p-3 cursor-pointer">
                <input type="radio" name="m" checked={mixedMinistry === o.v} onChange={() => setMixedMinistry(o.v as any)} />
                <span>{o.l}</span>
              </label>
            ))}
          </div>
        )}

        {isMixed && step === 2 && (
          <div className="space-y-3">
            <p className="text-sm font-medium">¿Sos líder principal o colaborador?</p>
            {[
              { v: "principal", l: "Líder principal" },
              { v: "colaborador", l: "Colaborador" },
            ].map((o) => (
              <label key={o.v} className="flex items-center gap-3 rounded-xl border border-border p-3 cursor-pointer">
                <input type="radio" name="role" checked={role === o.v} onChange={() => setRole(o.v as any)} />
                <span>{o.l}</span>
              </label>
            ))}
          </div>
        )}

        {step === finalStep && (
          <div className="space-y-3">
            <p className="text-sm font-medium">Te sugerimos estos ministerios. Ajustá si querés.</p>
            {MINISTRIES.map(({ id, label, icon: Icon }) => (
              <label key={id} className="flex items-center gap-3 rounded-xl border border-border p-3 cursor-pointer">
                <Checkbox
                  checked={selected.includes(id)}
                  onCheckedChange={() => toggle(selected, id, setSelected)}
                />
                <Icon className="h-4 w-4 text-muted-foreground" />
                <span>{label}</span>
              </label>
            ))}
            {selected.length === 0 && (
              <p className="text-xs text-destructive">Elegí al menos uno.</p>
            )}
          </div>
        )}

        <DialogFooter className="flex-row justify-between">
          {step > 0 ? (
            <Button variant="ghost" onClick={() => setStep((s) => s - 1)}>Atrás</Button>
          ) : <span />}
          {step < finalStep ? (
            <Button onClick={next} disabled={!canAdvance}>Siguiente</Button>
          ) : (
            <Button
              disabled={selected.length === 0 || mut.isPending}
              onClick={() => mut.mutate({ ministries: selected, role })}
            >
              Guardar
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}