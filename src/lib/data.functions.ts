import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { applyProgress } from "./gamification.functions";

// ============ EVENTS ============
export const listEvents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("events")
      .select("*")
      .order("start_at", { ascending: true });
    if (error) throw new Error(error.message);
    // Attach creator info + is_partner flag (RLS allows reading partner-shared events).
    const creatorIds = Array.from(
      new Set((data ?? []).map((e: any) => e.created_by).filter(Boolean)),
    );
    let creators: Record<string, { id: string; display_name: string | null; avatar_url: string | null }> = {};
    if (creatorIds.length > 0) {
      const { data: profs } = await context.supabase
        .from("profiles")
        .select("id, display_name, avatar_url")
        .in("id", creatorIds);
      for (const p of profs ?? []) creators[(p as any).id] = p as any;
    }
    const enriched = (data ?? []).map((e: any) => ({
      ...e,
      is_partner: e.created_by && e.created_by !== context.userId,
      creator: e.created_by ? creators[e.created_by] ?? null : null,
    }));
    // Append virtual birthday events from disciples
    const { data: discs } = await context.supabase
      .from("ministry_disciples")
      .select("id, name, birthday")
      .eq("user_id", context.userId)
      .not("birthday", "is", null);
    const virtuals: any[] = [];
    const today = new Date();
    const baseYear = today.getFullYear();
    for (const d of discs ?? []) {
      if (!d.birthday) continue;
      const b = new Date(d.birthday as string);
      for (const yOff of [0, 1]) {
        const y = baseYear + yOff;
        const day = new Date(y, b.getMonth(), b.getDate(), 0, 0, 0);
        // Skip year 0 if already >7 days past
        if (yOff === 0 && (today.getTime() - day.getTime()) > 7 * 86400_000) continue;
        const age = y - b.getFullYear();
        const end = new Date(y, b.getMonth(), b.getDate(), 23, 59, 0);
        virtuals.push({
          id: `birthday-${d.id}-${y}`,
          title: `🎂 Cumple de ${d.name}${age > 0 ? ` (${age})` : ""}`,
          description: null,
          start_at: day.toISOString(),
          end_at: end.toISOString(),
          all_day: true,
          category: "cumple",
          color: "#f59e0b",
          location: null,
          shared_with_partner: false,
          __virtual: true,
          disciple_id: d.id,
        });
      }
    }
    const merged = [...enriched, ...virtuals].sort(
      (a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime(),
    );
    return merged;
  });

const eventInput = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  start_at: z.string(),
  end_at: z.string().nullable().optional(),
  all_day: z.boolean().optional(),
  category: z.string().default("personal"),
  color: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  shared_with_partner: z.boolean().optional(),
  reminder_minutes: z.number().int().min(0).max(10080).nullable().optional(),
});
export const upsertEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => eventInput.parse(d))
  .handler(async ({ data, context }) => {
    // Reset notified_at when creating or rescheduling so the reminder fires.
    const payload: any = { ...data, created_by: context.userId, notified_at: null };
    const { data: row, error } = data.id
      ? await context.supabase.from("events").update(payload).eq("id", data.id).select().single()
      : await context.supabase.from("events").insert(payload).select().single();
    if (error) throw new Error(error.message);
    return row;
  });

export const deleteEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("events").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============ EVENT CHECKLIST ============
export type EventChecklistItem = {
  id: string;
  event_id: string;
  user_id: string;
  text: string;
  done: boolean;
  position: number;
};

export const listEventChecklist = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<EventChecklistItem[]> => {
    const { data, error } = await context.supabase
      .from("event_checklist_items")
      .select("id, event_id, user_id, text, done, position")
      .order("event_id", { ascending: true })
      .order("position", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as EventChecklistItem[];
  });

