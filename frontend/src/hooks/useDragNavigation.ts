import { useRef, useState } from 'react';

interface UseDragNavigationOptions {
  enabled: boolean;
  thresholdPx?: number;
  onNext: () => void;
  onPrev: () => void;
}

export function useDragNavigation({
  enabled,
  thresholdPx = 48,
  onNext,
  onPrev,
}: UseDragNavigationOptions) {
  const startX = useRef<number | null>(null);
  const startY = useRef<number | null>(null);
  const [dragDeltaX, setDragDeltaX] = useState(0);
  const isDraggingRef = useRef(false);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enabled) return;
    // Ignore drags starting directly on interactive buttons/links
    if ((e.target as HTMLElement).closest('button, a')) return;
    startX.current = e.clientX;
    startY.current = e.clientY;
    isDraggingRef.current = true;
    setDragDeltaX(0);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enabled || !isDraggingRef.current || startX.current === null || startY.current === null) {
      return;
    }
    const dx = e.clientX - startX.current;
    const dy = e.clientY - startY.current;
    // Allow natural vertical page scrolling if gesture is mostly vertical
    if (Math.abs(dy) > Math.abs(dx) * 1.25 && Math.abs(dx) < 18) {
      return;
    }
    setDragDeltaX(Math.max(-140, Math.min(140, dx)));
  };

  const finishDrag = () => {
    if (!isDraggingRef.current) return;
    if (dragDeltaX <= -thresholdPx) {
      onNext();
    } else if (dragDeltaX >= thresholdPx) {
      onPrev();
    }
    isDraggingRef.current = false;
    startX.current = null;
    startY.current = null;
    setDragDeltaX(0);
  };

  return {
    dragDeltaX,
    dragHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finishDrag,
      onPointerCancel: finishDrag,
      onPointerLeave: finishDrag,
    },
  };
}
