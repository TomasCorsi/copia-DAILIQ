import { useEffect, useState } from "react";
import { onlineManager, useIsMutating } from "@tanstack/react-query";
import { WifiOff, CloudUpload } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

export function OfflineBadge() {
  const [online, setOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const pending = useIsMutating();

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  // Mantener react-query alineado con el estado real de red.
  useEffect(() => {
    onlineManager.setOnline(online);
  }, [online]);

  const show = !online || (online && pending > 0);
  if (!show) return null;

  const label = !online
    ? "Sin conexión — los cambios se guardan localmente"
    : `Sincronizando ${pending} ${pending === 1 ? "cambio" : "cambios"}…`;

  return (
    <AnimatePresence>
      <motion.div
        key={online ? "syncing" : "offline"}
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -20, opacity: 0 }}
        className="fixed left-1/2 top-[max(0.5rem,env(safe-area-inset-top))] z-50 -translate-x-1/2"
        role="status"
        aria-live="polite"
      >
        <div className="flex items-center gap-2 rounded-full bg-[var(--ink)] px-3 py-1.5 text-xs font-medium text-background shadow-lg">
          {online ? (
            <CloudUpload className="h-3.5 w-3.5" strokeWidth={2} />
          ) : (
            <WifiOff className="h-3.5 w-3.5" strokeWidth={2} />
          )}
          <span>{label}</span>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}