const checklistItemInput = z.object({
  id: z.string().uuid().optional(),
  event_id: z.string().uuid(),
  text: z.string().min(1).max(500),
  position: z.number().int().min(0).optional(),
  done: z.boolean().optional(),
});
export const upsertChecklistItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => checklistItemInput.parse(d))
  .handler(async ({ data, context }): Promise<EventChecklistItem> => {
    const payload: any = {
      event_id: data.event_id,
      text: data.text,
      user_id: context.userId,
    };
    if (typeof data.position === "number") payload.position = data.position;
    if (typeof data.done === "boolean") payload.done = data.done;
    const { data: row, error } = data.id
      ? await context.supabase
          .from("event_checklist_items")
          .update({ text: data.text, ...(typeof data.position === "number" ? { position: data.position } : {}), ...(typeof data.done === "boolean" ? { done: data.done } : {}) })
          .eq("id", data.id)
          .select("id, event_id, user_id, text, done, position")
          .single()
      : await context.supabase
          .from("event_checklist_items")
          .insert(payload)
          .select("id, event_id, user_id, text, done, position")
          .single();
    if (error) throw new Error(error.message);
    return row as EventChecklistItem;
  });

export const toggleChecklistItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), done: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("event_checklist_items")
      .update({ done: data.done })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteChecklistItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("event_checklist_items")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============ TASKS ============
export const listTasks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("tasks")
      .select("*")
      .order("completed", { ascending: true })
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  });

const taskInput = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  category: z.enum(["personal", "ministerio", "ejercicio", "casa", "otro"]).default("personal"),
  due_date: z.string().nullable().optional(),
});
export const upsertTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => taskInput.parse(d))
  .handler(async ({ data, context }) => {
    const payload = { ...data, created_by: context.userId };
    const { data: row, error } = data.id
      ? await context.supabase.from("tasks").update(payload).eq("id", data.id).select().single()
      : await context.supabase.from("tasks").insert(payload).select().single();
    if (error) throw new Error(error.message);
    return row;
  });

export const toggleTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), completed: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("tasks")
      .update({
        completed: data.completed,
        completed_at: data.completed ? new Date().toISOString() : null,
        completed_by: data.completed ? context.userId : null,
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    if (data.completed) {
      const r = await applyProgress(context.supabase, context.userId, "task_done", 1);
      return { ok: true, ...r };
    }
    return { ok: true, unlocked: [], xpGained: 0 };
  });

export const deleteTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("tasks").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============ MINISTRY ============
export const listMinistry = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("ministry_items")
      .select("*")
      .order("scheduled_at", { ascending: false, nullsFirst: false });
    if (error) throw new Error(error.message);
    return data;
  });

const ministryInput = z.object({
  id: z.string().uuid().optional(),
  type: z.enum([
    "reunion_jovenes","reunion_lideres","evento","predicacion","otro",
    "pastoral","reunion","actividad_recreativa",
    "consejeria","taller",
    "salida_evangelistica","seguimiento",
    "servicio_av","ensayo_tecnico","produccion_contenido",
    "ensayo","servicio_musical","set_list",
    "tarea",
  ]),
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  scheduled_at: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  minutes: z.number().int().nullable().optional(),
  disciple_id: z.string().uuid().nullable().optional(),
  mood: z.enum(["excelente","bien","neutro","bajo","mal"]).nullable().optional(),
});
export const upsertMinistry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ministryInput.parse(d))
  .handler(async ({ data, context }) => {
    // Load existing to know prior event_id
    let existing: any = null;
    if (data.id) {
      const { data: ex } = await context.supabase
        .from("ministry_items").select("event_id").eq("id", data.id).maybeSingle();
      existing = ex;
    }

    let eventId: string | null = existing?.event_id ?? null;

    // Mirror to calendar when scheduled_at is present
    if (data.scheduled_at) {
      const eventPayload = {
        title: data.title,
        description: data.notes ?? null,
        start_at: data.scheduled_at,
        location: data.location ?? null,
        category: "ministerio",
        created_by: context.userId,
      };
      if (eventId) {
        const { error: eErr } = await context.supabase
          .from("events").update(eventPayload).eq("id", eventId);
        if (eErr) throw new Error(eErr.message);
      } else {
        const { data: ev, error: eErr } = await context.supabase
          .from("events").insert(eventPayload).select("id").single();
        if (eErr) throw new Error(eErr.message);
        eventId = ev.id;
      }
    } else if (eventId) {
      await context.supabase.from("events").delete().eq("id", eventId);
      eventId = null;
    }

    const payload = { ...data, event_id: eventId, created_by: context.userId };
    const { data: row, error } = data.id
      ? await context.supabase.from("ministry_items").update(payload).eq("id", data.id).select().single()
      : await context.supabase.from("ministry_items").insert(payload).select().single();
    if (error) throw new Error(error.message);
    return row;
  });

