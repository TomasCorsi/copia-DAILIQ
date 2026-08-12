import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function RestTimer({ seconds, onDone, className }: { seconds: number; onDone?: () => void; className?: string }) {
  const [total, setTotal] = useState(seconds);
  const [left, setLeft] = useState(seconds);
  const [running, setRunning] = useState(true);
  const done = useRef(false);

  useEffect(() => { setTotal(seconds); setLeft(seconds); done.current = false; setRunning(true); }, [seconds]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setLeft((l) => {
        if (l <= 1) {
          clearInterval(id);
          if (!done.current) {
            done.current = true;
            try { navigator.vibrate?.([120, 60, 120]); } catch {}
            onDone?.();
          }
          return 0;
        }
        return l - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, onDone]);

  const r = 56;
  const c = 2 * Math.PI * r;
  const pct = total > 0 ? left / total : 0;
  const mm = String(Math.floor(left / 60)).padStart(1, "0");
  const ss = String(left % 60).padStart(2, "0");

  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      <div className="relative grid h-36 w-36 place-items-center">
        <svg className="absolute inset-0 -rotate-90" viewBox="0 0 140 140">
          <circle cx="70" cy="70" r={r} className="fill-none stroke-muted" strokeWidth="10" />
          <circle
            cx="70" cy="70" r={r}
            className="fill-none stroke-[hsl(var(--accent))] transition-[stroke-dashoffset] duration-1000 ease-linear"
            strokeWidth="10" strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={c * (1 - pct)}
          />
        </svg>
        <div className="text-center">
          <p className="text-3xl font-bold tabular-nums">{mm}:{ss}</p>
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground">descanso</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => { setLeft(total); setRunning(true); done.current = false; }}>
          <RotateCcw className="h-3.5 w-3.5" />
        </Button>
        <Button size="sm" variant={running ? "outline" : "default"} onClick={() => setRunning((r) => !r)}>
          {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </Button>
        <div className="flex gap-1">
          {[30, 60, 90, 120].map((s) => (
            <Button key={s} size="sm" variant="ghost" className="h-8 px-2 text-xs" onClick={() => { setTotal(s); setLeft(s); setRunning(true); done.current = false; }}>
              {s}s
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}
