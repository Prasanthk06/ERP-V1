import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, Clock, Layers, X } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { formatCurrency } from '@/utils/formatters';
import type { CorporateService } from '@/types/domain.types';

interface ServiceDetailsModalProps {
  service: CorporateService | null;
  onClose: () => void;
  onPurchase: (service: CorporateService) => void;
  onRequestQuote: (service: CorporateService) => void;
}

export const ServiceDetailsModal: React.FC<ServiceDetailsModalProps> = ({
  service,
  onClose,
  onPurchase,
  onRequestQuote,
}) => {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!service) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => closeBtnRef.current?.focus(), 40);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [service, onClose]);

  const isQuoteOnly = service?.pricing.amount === null;

  return (
    <AnimatePresence>
      {service && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={service.name}
        >
          <motion.div
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-[#14243B]/35 backdrop-blur-sm"
          />

          <motion.div
            initial={reducedMotion ? false : { opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="service-glass-modal relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[26px]"
          >
            <div className="flex items-start justify-between border-b border-[#E5E7EB] px-6 py-5 sm:px-8">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#2855FF]">
                  {service.category} • {service.id}
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-[#14243B] sm:text-2xl">
                  {service.name}
                </h2>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                aria-label="Close service details"
                className="rounded-full border border-[#E5E7EB] bg-white p-2 text-[#6B7280] transition-colors hover:border-[#14243B] hover:text-[#14243B]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6 sm:px-8">
              {service.isPlaceholder && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950">
                  <Badge variant="warning" className="mb-1.5">
                    Development Placeholder
                  </Badge>
                  <p>
                    Service scope, indicative pricing, and delivery timelines are configurable
                    placeholders awaiting final Lin and S Corporation commercial approval.
                  </p>
                </div>
              )}

              <p className="text-sm leading-relaxed text-[#6B7280]">
                {service.detailedDescription}
              </p>

              <div className="grid gap-4 rounded-2xl border border-[#E5E7EB] bg-[#F5F5F7] p-5 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    {isQuoteOnly ? 'Pricing Model' : 'Indicative Pricing'}
                  </p>
                  <p className="mt-1 font-display text-xl font-bold text-[#14243B] tabular-nums">
                    {isQuoteOnly
                      ? service.isPlaceholder
                        ? 'Custom Scope Quote'
                        : 'Zero Upfront Fee'
                      : formatCurrency(service.pricing.amount, service.pricing.currency)}
                  </p>
                  <p className="text-xs text-[#6B7280]">{service.pricing.billingLabel}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                    Estimated Delivery Timeline
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 font-display text-sm font-bold text-[#14243B]">
                    <Clock className="h-4 w-4 text-[#2855FF]" aria-hidden="true" />
                    {service.estimatedTimeline}
                  </p>
                  <p className="mt-1 text-xs text-[#6B7280]">
                    Confirmed after five-question onboarding
                  </p>
                </div>
              </div>

              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#14243B]">
                    <Layers className="h-4 w-4 text-[#2855FF]" aria-hidden="true" />
                    Key Service Capabilities
                  </h3>
                  <ul className="mt-3 space-y-2">
                    {service.keyFeatures.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-xs text-[#111827]">
                        <Check
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2855FF]"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="font-display text-sm font-bold text-[#14243B]">
                    Service Inclusions
                  </h3>
                  <ul className="mt-3 space-y-2">
                    {service.inclusions.map((inc) => (
                      <li key={inc} className="flex items-start gap-2.5 text-xs text-[#111827]">
                        <Check
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14243B]"
                          aria-hidden="true"
                        />
                        <span>{inc}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-[#E5E7EB] bg-[#F5F5F7]/70 px-6 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-8">
              <Button type="button" variant="outline" onClick={onClose} className="rounded-full">
                Close
              </Button>
              {isQuoteOnly ? (
                <Button
                  type="button"
                  className="rounded-full bg-[#14243B] hover:bg-[#1e3556]"
                  onClick={() => {
                    onClose();
                    onRequestQuote(service);
                  }}
                >
                  {!service.isPlaceholder ? 'Start Support Intake' : 'Request Quotation'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  type="button"
                  className="rounded-full bg-[#14243B] hover:bg-[#1e3556]"
                  onClick={() => {
                    onClose();
                    onPurchase(service);
                  }}
                >
                  Purchase Service
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
