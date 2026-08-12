import type { FinanceCategory, MonthlySummary } from "./finance.functions";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "google/gemini-3-flash-preview";

type ParseResult = {
  kind: "expense" | "income";
  amount_cents: number;
  category_id: string | null;
  note: string;
  occurred_on: string;
};

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

async function callGateway(body: unknown): Promise<string> {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) throw new Error("LOVABLE_API_KEY no configurada");
  const res = await fetch(GATEWAY_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": key,
      "X-Lovable-AIG-SDK": "raw-fetch",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (res.status === 429) throw new Error("Límite de uso de IA alcanzado");
    if (res.status === 402) throw new Error("Sin créditos de IA disponibles");
    throw new Error(`AI Gateway error ${res.status}: ${text}`);
  }
  const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = json.choices?.[0]?.message?.content;
  if (!content) throw new Error("Respuesta vacía del modelo");
  return content;
}

export async function parseTransactionText(
  text: string,
  categories: FinanceCategory[],
): Promise<ParseResult> {
  const catLines = categories
    .map((c) => `- ${c.id} | ${c.kind} | ${c.emoji ?? ""} ${c.name}`)
    .join("\n");
  const system = `Eres un asistente que analiza un texto en español rioplatense (Argentina) que describe un gasto o ingreso y lo convierte a JSON estructurado.

Reglas:
- Los montos pueden venir con o sin "$" y con separadores como "." o ",". Ej: "3.500", "3500", "1.250,50" → asume pesos argentinos.
- Devuelve "amount_cents" como entero (pesos * 100). Si dudas con decimales, asume entero.
- Si el texto sugiere un ingreso (sueldo, cobré, me pagaron, ingreso, depósito) usa kind="income". Si describe un consumo, gasto, compra, pagué, etc., usa "expense".
- Elige la categoría más probable de la lista provista; SOLO usa un id de esa lista o null si no corresponde ninguna.
- "note" debe ser una versión limpia y corta de la descripción (sin el monto).
- "occurred_on" es la fecha. Por defecto hoy (${todayISO()}). Si dice "ayer", restá un día; si dice una fecha explícita, úsala (YYYY-MM-DD).

Categorías disponibles (id | kind | nombre):
${catLines}`;

  const schema = {
    type: "object",
    additionalProperties: false,
    required: ["kind", "amount_cents", "category_id", "note", "occurred_on"],
    properties: {
      kind: { type: "string", enum: ["expense", "income"] },
      amount_cents: { type: "integer", minimum: 1 },
      category_id: { type: ["string", "null"] },
      note: { type: "string" },
      occurred_on: { type: "string" },
    },
  } as const;

  const content = await callGateway({
    model: MODEL,
    messages: [
      { role: "system", content: system },
      { role: "user", content: text },
    ],
    response_format: { type: "json_schema", json_schema: { name: "tx", strict: true, schema } },
  });
  const parsed = JSON.parse(content) as ParseResult;
  // Validamos category id contra la lista
  if (parsed.category_id && !categories.find((c) => c.id === parsed.category_id)) {
    parsed.category_id = null;
  }
  if (!parsed.occurred_on) parsed.occurred_on = todayISO();
  return parsed;
}

function fmtARS(cents: number) {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

export async function generateAndStoreMonthlySummary(
  month: string,
  userId: string,
): Promise<MonthlySummary> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const existing = await supabaseAdmin
    .from("finance_monthly_summaries")
    .select("id, month, summary, highlights, created_at")
    .eq("month", month)
    .eq("created_by", userId)
    .maybeSingle();
  if (existing.data) return existing.data as MonthlySummary;

  const start = month;
  const end = (() => {
    const d = new Date(month + "T00:00:00Z");
    const n = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
    return n.toISOString().slice(0, 10);
  })();

  const { data: tx, error: e1 } = await supabaseAdmin
    .from("finance_transactions")
    .select("kind, amount_cents, category_id")
    .eq("created_by", userId)
    .gte("occurred_on", start)
    .lt("occurred_on", end);
  if (e1) throw new Error(e1.message);
  const { data: cats } = await supabaseAdmin
    .from("finance_categories")
    .select("id, name, kind")
    .eq("created_by", userId);
  const catMap = new Map((cats ?? []).map((c) => [c.id, c]));

  const totals = { income: 0, expense: 0 };
  const byCategory: Record<string, number> = {};
  for (const t of tx ?? []) {
    totals[t.kind as "income" | "expense"] += t.amount_cents;
    if (t.kind === "expense" && t.category_id) {
      byCategory[t.category_id] = (byCategory[t.category_id] ?? 0) + t.amount_cents;
    }
  }
  const topCats = Object.entries(byCategory)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, amt]) => ({ name: catMap.get(id)?.name ?? "Otros", amount: amt }));

  const summaryInput = {
    month,
    moneda: "ARS",
    ingresos: fmtARS(totals.income),
    gastos: fmtARS(totals.expense),
    neto: fmtARS(totals.income - totals.expense),
    top_categorias_gasto: topCats.map((c) => `${c.name}: ${fmtARS(c.amount)}`),
  };

  const schema = {
    type: "object",
    additionalProperties: false,
    required: ["summary", "items"],
    properties: {
      summary: { type: "string" },
      items: {
        type: "array",
        minItems: 3,
        maxItems: 6,
        items: { type: "string" },
      },
    },
  } as const;

  const system = `Sos un asesor financiero personal cálido y directo (español rioplatense, voseo). Recibís estadísticas del mes y devolvés un resumen breve y útil para una pareja que comparte sus finanzas.
- Tono amable, sin sermones.
- "summary": 2 oraciones máximo con la foto del mes.
- "items": 3 a 5 bullets cortos: un dato destacado, una alerta si la hay y un consejo accionable.
- Hablá en plural ("ustedes").`;

  const content = await callGateway({
    model: MODEL,
    messages: [
      { role: "system", content: system },
      { role: "user", content: JSON.stringify(summaryInput) },
    ],
    response_format: { type: "json_schema", json_schema: { name: "summary", strict: true, schema } },
  });
  const parsed = JSON.parse(content) as { summary: string; items: string[] };

  const { data: row, error } = await supabaseAdmin
    .from("finance_monthly_summaries")
    .insert({
      month,
      summary: parsed.summary,
      highlights: { items: parsed.items },
      created_by: userId,
    })
    .select("id, month, summary, highlights, created_at")
    .single();
  if (error) {
    const again = await supabaseAdmin
      .from("finance_monthly_summaries")
      .select("id, month, summary, highlights, created_at")
      .eq("month", month)
      .eq("created_by", userId)
      .maybeSingle();
    if (again.data) return again.data as MonthlySummary;
    throw new Error(error.message);
  }
  return row as MonthlySummary;
}