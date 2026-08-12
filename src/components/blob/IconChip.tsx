import { motion } from "framer-motion";
import { Link } from "@tanstack/react-router";
import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = {
  icon: ReactNode;
  label?: string;
  to?: string;
  onClick?: () => void;
  variant?: "default" | "dark" | "pink";
  className?: string;
};

export function IconChip({ icon, label, to, onClick, variant = "default", className }: Props) {
  const styles = {
    default: "bg-card text-foreground border border-black/10",
    dark: "bg-[var(--ink)] text-background",
    pink: "bg-primary text-primary-foreground",
  }[variant];

  const inner = (
    <motion.span
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.92 }}
      className={cn(
        "inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium",
        "shadow-sm transition",
        styles,
        className,
      )}
    >
      <span className="grid h-5 w-5 place-items-center">{icon}</span>
      {label}
    </motion.span>
  );

  if (to) return <Link to={to}>{inner}</Link>;
  return <button type="button" onClick={onClick}>{inner}</button>;
}