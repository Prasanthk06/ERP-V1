import React from 'react';
import type { PointerState } from '@/hooks/usePointerPosition';

interface PointerInteractionProps {
  pointerRef: React.MutableRefObject<PointerState>;
  children: React.ReactNode;
}

/**
 * Coordinates pointer interaction layer without triggering React re-renders.
 */
export const PointerInteraction: React.FC<PointerInteractionProps> = ({
  children,
}) => {
  return <>{children}</>;
};
