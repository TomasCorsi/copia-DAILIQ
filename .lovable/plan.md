# Plan de Auditoría y Mejoras de DAILYQ

DAILYQ es una aplicación de gestión de vida (hábitos, metas, economía, ministerio, calendario) construida con TanStack Start, Supabase y una estética minimalista basada en "blobs".

## Hallazgos de la Auditoría

### 1. Rendimiento y Carga (Dashboard)
- **Carga de Datos:** El `dashboard.tsx` carga 8 fuentes de datos en paralelo. Aunque eficiente, satura las conexiones iniciales.
- **Resumen Diario:** Se ha implementado recientemente `TodaySummary.tsx`, pero los cálculos de "gasto vs promedio" se hacen en el cliente cada vez, lo que podría optimizarse.
- **Puntaje de Vida:** La fórmula es estática en el cliente. Si se añaden nuevas áreas, el cálculo se vuelve complejo de mantener.

### 2. Economía y Finanzas
- **Cálculos:** Las transacciones se filtran y suman en el cliente mediante `useMemo`. Para usuarios con cientos de transacciones, esto impactará el scroll.
- **Materialización de Recurrentes:** Se ejecuta en el cliente vía `useEffect` cada vez que se cambia de mes. Si el servidor falla o el cliente cierra la app rápido, pueden quedar huecos.
- **Categorías:** No hay un sistema de "Presupuesto vs Real" visualmente impactante, aunque la pestaña existe.

### 3. Notificaciones Push (El punto crítico)
- **Flujo de Diagnóstico:** Muy robusto. El uso de `push_delivery_log` y el panel de ajustes técnico fue clave para resolver los problemas en iOS.
- **Crons:** Los crons de recordatorios consultan la base de datos cada minuto. El cambio a tamaño **Nano** de Lovable Cloud requiere vigilar que estos procesos no saturen la CPU.
- **Optimización de SQL:** `send-event-reminders.ts` realiza llamadas RPC en bucle para buscar parejas. Esto debe optimizarse a una sola consulta `IN`.

### 4. UX y UI
- **Consistencia:** Se respeta muy bien el estilo "blob" y la paleta de colores semánticos.
- **Navegación:** El `CommandPalette` (⌘K) es una gran adición, pero necesita indexar también los eventos del calendario y discípulos del ministerio.

## Próximos Pasos (Implementación)

### Fase 1: Optimización de Backend (Crons)
- Refactorizar `send-event-reminders.ts` para evitar el "N+1" al buscar parejas de los dueños de eventos.
- Ajustar la frecuencia de crons de 1m a 2m o 5m si el gasto de créditos sigue siendo una preocupación (aunque en Nano el costo es fijo).

### Fase 2: Mejoras en Economía
- Implementar barras de progreso visuales en la pestaña "Presupuestos" para ver cuánto queda de cada categoría en tiempo real.
- Añadir un "Quick Add" de gastos en el Dashboard que use las categorías más frecuentes del usuario.

### Fase 3: Ministerio y Calendario
- Integrar la búsqueda de discípulos en el ⌘K.
- Permitir ver el checklist de un evento directamente desde la vista de "Mes" al hacer click en el día (popover).

### Fase 4: Gamificación
- Mover el cálculo del "Life Score" a un helper compartido o función de servidor para que sea consistente en toda la app.

## Detalles Técnicos
- **TanStack Start:** Uso de `createServerFn` para lógica pesada.
- **Supabase:** RLS activado y optimización de índices para las consultas frecuentes de los crons.
- **Tailwind v4:** Uso estricto de variables `@theme` para mantener el modo oscuro y temas dinámicos.
