import { motion } from "framer-motion";
import { useId, useMemo } from "react";

/**
 * Organic SVG blob shape. Subtle continuous morph + float.
 * `seed` produces deterministic variations so each blob looks unique.
 */
export function Blob({
  color = "var(--blob-pink)",
  className,
  seed = 0,
  durationMs = 8000,
  float = true,
}: {
  color?: string;
  className?: string;
  seed?: number;
  durationMs?: number;
  float?: boolean;
}) {
  const id = useId();
  const paths = useMemo(() => makePaths(seed), [seed]);
  return (
    <motion.svg
      viewBox="-100 -100 200 200"
      className={className}
      aria-hidden
      animate={float ? { y: [0, -6, 0] } : undefined}
      transition={{ duration: durationMs / 1000 + 2, repeat: Infinity, ease: "easeInOut" }}
    >
      <motion.path
        key={id}
        fill={color}
        initial={{ d: paths[0] }}
        animate={{ d: paths }}
        transition={{ duration: durationMs / 1000, repeat: Infinity, ease: "easeInOut", repeatType: "mirror" }}
      />
    </motion.svg>
  );
}

function makePaths(seed: number): string[] {
  // 3 hand-crafted organic shapes, rotated by seed for variety
  const base = [
    "M44.8,-58.6C57.4,-49.8,66.1,-34.4,68.5,-18.6C70.9,-2.8,67,13.4,58.5,26.2C50,39,36.9,48.4,22.4,55.3C7.9,62.3,-8.1,66.8,-23.8,63.6C-39.5,60.4,-55,49.5,-62.4,34.7C-69.8,19.9,-69.1,1.2,-63.6,-14.4C-58.1,-30,-47.8,-42.6,-35.3,-51.6C-22.8,-60.6,-8.1,-66.1,7.7,-65.7C23.5,-65.3,32.2,-67.4,44.8,-58.6Z",
    "M52,-62.4C64,-50.7,67.3,-29.5,68.8,-10.1C70.3,9.3,70,26.9,60.6,38.7C51.2,50.5,32.8,56.6,14.6,61.6C-3.6,66.6,-21.6,70.6,-36.4,64.1C-51.2,57.6,-62.8,40.6,-67,22.6C-71.3,4.5,-68.1,-14.6,-58.4,-28.4C-48.7,-42.2,-32.4,-50.6,-16,-58.4C0.5,-66.2,17,-73.4,32.4,-71.9C47.7,-70.4,40,-74,52,-62.4Z",
    "M38.6,-52.8C49.4,-43.5,56.6,-29.6,61.1,-13.9C65.6,1.7,67.4,19,60.5,32.1C53.6,45.2,38,54.1,21.8,59.7C5.7,65.2,-11.1,67.5,-26.1,62.3C-41.1,57,-54.4,44.2,-60.1,28.9C-65.8,13.7,-64,-4,-58.4,-19.7C-52.7,-35.5,-43.3,-49.3,-30.5,-58.6C-17.8,-67.9,-1.7,-72.6,12.2,-69.2C26.2,-65.7,27.8,-62.1,38.6,-52.8Z",
  ];
  const offset = seed % base.length;
  return [...base.slice(offset), ...base.slice(0, offset)];
}