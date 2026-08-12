import { useRef, type ReactNode } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";

/**
 * Lista virtualizada. Solo renderiza los ítems visibles + overscan.
 * - Usa `measureElement` para soportar alturas variables sin que el usuario tenga
 *   que calcularlas; `estimateSize` es solo una pista inicial.
 * - Cae al render normal cuando `items.length <= threshold` para preservar
 *   animaciones de entrada en listas cortas.
 */
export function VirtualList<T>({
  items,
  estimateSize = 96,
  overscan = 6,
  gap = 8,
  threshold = 30,
  getKey,
  renderItem,
  className,
  emptyState,
}: {
  items: T[];
  estimateSize?: number;
  overscan?: number;
  gap?: number;
  threshold?: number;
  getKey: (item: T, index: number) => string | number;
  renderItem: (item: T, index: number) => ReactNode;
  className?: string;
  emptyState?: ReactNode;
}) {
  const parentRef = useRef<HTMLDivElement | null>(null);

  if (items.length === 0) return <>{emptyState ?? null}</>;

  // Listas cortas: render normal, sin virtualización.
  if (items.length <= threshold) {
    return (
      <div className={className} style={{ display: "flex", flexDirection: "column", gap }}>
        {items.map((item, i) => (
          <div key={getKey(item, i)}>{renderItem(item, i)}</div>
        ))}
      </div>
    );
  }

  return <VirtualBody
    items={items}
    estimateSize={estimateSize}
    overscan={overscan}
    gap={gap}
    getKey={getKey}
    renderItem={renderItem}
    className={className}
    parentRef={parentRef}
  />;
}

function VirtualBody<T>({
  items, estimateSize, overscan, gap, getKey, renderItem, className, parentRef,
}: {
  items: T[];
  estimateSize: number;
  overscan: number;
  gap: number;
  getKey: (item: T, index: number) => string | number;
  renderItem: (item: T, index: number) => ReactNode;
  className?: string;
  parentRef: React.MutableRefObject<HTMLDivElement | null>;
}) {
  // Window-scroll virtualizer: la página entera ya es el scroll container,
  // así que usamos window como scroll element para no anidar otro overflow.
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => estimateSize + gap,
    overscan,
    measureElement: (el) => el.getBoundingClientRect().height + gap,
  });

  const virtualItems = virtualizer.getVirtualItems();
  const totalSize = virtualizer.getTotalSize();

  return (
    <div
      ref={parentRef}
      className={className}
      style={{ maxHeight: "70vh", overflow: "auto", contain: "strict" }}
    >
      <div style={{ height: totalSize, width: "100%", position: "relative" }}>
        {virtualItems.map((vi) => {
          const item = items[vi.index];
          return (
            <div
              key={getKey(item, vi.index)}
              data-index={vi.index}
              ref={virtualizer.measureElement}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                transform: `translateY(${vi.start}px)`,
                paddingBottom: gap,
              }}
            >
              {renderItem(item, vi.index)}
            </div>
          );
        })}
      </div>
    </div>
  );
}