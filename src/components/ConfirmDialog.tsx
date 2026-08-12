import * as React from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button, buttonVariants } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

export type ConfirmOptions = {
  title?: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "destructive" | "default";
  onConfirm: () => void | Promise<void>;
};

type Props = ConfirmOptions & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const DEFAULTS = {
  title: "Eliminar elemento",
  description:
    "¿Estás seguro de que querés eliminar este elemento? Esta acción no se puede deshacer.",
  confirmLabel: "Eliminar",
  cancelLabel: "Cancelar",
  variant: "destructive" as const,
};

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  variant,
  onConfirm,
}: Props) {
  const isMobile = useIsMobile();
  const t = title ?? DEFAULTS.title;
  const d = description ?? DEFAULTS.description;
  const c = confirmLabel ?? DEFAULTS.confirmLabel;
  const x = cancelLabel ?? DEFAULTS.cancelLabel;
  const v = variant ?? DEFAULTS.variant;

  const handleConfirm = async () => {
    try {
      await onConfirm();
    } finally {
      onOpenChange(false);
    }
  };

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{t}</DrawerTitle>
            <DrawerDescription>{d}</DrawerDescription>
          </DrawerHeader>
          <DrawerFooter>
            <Button variant={v} onClick={handleConfirm}>
              {c}
            </Button>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {x}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t}</AlertDialogTitle>
          <AlertDialogDescription>{d}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{x}</AlertDialogCancel>
          <AlertDialogAction
            className={cn(buttonVariants({ variant: v }))}
            onClick={handleConfirm}
          >
            {c}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function useConfirm() {
  const [state, setState] = React.useState<(ConfirmOptions & { open: boolean }) | null>(null);

  const confirm = React.useCallback((opts: ConfirmOptions) => {
    setState({ ...opts, open: true });
  }, []);

  const onOpenChange = React.useCallback((open: boolean) => {
    setState((prev) => (prev ? { ...prev, open } : prev));
  }, []);

  const dialog = state ? (
    <ConfirmDialog
      open={state.open}
      onOpenChange={onOpenChange}
      title={state.title}
      description={state.description}
      confirmLabel={state.confirmLabel}
      cancelLabel={state.cancelLabel}
      variant={state.variant}
      onConfirm={state.onConfirm}
    />
  ) : null;

  return { confirm, dialog };
}