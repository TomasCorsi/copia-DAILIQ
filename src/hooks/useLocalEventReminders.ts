import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listEvents } from "@/lib/data.functions";

const FIRED_KEY = "event-reminders:fired"; // map of eventId -> ISO timestamp

function getFired(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(FIRED_KEY) || "{}"); } catch { return {}; }
}
function setFired(map: Record<string, string>) {
  try { localStorage.setItem(FIRED_KEY, JSON.stringify(map)); } catch {}
}

/**
 * Local fallback for calendar event reminders. Fires a browser Notification
 * while the app is open for any event whose (start_at - reminder_minutes)
 * has passed and hasn't been notified yet (either by server push or by
 * a previous local fire on this device).
 *
 * Also sweeps the last 6 hours on mount and shows a single grouped
 * notification when there are pending reminders.
 */
export function useLocalEventReminders() {
  const fetchEvents = useServerFn(listEvents);
  const { data: events } = useQuery({ queryKey: ["events"], queryFn: () => fetchEvents() });
  const eventsRef = useRef(events);
  eventsRef.current = events;

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("Notification" in window)) return;

    function notify(title: string, body: string, tag: string) {
      if (Notification.permission !== "granted") return;
      try { new Notification(title, { body, icon: "/icon-192.png", tag }); } catch {}
    }

    function check(initial = false) {
      const list = (eventsRef.current ?? []) as any[];
      if (list.length === 0) return;
      const now = Date.now();
      const sweepWindowMs = initial ? 6 * 60 * 60_000 : 90_000;
      const fired = getFired();
      let dirty = false;
      const due: any[] = [];

      for (const e of list) {
        if (e.__virtual) continue;
        if (e.notified_at) continue;
        if (e.reminder_minutes == null) continue;
        const fireAt = new Date(e.start_at).getTime() - e.reminder_minutes * 60_000;
        if (fireAt > now) continue;
        if (now - fireAt > sweepWindowMs) continue;
        if (fired[e.id]) continue;
        due.push(e);
        fired[e.id] = new Date().toISOString();
        dirty = true;
      }

      if (initial && due.length > 1) {
        notify(
          `📅 Tenés ${due.length} recordatorios pendientes`,
          due.slice(0, 3).map((e) => e.title).join(" · "),
          "events-pending",
        );
      } else {
        for (const e of due) {
          notify(`📅 ${e.title}`, e.location || "Recordatorio", `event-${e.id}`);
        }
      }
      if (dirty) setFired(fired);
    }

    check(true);
    const id = window.setInterval(() => check(false), 30_000);
    return () => window.clearInterval(id);
  }, []);
}