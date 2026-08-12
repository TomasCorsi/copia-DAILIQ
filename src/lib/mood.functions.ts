import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MOODS } from "@/components/mood/moods";

const ALLOWED_MOODS = new Set<string>(MOODS.map((m) => m.key));

export type MoodEntry = {
  id: string;
  mood: string;
  entry_date: string;
  ai_title: string | null;
  ai_message: string | null;
  ai_suggestion: string | null;
  ai_verse: string | null;
  created_at: string;
};

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

export const getTodayMood = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input?: { entryDate?: string }) => input ?? {})
  .handler(async ({ data: input, context }): Promise<MoodEntry | null> => {
    const date = input?.entryDate || todayISO();
    const { data, error } = await context.supabase
      .from("mood_entries")
      .select("id, mood, entry_date, ai_title, ai_message, ai_suggestion, ai_verse, created_at")
      .eq("user_id", context.userId)
      .eq("entry_date", date)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as MoodEntry | null) ?? null;
  });

export const getRecentMoods = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MoodEntry[]> => {
    const { data, error } = await context.supabase
      .from("mood_entries")
      .select("id, mood, entry_date, ai_title, ai_message, ai_suggestion, ai_verse, created_at")
      .eq("user_id", context.userId)
      .order("entry_date", { ascending: false })
      .limit(30);
    if (error) throw new Error(error.message);
    return (data ?? []) as MoodEntry[];
  });

const MOOD_LABELS: Record<string, string> = {
  feliz: "feliz",
  alegre: "alegre y con energía",
  agradecido: "agradecido",
  en_paz: "en paz",
  amado: "amado y contenido",
  motivado: "motivado y con ganas",
  inspirado: "inspirado y creativo",
  pensativo: "pensativo y reflexivo",
  cansado: "cansado",
  confundido: "confundido, sin claridad",
  preocupado: "preocupado",
  triste: "triste",
  desanimado: "desanimado",
  solo: "solo",
  ansioso: "ansioso",
  estresado: "estresado",
  enojado: "enojado",
  con_miedo: "con miedo",
  enfermo: "enfermo, con el cuerpo bajo",
  esperanzado: "esperanzado",
};

function extractRef(verse: string | null | undefined) {
  if (!verse) return null;
  const m = verse.match(/\(([^)]+)\)\s*$/);
  return m ? m[1].trim() : null;
}

async function callGateway(
  mood: string,
  avoidRefs: string[],
  retryHint?: string,
): Promise<{ title: string; message: string; suggestion: string; verse: string }> {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) throw new Error("LOVABLE_API_KEY no configurada");

  const moodEs = MOOD_LABELS[mood] ?? mood;
  const system = `Eres un acompañante cálido y empático, con sensibilidad cristiana. Hablás en español rioplatense (usás "vos"), tono cercano, validante, sin caer en clichés. Nada de emojis, asteriscos ni markdown. Devolvés SIEMPRE un único objeto JSON con esta forma EXACTA:
{
  "title": "frase corta (max 6 palabras) que capture el momento",
  "message": "2 a 3 oraciones cortas que validen lo que siente y aporten una mirada amable",
  "suggestion": "una acción concreta y simple para hacer en los próximos minutos",
  "verse": "un versículo bíblico breve (Reina-Valera 1960) que se conecte con ese estado de ánimo, incluyendo la cita al final entre paréntesis. Ej: 'El Señor es mi pastor; nada me faltará. (Salmo 23:1)'"
}
Reglas: nunca minimices, no des consejos médicos, no uses 'deberías'. Si el ánimo es bueno, celebralo sin exagerar. El versículo debe ser real y apropiado al estado emocional.
IMPORTANTE: variá el versículo cada vez. Recorré toda la Biblia (Salmos, Profetas, Evangelios, Cartas, Apocalipsis, Antiguo Testamento). No repitas referencias ya usadas recientemente con esta persona y evitá los clásicos sobreusados (Salmo 23, 1 Pedro 5:7, Filipenses 4:6-7, Jeremías 29:11, Mateo 11:28) salvo que encajen perfecto y no estén en la lista de evitar.`;

  const avoidBlock = avoidRefs.length
    ? `\n\nEVITAR EXACTAMENTE estas referencias (ya recibidas antes):\n- ${avoidRefs.join("\n- ")}`
    : "";
  const user = `La persona se siente ${moodEs} hoy. Generá el JSON con un versículo fresco y distinto.${avoidBlock}${retryHint ? `\n\n${retryHint}` : ""}`;

  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": key,
    },
    body: JSON.stringify({
      model: "google/gemini-3-flash-preview",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "mood_message",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["title", "message", "suggestion", "verse"],
            properties: {
              title: { type: "string" },
              message: { type: "string" },
              suggestion: { type: "string" },
              verse: { type: "string" },
            },
          },
        },
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    if (res.status === 429) throw new Error("Límite de uso de IA alcanzado, intentá más tarde");
    if (res.status === 402) throw new Error("Sin créditos de IA disponibles");
    throw new Error(`AI Gateway error ${res.status}: ${body}`);
  }

  const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = json.choices?.[0]?.message?.content;
  if (!content) throw new Error("Respuesta vacía del modelo");
  return JSON.parse(content);
}

