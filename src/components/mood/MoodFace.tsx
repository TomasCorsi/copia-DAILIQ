import type { SVGProps } from "react";

export type MoodFaceVariant =
  | "smile"
  | "bigSmile"
  | "grateful"
  | "peace"
  | "love"
  | "strong"
  | "fire"
  | "think"
  | "sleepy"
  | "confused"
  | "worried"
  | "sad"
  | "cry"
  | "lonely"
  | "anxious"
  | "stressed"
  | "angry"
  | "fear"
  | "sick"
  | "hopeful";

type Props = {
  variant: MoodFaceVariant;
  size?: number;
  className?: string;
};

/**
 * Carita dibujada a mano sobre el blob. Todo el trazo usa `var(--ink)`
 * y los acentos usan tokens `--blob-*` de la paleta gráfica de la app,
 * de modo que se vea consistente con el resto de la UI y evite emojis
 * nativos del sistema.
 */
export function MoodFace({ variant, size = 48, className }: Props) {
  const common: SVGProps<SVGSVGElement> = {
    viewBox: "0 0 100 100",
    width: size,
    height: size,
    fill: "none",
    stroke: "var(--ink)",
    strokeWidth: 4,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };
  return (
    <svg {...common} className={className} aria-hidden>
      {renderFace(variant)}
    </svg>
  );
}

