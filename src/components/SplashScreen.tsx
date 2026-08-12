import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import wordmarkAsset from "@/assets/dailyq-wordmark-dark.png.asset.json";

const VISIBLE_MS = 1800;

export function SplashScreen() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setShow(true);
    const t = setTimeout(() => setShow(false), VISIBLE_MS);
    return () => clearTimeout(t);
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          onClick={() => setShow(false)}
          className="fixed inset-0 z-[9999] overflow-hidden"
          style={{
            background:
              "linear-gradient(180deg, #f6efe3 0%, #fbf6ec 55%, #ffffff 100%)",
            paddingTop: "env(safe-area-inset-top)",
            paddingBottom: "env(safe-area-inset-bottom)",
          }}
          aria-hidden="true"
        >
          <div className="relative z-10 flex h-full flex-col items-center justify-center px-8 text-center">
            <motion.img
              src={wordmarkAsset.url}
              alt="DAILYQ"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8, ease: "easeOut", delay: 0.1 }}
              className="w-[78%] max-w-md select-none"
              draggable={false}
            />
          </div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.4 }}
            className="absolute inset-x-0 bottom-10 z-10 flex justify-center gap-1.5"
          >
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="h-1.5 w-1.5 rounded-full bg-neutral-900/70"
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{
                  duration: 1.2,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: i * 0.18,
                }}
              />
            ))}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}