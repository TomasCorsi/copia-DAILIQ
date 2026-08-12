import { motion } from "framer-motion";
import { type ReactNode } from "react";

export type RingSegment = {
  key: string;
  color: string;
  value: number; // 0..1 portion of the arc this segment fills
  icon?: ReactNode;
  label?: string;
};

/**
 * Multicolor segmented ring inspired by the "health score" UI.
 * Segments are drawn around the circle with a small gap between them,
 * each fills proportionally to `value`. Icons float at segment midpoints.
 */
export function ScoreRing({
  segments,
  size = 280,
  stroke = 26,
  children,
}: {
  segments: RingSegment[];
  size?: number;
  stroke?: number;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * r;
  const gap = 10; // px gap between segments
  const slot = (circumference - gap * segments.length) / segments.length;

  return (
    <div className="relative mx-auto" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        {segments.map((s, i) => {
          const offset = i * (slot + gap);
          const filled = Math.max(0, Math.min(1, s.value)) * slot;
          return (
            <g key={s.key}>
              {/* track */}
              <circle
                cx={cx} cy={cy} r={r}
                fill="none"
                stroke={s.color}
                strokeOpacity={0.25}
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={`${slot} ${circumference - slot}`}
                strokeDashoffset={-offset}
              />
              {/* fill */}
              <motion.circle
                cx={cx} cy={cy} r={r}
                fill="none"
                stroke={s.color}
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={`0 ${circumference}`}
                strokeDashoffset={-offset}
                initial={{ strokeDasharray: `0 ${circumference}` }}
                animate={{ strokeDasharray: `${filled} ${circumference - filled}` }}
                transition={{ duration: 1.1, delay: 0.1 + i * 0.08, ease: "easeOut" }}
              />
            </g>
          );
        })}
      </svg>

      {/* Floating icon chips at each segment midpoint */}
      {segments.map((s, i) => {
        const mid = i * (slot + gap) + slot / 2;
        // angle in radians; we drew rotated -90 so 0 is at top
        const theta = (mid / circumference) * 2 * Math.PI - Math.PI / 2;
        const x = cx + r * Math.cos(theta);
        const y = cy + r * Math.sin(theta);
        return (
          <motion.div
            key={s.key}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.5 + i * 0.08, type: "spring", stiffness: 280, damping: 18 }}
            className="absolute grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-black/10 bg-card text-[var(--ink)] shadow-sm"
            style={{ left: x, top: y }}
            aria-label={s.label}
          >
            {s.icon}
          </motion.div>
        );
      })}

      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}