import { cn } from "@/lib/utils";

export function BlobSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[var(--radius-blob)] bg-muted/60",
        className,
      )}
    >
      <div
        className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent dark:via-white/10"
        style={{ animation: "shimmer 1.6s infinite" }}
      />
    </div>
  );
}