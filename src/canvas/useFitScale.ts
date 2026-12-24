import { useEffect, useState, type RefObject } from "react";

/** Leaves room for handles and the zoom control, less on small screens. */
const paddingFor = (width: number): number => (width < 520 ? 20 : 48);
const MIN_SCALE = 0.05;
const MAX_SCALE = 2;

export function useFitScale(
  containerRef: RefObject<HTMLDivElement | null>,
  docWidth: number,
  docHeight: number,
): number {
  const [scale, setScale] = useState(0.5);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const compute = (): void => {
      const padding = paddingFor(element.clientWidth) * 2;
      const availableWidth = element.clientWidth - padding;
      const availableHeight = element.clientHeight - padding;
      if (availableWidth <= 0 || availableHeight <= 0) return;
      const next = Math.min(
        availableWidth / docWidth,
        availableHeight / docHeight,
      );
      setScale(Math.min(MAX_SCALE, Math.max(MIN_SCALE, next)));
    };

    compute();
    const observer = new ResizeObserver(compute);
    observer.observe(element);
    return () => observer.disconnect();
  }, [containerRef, docWidth, docHeight]);

  return scale;
}
