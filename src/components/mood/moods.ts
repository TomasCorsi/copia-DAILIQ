import type { MoodFaceVariant } from "./MoodFace";

export type MoodKey =
  | "feliz"
  | "alegre"
  | "agradecido"
  | "en_paz"
  | "amado"
  | "motivado"
  | "inspirado"
  | "pensativo"
  | "cansado"
  | "confundido"
  | "preocupado"
  | "triste"
  | "desanimado"
  | "solo"
  | "ansioso"
  | "estresado"
  | "enojado"
  | "con_miedo"
  | "enfermo"
  | "esperanzado";

export type MoodDef = {
  key: MoodKey;
  label: string;
  face: MoodFaceVariant;
  color: string; // CSS color de fondo del blob
};

export const MOODS: MoodDef[] = [
  { key: "feliz",        label: "Feliz",       face: "smile",     color: "var(--blob-pink)"     },
  { key: "alegre",       label: "Alegre",      face: "bigSmile",  color: "var(--blob-yellow)"   },
  { key: "agradecido",   label: "Agradecido",  face: "grateful",  color: "var(--blob-yellow)"   },
  { key: "en_paz",       label: "En paz",      face: "peace",     color: "var(--blob-sage)"     },
  { key: "amado",        label: "Amado",       face: "love",      color: "var(--blob-pink)"     },
  { key: "motivado",     label: "Motivado",    face: "strong",    color: "var(--blob-coral)"    },
  { key: "inspirado",    label: "Inspirado",   face: "fire",      color: "var(--blob-coral)"    },
  { key: "pensativo",    label: "Pensativo",   face: "think",     color: "var(--blob-sky)"      },
  { key: "cansado",      label: "Cansado",     face: "sleepy",    color: "var(--blob-lavender)" },
  { key: "confundido",   label: "Confundido",  face: "confused",  color: "var(--blob-lavender)" },
  { key: "preocupado",   label: "Preocupado",  face: "worried",   color: "var(--blob-sky)"      },
  { key: "triste",       label: "Triste",      face: "sad",       color: "var(--blob-sky)"      },
  { key: "desanimado",   label: "Desanimado",  face: "cry",       color: "var(--blob-sky)"      },
  { key: "solo",         label: "Solo",        face: "lonely",    color: "var(--blob-lavender)" },
  { key: "ansioso",      label: "Ansioso",     face: "anxious",   color: "var(--blob-lavender)" },
  { key: "estresado",    label: "Estresado",   face: "stressed",  color: "var(--blob-coral)"    },
  { key: "enojado",      label: "Enojado",     face: "angry",     color: "var(--blob-coral)"    },
  { key: "con_miedo",    label: "Con miedo",   face: "fear",      color: "var(--blob-sky)"      },
  { key: "enfermo",      label: "Enfermo",     face: "sick",      color: "var(--blob-sage)"     },
  { key: "esperanzado",  label: "Esperanzado", face: "hopeful",   color: "var(--blob-yellow)"   },
];

export function getMood(key: string | null | undefined): MoodDef | undefined {
  if (!key) return undefined;
  return MOODS.find((m) => m.key === key);
}