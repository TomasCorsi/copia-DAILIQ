import { type ReactNode } from "react";

/**
 * Pass-through wrapper. Sin animación de entrada/salida — cualquier
 * transición visible se siente como un flash en cambios de ruta rápidos.
 * Mantengo el componente para no tocar el resto de la app.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return <>{children}</>;
}