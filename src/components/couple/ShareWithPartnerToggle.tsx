import { Heart } from "lucide-react";
import { useCouple, type CoupleSection } from "@/hooks/useCouple";
import { cn } from "@/lib/utils";

/**
 * Casilla "Compartir con mi pareja". Sólo aparece si hay pareja vinculada.
 * Si no se pasa `value` explícito, usa el default del usuario para esa sección.
 */
export function ShareWithPartnerToggle({
  section,
  value,
  onChange,
  className,
}: {
  section: CoupleSection;
  value: boolean;
  onChange: (v: boolean) => void;
  className?: string;
}) {
  const { hasPartner, partner } = useCouple();
  if (!hasPartner) return null;
  const name = partner?.display_name ?? "tu pareja";
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[var(--ink)]/10 bg-[var(--blob-pink)]/20 px-3 py-2.5 text-sm transition hover:bg-[var(--blob-pink)]/30",
        className,
      )}
    >
      <span className="flex items-center gap-2">
        <Heart className="h-4 w-4 text-[var(--blob-pink)] fill-[var(--blob-pink)]" />
        <span>
          Compartir con <span className="font-medium">{name}</span>
        </span>
      </span>
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-[var(--ink)]"
      />
    </label>
  );
}