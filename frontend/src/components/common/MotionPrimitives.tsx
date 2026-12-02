import React from 'react';
import { motion } from 'motion/react';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';

const CORPORATE_EASE = [0.22, 1, 0.36, 1] as const;

interface RevealProps {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}

/**
 * Lightweight GPU-composited scroll reveal (opacity + 12px translateY only).
 * Automatically disables transform animation when prefers-reduced-motion is active.
 */
export const RevealBlock: React.FC<RevealProps> = ({ children, delay = 0, className }) => {
  const reducedMotion = useReducedMotionPreference();

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.45, delay, ease: CORPORATE_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
};
