import { useCallback, useRef } from 'react';
import { useMotionValue, useSpring, useTransform } from 'motion/react';

export function useCardPerspective(enabled: boolean, maxTiltDeg = 4) {
  const cardRef = useRef<HTMLDivElement>(null);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);

  const springConfig = { stiffness: 180, damping: 24, mass: 0.6 };
  const smoothX = useSpring(rawX, springConfig);
  const smoothY = useSpring(rawY, springConfig);

  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-maxTiltDeg, maxTiltDeg]);
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [maxTiltDeg, -maxTiltDeg]);
  const visualShiftX = useTransform(smoothX, [-0.5, 0.5], [-8, 8]);
  const visualShiftY = useTransform(smoothY, [-0.5, 0.5], [-6, 6]);
  const highlightX = useTransform(smoothX, [-0.5, 0.5], ['20%', '80%']);
  const highlightY = useTransform(smoothY, [-0.5, 0.5], ['18%', '68%']);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!enabled || !cardRef.current) return;
      const rect = cardRef.current.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      rawX.set((e.clientX - rect.left) / rect.width - 0.5);
      rawY.set((e.clientY - rect.top) / rect.height - 0.5);
    },
    [enabled, rawX, rawY]
  );

  const handleMouseLeave = useCallback(() => {
    rawX.set(0);
    rawY.set(0);
  }, [rawX, rawY]);

  return {
    cardRef,
    rotateX,
    rotateY,
    visualShiftX,
    visualShiftY,
    highlightX,
    highlightY,
    handleMouseMove,
    handleMouseLeave,
  };
}
