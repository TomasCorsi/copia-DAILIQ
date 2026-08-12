import { createClient } from "@supabase/supabase-js";
import { generateText } from "ai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export type GeneratedDevotional = {
  verse_reference: string;
  verse_text: string;
  reflection: string;
  application: string;
  question: string;
};

function adminClient() {
  return createClient<Database>(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
  });
}

/** Últimas N referencias ya usadas, para pedirle a la IA que no las repita. */
export async function getRecentReferences(limit = 180): Promise<string[]> {
  const supa = adminClient();
  const { data } = await supa
    .from("daily_devotionals")
    .select("verse_reference")
    .order("date", { ascending: false })
    .limit(limit);
  return (data ?? []).map((r) => r.verse_reference);
}

function fallbackDevotional(seed: string): GeneratedDevotional {
  const pool: GeneratedDevotional[] = [
    {
      verse_reference: "Filipenses 4:13",
      verse_text: "Todo lo puedo en Cristo que me fortalece.",
      reflection:
        "Hay días en que las fuerzas propias no alcanzan y todo pesa el doble. Este versículo no promete que desaparezcan las dificultades, sino que en Cristo encontrás la fuerza que no tenés vos solo.",
      application:
        "Antes de empezar la próxima tarea difícil de hoy, hacé una pausa de treinta segundos y pedile a Dios fuerza específica para eso.",
      question: "¿En qué área hoy estás intentando funcionar con tus propias fuerzas en vez de apoyarte en Él?",
    },
  ];
  const hash = Array.from(seed).reduce((a, c) => (a + c.charCodeAt(0)) >>> 0, 0);
  return pool[hash % pool.length]!;
}

/** Genera un devocional con IA en formato rico, evitando repetir referencias recientes. */
export async function generateDevotionalWithAI(dateISO: string): Promise<GeneratedDevotional> {
  try {
    const recent = await getRecentReferences(180);
    const key = process.env.LOVABLE_API_KEY;
    if (!key) return fallbackDevotional(dateISO);

    const provider = createOpenAICompatible({
      name: "lovable",
      baseURL: "https://ai.gateway.lovable.dev/v1",
      headers: { "Lovable-API-Key": key },
    });

    const forbidden = recent.slice(0, 180).join(", ");
    const prompt = `Sos un pastor cercano escribiendo el devocional del día ${dateISO} para una app cristiana de parejas. Escribí en español rioplatense (voseo argentino), tono cálido y directo, sin clichés.

Formato: devolvé SOLO un objeto JSON válido con estas cinco claves de texto (sin markdown, sin comillas triples, sin texto adicional):
- "verse_reference": referencia bíblica breve (ej. "Juan 15:5"). Usá Reina-Valera 1960.
- "verse_text": el versículo textual completo, Reina-Valera 1960, entre 60 y 220 caracteres.
- "reflection": dos oraciones de reflexión que expliquen el versículo en contexto de vida real, entre 180 y 260 caracteres en total.
- "application": una idea concreta y aplicable HOY (algo que se pueda hacer en menos de 5 minutos), entre 90 y 160 caracteres.
- "question": una pregunta introspectiva breve para meditar, entre 60 y 130 caracteres, terminada en signo de pregunta.

Restricciones:
- NO uses ninguna de estas referencias recientes (ni sus variantes): ${forbidden || "(ninguna aún)"}.
- Variá el libro bíblico y el enfoque respecto a los últimos días.
- Nada de "querido lector", "hermano", "amado". Hablás como amigo cercano.
- Devolvé SOLO el JSON, sin envolturas.`;

    const { text } = await generateText({
      model: provider("google/gemini-3-flash-preview"),
      prompt,
      temperature: 0.9,
    });

    const cleaned = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/,"").trim();
    const jsonStart = cleaned.indexOf("{");
    const jsonEnd = cleaned.lastIndexOf("}");
    const jsonStr = jsonStart >= 0 && jsonEnd > jsonStart ? cleaned.slice(jsonStart, jsonEnd + 1) : cleaned;
    const parsed = JSON.parse(jsonStr);

    const schema = z.object({
      verse_reference: z.string().min(3),
      verse_text: z.string().min(20),
      reflection: z.string().min(60),
      application: z.string().min(30),
      question: z.string().min(20),
    });
    return schema.parse(parsed);
  } catch (err) {
    console.error("[devotional] AI generation failed, using fallback", err);
    return fallbackDevotional(dateISO);
  }
}

/**
 * Devuelve el devocional del día. Si no existe todavía en la tabla compartida,
 * lo genera con IA y lo inserta (idempotente vía ON CONFLICT).
 */
export async function ensureTodayDevotional(dateISO: string) {
  const supa = adminClient();
  const existing = await supa
    .from("daily_devotionals")
    .select("*")
    .eq("date", dateISO)
    .maybeSingle();
  if (existing.data) return existing.data;

  const generated = await generateDevotionalWithAI(dateISO);
  const { data, error } = await supa
    .from("daily_devotionals")
    .insert({ date: dateISO, ...generated })
    .select()
    .single();
  if (error) {
    // Colisión: otra request lo insertó primero. Releer.
    const again = await supa.from("daily_devotionals").select("*").eq("date", dateISO).maybeSingle();
    if (again.data) return again.data;
    throw error;
  }
  return data;
}