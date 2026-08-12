import { Blob } from "@/components/blob/Blob";
import type { MoodDef } from "./moods";
import { MoodFace } from "./MoodFace";

/**
 * Blob orgánico con el emoji del mood centrado.
 * Usa el sistema animado de Blob para el fondo y el emoji nativo del sistema
 * para asegurar consistencia visual entre plataformas (iOS/Android/desktop).
 */
export function MoodBlob({
  mood,
  size = 96,
  seed,
  animated = true,
}: {
  mood: MoodDef;
  size?: number;
  seed?: number;
  animated?: boolean;
}) {
  const faceSize = Math.max(20, Math.round(size * 0.7));
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      aria-label={mood.label}
    >
      <Blob
        color={mood.color}
        seed={seed ?? hashSeed(mood.key)}
        className="absolute inset-0 h-full w-full"
        float={animated}
        durationMs={9000}
      />
      <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden>
        <MoodFace variant={mood.face} size={faceSize} />
      </div>
    </div>
  );
}

function hashSeed(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}