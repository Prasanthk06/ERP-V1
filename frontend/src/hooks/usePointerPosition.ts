import { useEffect, useRef } from 'react';

export interface PointerState {
  ndcX: number;
  ndcY: number;
  uvX: number;
  uvY: number;
  active: boolean;
  lastMovedAt: number;
}

export function usePointerPosition(containerRef: React.RefObject<HTMLElement>) {
  const pointerRef = useRef<PointerState>({
    ndcX: 0,
    ndcY: 0,
    uvX: 0.5,
    uvY: 0.5,
    active: false,
    lastMovedAt: 0,
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateFromClient = (clientX: number, clientY: number) => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = (clientX - rect.left) / rect.width;
      const ny = (clientY - rect.top) / rect.height;
      pointerRef.current = {
        ndcX: nx * 2 - 1,
        ndcY: -(ny * 2 - 1),
        uvX: Math.min(1, Math.max(0, nx)),
        uvY: Math.min(1, Math.max(0, 1 - ny)),
        active: true,
        lastMovedAt: performance.now(),
      };
    };

    const onMouseMove = (e: MouseEvent) => updateFromClient(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) {
        updateFromClient(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onLeave = () => {
      pointerRef.current.active = false;
    };

    el.addEventListener('mousemove', onMouseMove, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: true });
    el.addEventListener('mouseleave', onLeave, { passive: true });

    return () => {
      el.removeEventListener('mousemove', onMouseMove);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('mouseleave', onLeave);
    };
  }, [containerRef]);

  return pointerRef;
}