function renderFace(v: MoodFaceVariant) {
  switch (v) {
    case "smile":
      return (
        <>
          <Dot cx={36} cy={44} />
          <Dot cx={64} cy={44} />
          <path d="M36 62 Q50 74 64 62" />
          <Blush />
        </>
      );
    case "bigSmile":
      return (
        <>
          <path d="M30 42 Q36 34 42 42" />
          <path d="M58 42 Q64 34 70 42" />
          <path d="M30 58 Q50 82 70 58 Z" fill="var(--blob-coral)" />
          <Blush />
        </>
      );
    case "grateful":
      return (
        <>
          <path d="M30 46 Q36 40 42 46" />
          <path d="M58 46 Q64 40 70 46" />
          <path d="M38 62 Q50 70 62 62" />
          <Blush />
        </>
      );
    case "peace":
      return (
        <>
          <path d="M30 46 Q36 40 42 46" />
          <path d="M58 46 Q64 40 70 46" />
          <path d="M40 62 Q50 68 60 62" />
        </>
      );
    case "love":
      return (
        <>
          <Heart cx={36} cy={44} />
          <Heart cx={64} cy={44} />
          <path d="M36 62 Q50 74 64 62" />
          <Blush />
        </>
      );
    case "strong":
      return (
        <>
          <path d="M28 40 L40 46 M28 46 L40 40" />
          <path d="M60 40 L72 46 M60 46 L72 40" />
          <path d="M36 62 Q50 74 64 62" />
        </>
      );
    case "fire":
      return (
        <>
          <Dot cx={36} cy={46} />
          <Dot cx={64} cy={46} />
          <path d="M36 62 Q50 74 64 62" />
          <path
            d="M50 10 C 42 22 56 26 50 36 C 44 30 40 32 42 22 Z"
            fill="var(--blob-coral)"
            stroke="var(--ink)"
            strokeWidth={3}
          />
        </>
      );
    case "think":
      return (
        <>
          <Dot cx={36} cy={44} />
          <Dot cx={64} cy={44} />
          <path d="M38 66 L62 62" />
          <circle cx={78} cy={26} r={6} fill="var(--blob-sky)" stroke="var(--ink)" strokeWidth={2.5} />
        </>
      );
    case "sleepy":
      return (
        <>
          <path d="M30 46 Q36 52 42 46" />
          <path d="M58 46 Q64 52 70 46" />
          <path d="M40 66 Q50 62 60 66" />
          <text x={72} y={30} fontSize={14} fill="var(--ink)" stroke="none" fontFamily="system-ui" fontWeight={700}>z</text>
        </>
      );
    case "confused":
      return (
        <>
          <Dot cx={36} cy={44} />
          <Dot cx={64} cy={44} />
          <path d="M34 64 Q42 60 50 66 Q58 72 66 66" />
        </>
      );
    case "worried":
      return (
        <>
          <path d="M28 38 L44 44" />
          <path d="M56 44 L72 38" />
          <Dot cx={38} cy={48} />
          <Dot cx={62} cy={48} />
          <path d="M38 66 Q50 60 62 66" />
        </>
      );
    case "sad":
      return (
        <>
          <path d="M28 40 L44 46" />
          <path d="M56 46 L72 40" />
          <Dot cx={38} cy={50} />
          <Dot cx={62} cy={50} />
          <path d="M36 70 Q50 60 64 70" />
        </>
      );
    case "cry":
      return (
        <>
          <path d="M30 46 Q36 40 42 46" />
          <path d="M58 46 Q64 40 70 46" />
          <path d="M36 70 Q50 60 64 70" />
          <path d="M36 48 Q34 60 38 62 Q42 60 40 48 Z" fill="var(--blob-sky)" stroke="var(--ink)" strokeWidth={2.5} />
          <path d="M64 48 Q62 60 66 62 Q70 60 68 48 Z" fill="var(--blob-sky)" stroke="var(--ink)" strokeWidth={2.5} />
        </>
      );
    case "lonely":
      return (
        <>
          <Dot cx={36} cy={46} />
          <Dot cx={64} cy={46} />
          <path d="M38 66 L62 66" />
        </>
      );
    case "anxious":
      return (
        <>
          <Dot cx={36} cy={46} />
          <Dot cx={64} cy={46} />
          <path d="M34 66 q4 -6 8 0 q4 6 8 0 q4 -6 8 0 q4 6 8 0" />
          <path d="M78 40 q-4 8 0 12 q4 -4 0 -12 Z" fill="var(--blob-sky)" stroke="var(--ink)" strokeWidth={2.5} />
        </>
      );
    case "stressed":
      return (
        <>
          <path d="M28 40 L44 46" />
          <path d="M56 46 L72 40" />
          <Dot cx={38} cy={50} />
          <Dot cx={62} cy={50} />
          <path d="M34 66 q4 -6 8 0 q4 6 8 0 q4 -6 8 0 q4 6 8 0" />
          <path d="M20 20 l4 6 M14 32 l6 2 M28 12 l2 6" stroke="var(--blob-coral)" strokeWidth={3} />
        </>
      );
    case "angry":
      return (
        <>
          <path d="M28 38 L44 46" strokeWidth={5} />
          <path d="M56 46 L72 38" strokeWidth={5} />
          <Dot cx={38} cy={52} />
          <Dot cx={62} cy={52} />
          <path d="M36 70 Q50 60 64 70" />
          <path d="M20 24 q6 -6 12 0 q-6 6 -12 0 Z" fill="var(--blob-coral)" stroke="var(--ink)" strokeWidth={2.5} />
        </>
      );
    case "fear":
      return (
        <>
          <circle cx={36} cy={46} r={5} fill="var(--ink)" />
          <circle cx={64} cy={46} r={5} fill="var(--ink)" />
          <ellipse cx={50} cy={68} rx={8} ry={6} fill="var(--ink)" />
        </>
      );
    case "sick":
      return (
        <>
          <path d="M30 42 L42 48 M30 48 L42 42" strokeWidth={4} />
          <path d="M58 42 L70 48 M58 48 L70 42" strokeWidth={4} />
          <path d="M36 66 Q50 60 64 66" />
          <path d="M16 60 h14 M23 53 v14" stroke="var(--blob-coral)" strokeWidth={3} />
        </>
      );
    case "hopeful":
      return (
        <>
          <path d="M30 46 Q36 40 42 46" />
          <path d="M58 46 Q64 40 70 46" />
          <path d="M36 62 Q50 72 64 62" />
          <path d="M50 10 l3 6 6 1 -4.5 4 1 6 -5.5 -3 -5.5 3 1 -6 -4.5 -4 6 -1 Z" fill="var(--blob-yellow)" stroke="var(--ink)" strokeWidth={2} />
        </>
      );
  }
}

function Dot({ cx, cy }: { cx: number; cy: number }) {
  return <circle cx={cx} cy={cy} r={3.5} fill="var(--ink)" stroke="none" />;
}

function Heart({ cx, cy }: { cx: number; cy: number }) {
  const d = `M ${cx} ${cy + 4} q -6 -6 -6 -10 a 3.5 3.5 0 0 1 6 -2 a 3.5 3.5 0 0 1 6 2 q 0 4 -6 10 Z`;
  return <path d={d} fill="var(--blob-coral)" stroke="var(--ink)" strokeWidth={2} />;
}

function Blush() {
  return (
    <>
      <ellipse cx={26} cy={58} rx={5} ry={3} fill="var(--blob-pink)" stroke="none" opacity={0.85} />
      <ellipse cx={74} cy={58} rx={5} ry={3} fill="var(--blob-pink)" stroke="none" opacity={0.85} />
    </>
  );
}