export const toggleMinistry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), completed: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    if (data.completed) {
      const { data: row } = await context.supabase
        .from("ministry_items").select("event_id").eq("id", data.id).maybeSingle();
      if (row?.event_id) {
        await context.supabase.from("events").delete().eq("id", row.event_id);
        await context.supabase.from("ministry_items").update({ event_id: null }).eq("id", data.id);
      }
    }
    const { error } = await context.supabase
      .from("ministry_items")
      .update({ completed: data.completed })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteMinistry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase
      .from("ministry_items").select("event_id").eq("id", data.id).maybeSingle();
    if (row?.event_id) {
      await context.supabase.from("events").delete().eq("id", row.event_id);
    }
    const { error } = await context.supabase.from("ministry_items").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---- Ministry profile ----
export const getMinistryProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("ministry_profile")
      .select("ministries, onboarded_at, role")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  });

export const saveMinistryProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      ministries: z.array(z.string()).max(20),
      role: z.enum(["principal","lider","colaborador"]).nullable().optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("ministry_profile")
      .upsert(
        {
          user_id: context.userId,
          ministries: data.ministries,
          role: data.role ?? null,
          onboarded_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      )
      .select()
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

// ============ ROUTINES & WORKOUTS ============
export const listRoutines = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: routines, error } = await context.supabase
      .from("routines")
      .select("*, routine_exercises(*)")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return routines;
  });

const routineInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1),
  description: z.string().nullable().optional(),
  day_of_week: z.number().int().min(0).max(6).nullable().optional(),
  color: z.string().nullable().optional(),
  exercises: z
    .array(
      z.object({
        exercise_id: z.string().nullable().optional(),
        name: z.string().min(1),
        target_sets: z.number().int().nullable().optional(),
        target_reps: z.string().nullable().optional(),
        muscle_group: z.string().nullable().optional(),
        equipment: z.string().nullable().optional(),
        rest_seconds: z.number().int().nullable().optional(),
      }),
    )
    .default([]),
});
export const upsertRoutine = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => routineInput.parse(d))
  .handler(async ({ data, context }) => {
    let routineId = data.id;
    if (routineId) {
      const { error } = await context.supabase
        .from("routines")
        .update({ name: data.name, description: data.description ?? null, day_of_week: data.day_of_week ?? null, color: data.color ?? "#ef4444" })
        .eq("id", routineId);
      if (error) throw new Error(error.message);
      await context.supabase.from("routine_exercises").delete().eq("routine_id", routineId);
    } else {
      const { data: r, error } = await context.supabase
        .from("routines")
        .insert({ name: data.name, description: data.description ?? null, day_of_week: data.day_of_week ?? null, color: data.color ?? "#ef4444", created_by: context.userId })
        .select()
        .single();
      if (error) throw new Error(error.message);
      routineId = r.id;
    }
    if (data.exercises.length > 0) {
      const rows = data.exercises.map((ex, i) => ({
        routine_id: routineId!,
        exercise_id: ex.exercise_id ?? null,
        name: ex.name,
        target_sets: ex.target_sets ?? null,
        target_reps: ex.target_reps ?? null,
        muscle_group: ex.muscle_group ?? null,
        equipment: ex.equipment ?? null,
        rest_seconds: ex.rest_seconds ?? 90,
        order_index: i,
      }));
      const { error } = await context.supabase.from("routine_exercises").insert(rows as any);
      if (error) throw new Error(error.message);
    }
    return { id: routineId };
  });

export const deleteRoutine = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("routines").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listWorkouts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("workout_logs")
      .select("*, exercise_sets(*), routines(name)")
      .order("performed_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return data;
  });

