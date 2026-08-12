import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const itemSchema = z.object({
  id: z.string(),
  text: z.string(),
  done: z.boolean().optional().default(false),
});

const noteInput = z.object({
  id: z.string().uuid().optional(),
  kind: z.enum(["note", "checklist", "daily_checklist"]),
  title: z.string().default(""),
  body: z.string().nullable().optional(),
  items: z.array(itemSchema).optional().default([]),
  color: z.string().default("yellow"),
  pinned: z.boolean().optional(),
});

export const listNotes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("notes")
      .select("*")
      .order("pinned", { ascending: false })
      .order("updated_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  });

export const upsertNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => noteInput.parse(d))
  .handler(async ({ data, context }) => {
    const payload = {
      kind: data.kind,
      title: data.title,
      body: data.body ?? null,
      items: data.items ?? [],
      color: data.color,
      pinned: data.pinned ?? false,
      user_id: context.userId,
    };
    const { data: row, error } = data.id
      ? await context.supabase.from("notes").update(payload).eq("id", data.id).select().single()
      : await context.supabase.from("notes").insert(payload).select().single();
    if (error) throw new Error(error.message);
    return row;
  });

export const deleteNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("notes").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const toggleChecklistItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ id: z.string().uuid(), itemId: z.string(), done: z.boolean() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("notes")
      .select("items")
      .eq("id", data.id)
      .single();
    if (error) throw new Error(error.message);
    const items = (row?.items as any[]) ?? [];
    const next = items.map((it) => (it.id === data.itemId ? { ...it, done: data.done } : it));
    const { error: upErr } = await context.supabase
      .from("notes")
      .update({ items: next })
      .eq("id", data.id);
    if (upErr) throw new Error(upErr.message);
    return { ok: true };
  });

export const toggleDailyItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ id: z.string().uuid(), itemId: z.string(), date: z.string() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("notes")
      .select("daily_state")
      .eq("id", data.id)
      .single();
    if (error) throw new Error(error.message);
    const state = ((row?.daily_state as Record<string, string[]>) ?? {}) as Record<string, string[]>;
    const doneToday = new Set(state[data.date] ?? []);
    if (doneToday.has(data.itemId)) doneToday.delete(data.itemId);
    else doneToday.add(data.itemId);
    const nextState = { ...state, [data.date]: Array.from(doneToday) };
    const { error: upErr } = await context.supabase
      .from("notes")
      .update({ daily_state: nextState })
      .eq("id", data.id);
    if (upErr) throw new Error(upErr.message);
    return { ok: true };
  });