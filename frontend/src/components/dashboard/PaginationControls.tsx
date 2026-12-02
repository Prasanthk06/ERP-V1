import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { PaginationMeta } from '@/types/api.types';

interface PaginationControlsProps {
  meta: PaginationMeta;
  onPageChange: (nextPage: number) => void;
}

export const PaginationControls: React.FC<PaginationControlsProps> = ({ meta, onPageChange }) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
      <span>
        Page <strong className="text-navy-900">{meta.page}</strong> of{' '}
        <strong className="text-navy-900">{meta.totalPages}</strong> ({meta.totalItems} records)
      </span>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Previous
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPageChange(meta.page + 1)}
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
};