export const saveMoodWithMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { mood: string; entryDate?: string }) => {
    if (!input || typeof input.mood !== "string") throw new Error("mood requerido");
    if (!ALLOWED_MOODS.has(input.mood)) throw new Error("mood inválido");
    if (input.entryDate && !/^\d{4}-\d{2}-\d{2}$/.test(input.entryDate)) {
      throw new Error("entryDate inválido");
    }
    return input;
  })
  .handler(async ({ data, context }): Promise<MoodEntry> => {
    // Cargar últimos versículos para evitar repetir.
    const { data: history } = await context.supabase
      .from("mood_entries")
      .select("ai_verse, entry_date")
      .eq("user_id", context.userId)
      .order("entry_date", { ascending: false })
      .limit(90);
    const avoidRefs = Array.from(
      new Set(
        (history ?? [])
          .map((h: any) => extractRef(h.ai_verse))
          .filter((r): r is string => !!r),
      ),
    );
    const recentAvoid = new Set(avoidRefs.slice(0, 30).map((r) => r.toLowerCase()));

    let ai: { title: string; message: string; suggestion: string; verse: string };
    try {
      ai = await callGateway(data.mood, avoidRefs);
      const ref = extractRef(ai.verse);
      if (ref && recentAvoid.has(ref.toLowerCase())) {
        try {
          ai = await callGateway(
            data.mood,
            avoidRefs,
            `La referencia "${ref}" ya se usó. Elegí OTRO versículo distinto, de otro libro.`,
          );
        } catch (e) {
          console.warn("[mood] retry failed", e);
        }
      }
    } catch (e) {
      console.error("[mood] AI generation failed", e);
      ai = {
        title: "Gracias por registrarte hoy",
        message: "Aunque la IA no respondió, lo importante es que te detuviste a notar cómo estás. Eso ya es un acto de cuidado.",
        suggestion: "Tomá tres respiraciones profundas antes de seguir.",
        verse: "Echando toda vuestra ansiedad sobre él, porque él tiene cuidado de vosotros. (1 Pedro 5:7)",
      };
    }

    const today = data.entryDate || todayISO();
    const { data: row, error } = await context.supabase
      .from("mood_entries")
      .upsert(
        {
          user_id: context.userId,
          entry_date: today,
          mood: data.mood,
          ai_title: ai.title,
          ai_message: ai.message,
          ai_suggestion: ai.suggestion,
          ai_verse: ai.verse,
        },
        { onConflict: "user_id,entry_date" },
      )
      .select("id, mood, entry_date, ai_title, ai_message, ai_suggestion, ai_verse, created_at")
      .single();

    if (error) throw new Error(error.message);
    return row as MoodEntry;
  });