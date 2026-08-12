import { Venus, Mars } from "lucide-react";
import { useStyleToggle } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

export function StyleToggleButton({ className }: { className?: string }) {
  const { style, toggle } = useStyleToggle();
  const isM = style === "m";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isM ? "Cambiar a estilo femenino" : "Cambiar a estilo masculino"}
      title={isM ? "Estilo femenino" : "Estilo masculino"}
      className={cn(
        "grid h-9 w-9 shrink-0 place-items-center rounded-full bg-card text-foreground blob-shadow transition-transform active:scale-95",
        className,
      )}
    >
      {isM ? <Venus className="h-4 w-4" strokeWidth={1.8} /> : <Mars className="h-4 w-4" strokeWidth={1.8} />}
    </button>
  );
}