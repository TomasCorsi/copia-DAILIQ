export type Devotional = {
  id: string;
  date: string;
  verse_text: string;
  verse_reference: string;
  reflection: string;
  application: string;
  question: string;
};

/** Fecha local del dispositivo en formato YYYY-MM-DD. */
export function localTodayISO(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}