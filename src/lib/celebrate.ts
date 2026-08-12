import confetti from "canvas-confetti";
import { toast } from "sonner";

export function celebrate(unlocks: { unlocked?: { name: string; level: number; xp: number }[]; xpGained?: number } | undefined | null) {
  if (!unlocks) return;
  const { unlocked = [], xpGained = 0 } = unlocks;
  if (unlocked.length > 0) {
    confetti({ particleCount: 120, spread: 80, origin: { y: 0.7 } });
    unlocked.forEach((u) => toast.success(`🏆 ${u.name} · Nivel ${u.level}`, { description: u.xp ? `+${u.xp} XP` : undefined }));
  } else if (xpGained > 0) {
    toast(`+${xpGained} XP`, { duration: 1500 });
  }
}