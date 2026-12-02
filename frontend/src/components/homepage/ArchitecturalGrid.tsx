import React from 'react';

/**
 * Architectural 1px grid overlay matching the Skyzen reference:
 * Vertical lines at 5% from left & right; horizontal lines at 28%, 46%, and 80% height.
 */
export const ArchitecturalGrid: React.FC = () => {
  return (
    <div
      className="hero-arch-grid pointer-events-none absolute inset-0 z-[2] overflow-hidden"
      aria-hidden="true"
    >
      {/* Vertical architectural rails at 5% inset */}
      <div className="hero-grid-v origin-top absolute inset-y-0 left-[5%] w-px bg-white/[0.08]" />
      <div className="hero-grid-v origin-top absolute inset-y-0 right-[5%] w-px bg-white/[0.08]" />

      {/* Horizontal architectural guides at 28%, 46%, and 80% */}
      <div className="hero-grid-h origin-left absolute inset-x-0 top-[28%] h-px bg-white/[0.08]" />
      <div className="hero-grid-h origin-left absolute inset-x-0 top-[46%] h-px bg-white/[0.08]" />
      <div className="hero-grid-h origin-left absolute inset-x-0 top-[80%] h-px bg-white/[0.08]" />
    </div>
  );
};
