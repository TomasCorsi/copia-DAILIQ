import { useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setUser(s?.user ?? null);
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return { session, user, loading };
}

export function useThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window === "undefined") return "light";
    // Cremita es el default duro. Sólo respetamos "dark" si el usuario lo eligió.
    const stored = localStorage.getItem("theme");
    return stored === "dark" ? "dark" : "light";
  });
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    localStorage.setItem("theme", theme);
  }, [theme]);
  return { theme, toggle: () => setTheme((t) => (t === "dark" ? "light" : "dark")) };
}

export function useStyleToggle() {
  const [style, setStyle] = useState<"f" | "m">(() => {
    if (typeof window === "undefined") return "f";
    const stored = localStorage.getItem("style");
    return stored === "m" ? "m" : "f";
  });
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("style-m", style === "m");
    localStorage.setItem("style", style);
  }, [style]);
  return { style, toggle: () => setStyle((s) => (s === "m" ? "f" : "m")) };
}