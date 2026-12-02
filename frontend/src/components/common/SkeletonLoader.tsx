import React from 'react';
import { cn } from '@/utils/cn';

interface SkeletonProps {
  className?: string;
}

export const SkeletonBlock: React.FC<SkeletonProps> = ({ className }) => (
  <div className={cn('animate-pulse rounded-sm bg-slate-200/80', className)} aria-hidden="true" />
);

export const TableSkeleton: React.FC<{ rows?: number; cols?: number }> = ({ rows = 5, cols = 5 }) => (
  <div className="space-y-3 rounded-sm border border-slate-200 bg-white p-5" aria-busy="true" aria-label="Loading records">
    <div className="grid gap-4 border-b border-slate-100 pb-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {Array.from({ length: cols }).map((_, i) => (
        <SkeletonBlock key={i} className="h-4 w-3/4" />
      ))}
    </div>
    {Array.from({ length: rows }).map((_, rIdx) => (
      <div
        key={rIdx}
        className="grid gap-4 py-2"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: cols }).map((_, cIdx) => (
          <SkeletonBlock key={cIdx} className="h-4 w-full" />
        ))}
      </div>
    ))}
  </div>
);

export const CardGridSkeleton: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading services">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="rounded-sm border border-slate-200 bg-white p-6 space-y-4">
        <SkeletonBlock className="h-10 w-10" />
        <SkeletonBlock className="h-6 w-2/3" />
        <SkeletonBlock className="h-16 w-full" />
        <SkeletonBlock className="h-4 w-1/2" />
        <div className="flex gap-3 pt-2">
          <SkeletonBlock className="h-10 flex-1" />
          <SkeletonBlock className="h-10 flex-1" />
        </div>
      </div>
    ))}
  </div>
);
