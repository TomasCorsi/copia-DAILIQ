import { cn } from "@/lib/utils";
import { type ReactNode } from "react";

export function StickerLabel({
  children,
  color = "var(--blob-pink)",
  className,
  rotate = -6,
}: {
  children: ReactNode;
  color?: string;
  className?: string;
  rotate?: number;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold text-[var(--ink)]",
        "shadow-sm",
        className,
      )}
      style={{ background: color, transform: `rotate(${rotate}deg)` }}
    >
      {children}
    </span>
  );
}