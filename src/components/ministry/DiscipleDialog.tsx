import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { upsertDisciple, deleteDisciple } from "@/lib/disciples.functions";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { useConfirm } from "@/components/ConfirmDialog";

export const AGE_GROUPS = [
  { v: "preadolescente", l: "Pre-adolescente" },
  { v: "adolescente", l: "Adolescente" },
  { v: "joven", l: "Joven" },
  { v: "matrimonio", l: "Matrimonio" },
  { v: "otro", l: "Otro" },
];

export function DiscipleDialog({
  open, onOpenChange, disciple,
}: { open: boolean; onOpenChange: (v: boolean) => void; disciple: any | null }) {
  const qc = useQueryClient();
  const save = useServerFn(upsertDisciple);
  const del = useServerFn(deleteDisciple);
  const [name, setName] = useState(disciple?.name ?? "");
  const [ageGroup, setAgeGroup] = useState(disciple?.age_group ?? "joven");
  const [phone, setPhone] = useState(disciple?.phone ?? "");
  const [notes, setNotes] = useState(disciple?.notes ?? "");
  const [startedAt, setStartedAt] = useState(disciple?.started_at ?? "");
  const [birthday, setBirthday] = useState(disciple?.birthday ?? "");

  const mut = useMutation({
    mutationFn: save,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["disciples"] });
      toast.success("Guardado");
      onOpenChange(false);
    },
    onError: () => toast.error("No se pudo guardar"),
  });

  const delMut = useMutation({
    mutationFn: del,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["disciples"] });
      toast.success("Eliminado");
      onOpenChange(false);
    },
  });
  const { confirm, dialog } = useConfirm();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (mut.isPending) return;
    mut.mutate({ data: {
      id: disciple?.id,
      name,
      age_group: ageGroup || null,
      phone: phone || null,
      notes: notes || null,
      started_at: startedAt || null,
      birthday: birthday || null,
    }});
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{disciple ? "Editar discípulo" : "Nuevo discípulo"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div><Label>Nombre</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div>
            <Label>Grupo de edad</Label>
            <Select value={ageGroup} onValueChange={setAgeGroup}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {AGE_GROUPS.map((g) => <SelectItem key={g.v} value={g.v}>{g.l}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div><Label>Teléfono</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+54 9 ..." /></div>
          <div><Label>Cumpleaños</Label><Input type="date" value={birthday} onChange={(e) => setBirthday(e.target.value)} /></div>
          <div><Label>Fecha de inicio</Label><Input type="date" value={startedAt} onChange={(e) => setStartedAt(e.target.value)} /></div>
          <div><Label>Notas</Label><Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Contexto, historia, áreas a trabajar…" /></div>
          <DialogFooter className="gap-2">
            {disciple && (
              <Button type="button" variant="ghost" size="icon" disabled={delMut.isPending}
                onClick={() => confirm({
                  description: `¿Eliminar a "${disciple.name}"? Se perderá su historial de pastorales.`,
                  onConfirm: () => delMut.mutate({ data: { id: disciple.id } }),
                })}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            )}
            <Button type="submit" disabled={mut.isPending}>Guardar</Button>
          </DialogFooter>
        </form>
        {dialog}
      </DialogContent>
    </Dialog>
  );
}