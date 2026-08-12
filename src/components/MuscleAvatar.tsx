import { cn } from "@/lib/utils";

export type MuscleGroup =
  | "pecho" | "espalda" | "hombros" | "biceps" | "triceps"
  | "abs" | "cuadriceps" | "isquios" | "gluteos" | "pantorrillas" | "antebrazos";

export const MUSCLE_OPTIONS: { value: MuscleGroup; label: string }[] = [
  { value: "pecho", label: "Pecho" },
  { value: "espalda", label: "Espalda" },
  { value: "hombros", label: "Hombros" },
  { value: "biceps", label: "Bíceps" },
  { value: "triceps", label: "Tríceps" },
  { value: "abs", label: "Abdomen" },
  { value: "cuadriceps", label: "Cuádriceps" },
  { value: "isquios", label: "Isquios" },
  { value: "gluteos", label: "Glúteos" },
  { value: "pantorrillas", label: "Pantorrillas" },
  { value: "antebrazos", label: "Antebrazos" },
];

export function MuscleAvatar({ highlighted = [], className }: { highlighted?: MuscleGroup[]; className?: string }) {
  const is = (g: MuscleGroup) => highlighted.includes(g);
  const hot = "fill-[hsl(var(--accent))] opacity-90";
  const cold = "fill-muted-foreground/25";
  const stroke = "stroke-foreground/30";

  return (
    <svg viewBox="0 0 240 420" className={cn("w-full max-w-[260px]", className)} aria-label="Avatar muscular">
      {/* Head */}
      <circle cx="120" cy="38" r="26" className={cn(cold, stroke)} strokeWidth="1.5" />
      {/* Neck */}
      <rect x="110" y="62" width="20" height="14" rx="4" className={cn(cold, stroke)} />
      {/* Shoulders */}
      <ellipse cx="78" cy="92" rx="26" ry="18" className={cn(stroke, is("hombros") ? hot : cold)} strokeWidth="1.5" />
      <ellipse cx="162" cy="92" rx="26" ry="18" className={cn(stroke, is("hombros") ? hot : cold)} strokeWidth="1.5" />
      {/* Chest */}
      <path d="M80 100 Q120 92 160 100 L 160 150 Q120 162 80 150 Z" className={cn(stroke, is("pecho") ? hot : cold)} strokeWidth="1.5" />
      {/* Abs */}
      <rect x="100" y="150" width="40" height="60" rx="8" className={cn(stroke, is("abs") ? hot : cold)} strokeWidth="1.5" />
      <line x1="120" y1="155" x2="120" y2="205" className="stroke-foreground/20" />
      <line x1="100" y1="170" x2="140" y2="170" className="stroke-foreground/20" />
      <line x1="100" y1="185" x2="140" y2="185" className="stroke-foreground/20" />
      {/* Biceps */}
      <ellipse cx="58" cy="138" rx="14" ry="28" className={cn(stroke, is("biceps") ? hot : cold)} strokeWidth="1.5" />
      <ellipse cx="182" cy="138" rx="14" ry="28" className={cn(stroke, is("biceps") ? hot : cold)} strokeWidth="1.5" />
      {/* Triceps (slight offset) */}
      <ellipse cx="50" cy="148" rx="8" ry="22" className={cn(stroke, is("triceps") ? hot : cold)} strokeWidth="1.5" opacity="0.85" />
      <ellipse cx="190" cy="148" rx="8" ry="22" className={cn(stroke, is("triceps") ? hot : cold)} strokeWidth="1.5" opacity="0.85" />
      {/* Forearms */}
      <ellipse cx="48" cy="190" rx="10" ry="24" className={cn(stroke, is("antebrazos") ? hot : cold)} strokeWidth="1.5" />
      <ellipse cx="192" cy="190" rx="10" ry="24" className={cn(stroke, is("antebrazos") ? hot : cold)} strokeWidth="1.5" />
      {/* Quads */}
      <ellipse cx="100" cy="260" rx="18" ry="42" className={cn(stroke, is("cuadriceps") ? hot : cold)} strokeWidth="1.5" />
      <ellipse cx="140" cy="260" rx="18" ry="42" className={cn(stroke, is("cuadriceps") ? hot : cold)} strokeWidth="1.5" />
      {/* Calves */}
      <ellipse cx="100" cy="350" rx="14" ry="32" className={cn(stroke, is("pantorrillas") ? hot : cold)} strokeWidth="1.5" />
      <ellipse cx="140" cy="350" rx="14" ry="32" className={cn(stroke, is("pantorrillas") ? hot : cold)} strokeWidth="1.5" />
      {/* Glutes (visible) */}
      <ellipse cx="120" cy="215" rx="32" ry="14" className={cn(stroke, is("gluteos") || is("isquios") || is("espalda") ? hot : cold)} strokeWidth="1.5" />
    </svg>
  );
}