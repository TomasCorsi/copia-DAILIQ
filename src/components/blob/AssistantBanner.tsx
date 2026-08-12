import { motion } from "framer-motion";
import { Heart } from "lucide-react";
import { type ReactNode } from "react";

export function AssistantBanner({
  eyebrow = "Insight",
  children,
  action,
}: {
  eyebrow?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
      className="relative overflow-hidden rounded-[var(--radius-blob)] bg-[var(--blob-pink)] p-5 text-[var(--ink)] blob-shadow"
    >
      <Heart
        className="absolute -right-4 -bottom-4 h-32 w-32 text-[var(--ink)]/10"
        fill="currentColor"
        strokeWidth={0}
      />
      <p className="relative text-[10px] font-semibold uppercase tracking-[0.18em] opacity-70">
        {eyebrow}
      </p>
      <div className="relative mt-1.5 text-sm leading-relaxed">{children}</div>
      {action && <div className="relative mt-3">{action}</div>}
    </motion.div>
  );
}