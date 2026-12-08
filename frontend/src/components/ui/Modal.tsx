import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';
import { cn } from '@/utils/cn';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  contentClassName?: string;
  size?: 'md' | 'lg' | 'xl';
  variant?: 'modal' | 'drawer' | 'fullscreen';
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  description,
  children,
  contentClassName,
  size = 'lg',
  variant = 'modal',
}) => {
  const reducedMotion = useReducedMotionPreference();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const sizeMap: Record<NonNullable<ModalProps['size']>, string> = {
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  if (variant === 'drawer') {
    return (
      <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
        <motion.div
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 bg-navy-950/50 backdrop-blur-[1px]"
          onClick={onClose}
          aria-hidden="true"
        />
        <motion.div
          initial={reducedMotion ? false : { x: 32, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className={cn(
            'relative z-10 flex h-full w-full flex-col bg-white shadow-elevated border-l border-slate-200',
            size === 'xl' ? 'max-w-2xl' : 'max-w-xl'
          )}
        >
          <div className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
            <div>
              <h2 className="break-all text-lg font-bold text-navy-900">{title}</h2>
              {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="rounded-sm p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className={cn('flex-1 overflow-y-auto px-6 py-6', contentClassName)}>{children}</div>
        </motion.div>
      </div>
    );
  }

  return createPortal((
    <div
      className={cn('fixed inset-0 z-50 flex items-center justify-center', variant !== 'fullscreen' && 'p-4')}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <motion.div
        initial={reducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.18 }}
        className="fixed inset-0 bg-navy-950/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <motion.div
        initial={reducedMotion ? false : { scale: 0.98, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          'relative z-10 flex w-full flex-col bg-white',
          variant === 'fullscreen' ? 'h-[100dvh]' : cn('max-h-[90vh] rounded-sm border border-slate-200 shadow-elevated', sizeMap[size])
        )}
      >
        <div className={cn(
          'flex items-start justify-between border-b border-slate-200',
          variant === 'fullscreen' ? 'px-5 py-3' : 'px-6 py-5'
        )}>
          <div>
            <h2 className="break-all text-lg font-bold text-navy-900">{title}</h2>
            {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-sm p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className={cn('flex-1 overflow-y-auto px-6 py-6', contentClassName)}>{children}</div>
      </motion.div>
    </div>
  ), document.body);
};
