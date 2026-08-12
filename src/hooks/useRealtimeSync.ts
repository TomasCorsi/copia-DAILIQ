import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Subscribes to changes on shared tables and invalidates relevant react-query
 * caches so both partners see updates instantly.
 * Mount once at the authenticated layout level.
 */
export function useRealtimeSync() {
  const qc = useQueryClient();
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  useEffect(() => {
    // Marca queries como stale pero sin refetch inmediato. La próxima vez
    // que un componente las consuma, refetchOnMount decide; mientras tanto
    // el optimistic update local ya pintó el cambio correcto.
    // Throttle por tabla (300ms) para colapsar ráfagas.
    const invalidate = (keys: string[]) => {
      for (const k of keys) {
        const existing = timers.current.get(k);
        if (existing) clearTimeout(existing);
        const t = setTimeout(() => {
          timers.current.delete(k);
          qc.invalidateQueries({ queryKey: [k], refetchType: "none" });
        }, 300);
        timers.current.set(k, t);
      }
    };

    const channel = supabase
      .channel("shared-life")
      .on("postgres_changes", { event: "*", schema: "public", table: "habit_logs" }, () => invalidate(["habits", "stats"]))
      .on("postgres_changes", { event: "*", schema: "public", table: "habits" }, () => invalidate(["habits"]))
      .on("postgres_changes", { event: "*", schema: "public", table: "goals" }, () => invalidate(["goals"]))
      .on("postgres_changes", { event: "*", schema: "public", table: "goal_subtasks" }, () => invalidate(["goals"]))
      .on("postgres_changes", { event: "*", schema: "public", table: "events" }, () => invalidate(["events"]))
      .on("postgres_changes", { event: "*", schema: "public", table: "event_checklist_items" }, () => invalidate(["event-checklist"]))
      .on("postgres_changes", { event: "*", schema: "public", table: "ministry_items" }, () => invalidate(["ministry"]))
      .on("postgres_changes", { event: "*", schema: "public", table: "routines" }, () => invalidate(["routines"]))
      .on("postgres_changes", { event: "*", schema: "public", table: "workout_logs" }, () => invalidate(["workouts", "stats"]))
      .on("postgres_changes", { event: "*", schema: "public", table: "user_stats" }, () => invalidate(["stats"]))
      .subscribe();

    return () => {
      for (const t of timers.current.values()) clearTimeout(t);
      timers.current.clear();
      supabase.removeChannel(channel);
    };
  }, [qc]);
}