export const getRoutine = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("routines")
      .select("*, routine_exercises(*)")
      .eq("id", data.id)
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const getLastRoutineSets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ routine_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: logs, error } = await context.supabase
      .from("workout_logs")
      .select("id, performed_at, exercise_sets(exercise_name, set_number, reps, weight)")
      .eq("routine_id", data.routine_id)
      .eq("performed_by", context.userId)
      .order("performed_at", { ascending: false })
      .limit(1);
    if (error) throw new Error(error.message);
    const log = (logs ?? [])[0] as any;
    if (!log) return { performed_at: null as string | null, byExercise: {} as Record<string, { set_number: number; reps: number | null; weight: number | null }[]> };
    const byExercise: Record<string, { set_number: number; reps: number | null; weight: number | null }[]> = {};
    for (const s of (log.exercise_sets ?? []) as any[]) {
      (byExercise[s.exercise_name] ??= []).push({ set_number: s.set_number, reps: s.reps, weight: s.weight });
    }
    for (const k of Object.keys(byExercise)) byExercise[k].sort((a, b) => a.set_number - b.set_number);
    return { performed_at: log.performed_at as string, byExercise };
  });

export const logWorkout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        routine_id: z.string().uuid().nullable().optional(),
        notes: z.string().nullable().optional(),
        completed: z.boolean().default(true),
        sets: z
          .array(
            z.object({
              exercise_name: z.string().min(1),
              set_number: z.number().int().min(1),
              reps: z.number().int().nullable().optional(),
              weight: z.number().nullable().optional(),
            }),
          )
          .default([]),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: log, error } = await context.supabase
      .from("workout_logs")
      .insert({
        routine_id: data.routine_id ?? null,
        performed_by: context.userId,
        notes: data.notes ?? null,
        completed: data.completed,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    let insertedSets: any[] = [];
    if (data.sets.length > 0) {
      const rows = data.sets.map((s) => ({ ...s, workout_log_id: log.id }));
      const { data: setsRows, error: e2 } = await context.supabase
        .from("exercise_sets")
        .insert(rows)
        .select();
      if (e2) throw new Error(e2.message);
      insertedSets = setsRows ?? [];
    }
    const [r1, r2] = await Promise.all([
      applyProgress(context.supabase, context.userId, "workout_done", 1),
      data.sets.length > 0
        ? applyProgress(context.supabase, context.userId, "set_done", data.sets.length)
        : Promise.resolve({ unlocked: [], xpGained: 0 }),
    ]);
    return {
      ...log,
      exercise_sets: insertedSets,
      unlocked: [...r1.unlocked, ...r2.unlocked],
      xpGained: r1.xpGained + r2.xpGained,
    };
  });

// ---- Edit / delete a finished workout ----
const workoutSetInput = z.object({
  exercise_name: z.string().min(1),
  set_number: z.number().int().min(1),
  reps: z.number().int().nullable().optional(),
  weight: z.number().nullable().optional(),
});

export const updateWorkout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        title: z.string().nullable().optional(),
        notes: z.string().nullable().optional(),
        completed: z.boolean().optional(),
        sets: z.array(workoutSetInput).default([]),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { error: uErr } = await context.supabase
      .from("workout_logs")
      .update({
        ...(data.title !== undefined ? { title: data.title } : {}),
        notes: data.notes ?? null,
        ...(data.completed !== undefined ? { completed: data.completed } : {}),
      } as any)
      .eq("id", data.id)
      .eq("performed_by", context.userId);
    if (uErr) throw new Error(uErr.message);
    const { error: dErr } = await context.supabase
      .from("exercise_sets")
      .delete()
      .eq("workout_log_id", data.id);
    if (dErr) throw new Error(dErr.message);
    let insertedSets: any[] = [];
    if (data.sets.length > 0) {
      const rows = data.sets.map((s) => ({ ...s, workout_log_id: data.id }));
      const { data: setsRows, error: e2 } = await context.supabase
        .from("exercise_sets")
        .insert(rows)
        .select();
      if (e2) throw new Error(e2.message);
      insertedSets = setsRows ?? [];
    }
    const { data: log, error: rErr } = await context.supabase
      .from("workout_logs")
      .select("*, routines(name)")
      .eq("id", data.id)
      .single();
    if (rErr) throw new Error(rErr.message);
    return { ...log, exercise_sets: insertedSets };
  });

export const deleteWorkout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("workout_logs")
      .delete()
      .eq("id", data.id)
      .eq("performed_by", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============ PROFILES ============
// Returns only the caller's profile and their partner's profile, without email.
export const listProfiles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("profiles")
      .select("id, display_name, avatar_url");
    if (error) throw new Error(error.message);
    return data;
  });