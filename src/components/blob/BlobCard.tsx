import { motion, type HTMLMotionProps } from "framer-motion";
import { cn } from "@/lib/utils";
import { forwardRef } from "react";

type Props = HTMLMotionProps<"div"> & {
  tilt?: number;
  interactive?: boolean;
};

/**
 * Pastel rounded "blob" card. Slight rotation, soft shadow, press feedback.
 */
export const BlobCard = forwardRef<HTMLDivElement, Props>(function BlobCard(
  { className, tilt = 0, interactive = false, style, children, ...rest },
  ref,
) {
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 14, rotate: tilt }}
      animate={{ opacity: 1, y: 0, rotate: tilt }}
      transition={{ type: "spring", stiffness: 220, damping: 22 }}
      whileHover={interactive ? { y: -3, rotate: tilt * 0.6 } : undefined}
      whileTap={interactive ? { scale: 0.97 } : undefined}
      style={style}
      className={cn(
        "relative rounded-[var(--radius-blob)] blob-shadow",
        "border border-black/5 dark:border-white/5",
        className,
      )}
      {...rest}
    >
      {children}
    </motion.div>
  );
});