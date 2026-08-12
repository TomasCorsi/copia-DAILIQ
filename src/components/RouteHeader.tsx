import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

type Meta = { title?: string; back?: string; eyebrow?: string };

const ROUTE_META: { match: RegExp; meta: Meta }[] = [
  { match: /^\/sesion\//, meta: { title: "Sesión", back: "/ejercicio", eyebrow: "Entrenamiento" } },
  { match: /^\/habitos$/, meta: { title: "Hábitos", eyebrow: "No rompas la cadena" } },
  { match: /^\/metas$/, meta: { title: "Metas", eyebrow: "Sueños activos" } },
  { match: /^\/calendario$/, meta: { title: "Calendario", eyebrow: "Tu agenda" } },
  { match: /^\/ministerio$/, meta: { title: "Ministerio", eyebrow: "Servicio" } },
  { match: /^\/logros$/, meta: { title: "Logros", eyebrow: "Progreso" } },
  { match: /^\/ejercicio$/, meta: { title: "Ejercicio", eyebrow: "Tu cuerpo" } },
  { match: /^\/ajustes$/, meta: { title: "Ajustes" } },
  { match: /^\/pareja(\/.*)?$/, meta: { title: "Pareja", eyebrow: "Compartido" } },
];

function metaFor(pathname: string): Meta {
  return ROUTE_META.find((r) => r.match.test(pathname))?.meta ?? {};
}

export function RouteHeader({
  left,
  right,
  className,
}: {
  left?: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const meta = metaFor(pathname);
  const isRoot = pathname === "/" || pathname === "/dashboard";
  const showBack = !isRoot && !!meta.back;

  return (
    <header
      className={cn(
        "sticky top-0 z-20 flex items-center justify-between gap-2 bg-background/80 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur md:hidden",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        {showBack ? (
          <button
            type="button"
            onClick={() => navigate({ to: meta.back ?? "/" })}
            aria-label="Volver"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-card text-foreground blob-shadow"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={2} />
          </button>
        ) : (
          left
        )}
        <div className="min-w-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
            >
              {meta.eyebrow && (
                <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  {meta.eyebrow}
                </p>
              )}
              <p className="truncate font-display text-base leading-none text-foreground">
                {meta.title ?? "Nuestro"}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">{right}</div>
    </header>
  );
}

export { Link as RouteLink };