import { Moon, Sun } from "lucide-react";
import { useThemeToggle } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

export function ThemeToggleButton({ className }: { className?: string }) {
  const { theme, toggle } = useThemeToggle();
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? "Activar modo claro" : "Activar modo oscuro"}
      title={isDark ? "Modo claro" : "Modo oscuro"}
      className={cn(
        "grid h-9 w-9 shrink-0 place-items-center rounded-full bg-card text-foreground blob-shadow transition-transform active:scale-95",
        className,
      )}
    >
      {isDark ? <Sun className="h-4 w-4" strokeWidth={1.8} /> : <Moon className="h-4 w-4" strokeWidth={1.8} />}
    </button>
  );
}