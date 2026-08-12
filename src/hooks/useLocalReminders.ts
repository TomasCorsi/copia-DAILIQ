import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listHabits } from "@/lib/habits.functions";

const STORAGE_KEY = "reminders:enabled";
const FIRED_KEY = "reminders:fired"; // map of habitId -> "YYYY-MM-DD-HH:mm"

export function remindersEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(STORAGE_KEY) === "1" && Notification?.permission === "granted";
}

export async function enableReminders(): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) return false;
  if (Notification.permission === "default") {
    const p = await Notification.requestPermission();
    if (p !== "granted") return false;
  } else if (Notification.permission !== "granted") {
    return false;
  }
  localStorage.setItem(STORAGE_KEY, "1");
  return true;
}

export function disableReminders() {
  if (typeof window !== "undefined") localStorage.removeItem(STORAGE_KEY);
}

function getFired(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(FIRED_KEY) || "{}"); } catch { return {}; }
}
function setFired(map: Record<string, string>) {
  localStorage.setItem(FIRED_KEY, JSON.stringify(map));
}

/** Polls every 30s; fires browser Notification for habits with reminder_time matching current minute and not done today. */
export function useLocalReminders() {
  const fetchHabits = useServerFn(listHabits);
  const { data: habits } = useQuery({ queryKey: ["habits"], queryFn: () => fetchHabits() });
  const habitsRef = useRef(habits);
  habitsRef.current = habits;

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("Notification" in window)) return;

    function check() {
      if (!remindersEnabled()) return;
      const list = habitsRef.current ?? [];
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      const slot = `${hh}:${mm}`;
      const today = now.toISOString().slice(0, 10);
      const fired = getFired();
      let dirty = false;

      for (const h of list as any[]) {
        if (!h.reminder_time) continue;
        const rt = String(h.reminder_time).slice(0, 5);
        if (rt !== slot) continue;
        const key = `${today}-${slot}`;
        if (fired[h.id] === key) continue;
        const done = (h.habit_logs ?? []).some((l: any) => l.date === today && l.status === "done");
        if (done) continue;
        try {
          new Notification(`${h.emoji ?? "✅"} ${h.name}`, {
            body: "Es la hora de tu hábito",
            icon: "/icon-192.png",
            tag: `habit-${h.id}-${key}`,
          });
        } catch {}
        fired[h.id] = key;
        dirty = true;
      }
      if (dirty) setFired(fired);
    }

    check();
    const id = window.setInterval(check, 30_000);
    return () => window.clearInterval(id);
  }, []);
}