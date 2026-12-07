import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, Check, Clock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ServiceCardVisual } from '@/components/services/ServiceCardVisual';
import { useCardPerspective } from '@/hooks/useCardPerspective';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { formatCurrency } from '@/utils/formatters';
import { cn } from '@/utils/cn';
import type { CorporateService } from '@/types/domain.types';

interface PerspectiveServiceCardProps {
  service: CorporateService;
  serviceIndex: number;
  offset: number;
  spreadX: number;
  dragDeltaX: number;
  webglActive?: boolean;
  onSelect: () => void;
  onViewDetails: (service: CorporateService) => void;
  onPurchase: (service: CorporateService) => void;
  onRequestQuote: (service: CorporateService) => void;
}

export const PerspectiveServiceCard: React.FC<PerspectiveServiceCardProps> = ({
  service,
  serviceIndex,
  offset,
  spreadX,
  dragDeltaX,
  webglActive = false,
  onSelect,
  onViewDetails,
  onPurchase,
  onRequestQuote,
}) => {
  const isActive = offset === 0;
  const absOffset = Math.abs(offset);
  const sign = offset < 0 ? -1 : 1;
  const reducedMotion = useReducedMotion();

  const {
    cardRef,
    rotateX,
    rotateY,
    visualShiftX,
    visualShiftY,
    handleMouseMove,
    handleMouseLeave,
  } = useCardPerspective(isActive && !reducedMotion, 4);

  // Compute 3D Coverflow spatial arc & depth placement
  let translateX = 0;
  let translateZ = 110;
  let cardRotateY = 0;
  let scale = 1;
  let opacity = 1;
  let zIndex = 30;

  if (absOffset === 0) {
    translateX = dragDeltaX * 0.45;
    translateZ = 110;
    cardRotateY = 0;
    scale = 1;
    opacity = 1;
    zIndex = 30;
  } else if (absOffset === 1) {
    translateX = sign * spreadX * 0.96 + dragDeltaX * 0.32;
    translateZ = -140;
    cardRotateY = -sign * 42;
    scale = 0.84;
    opacity = 0.92;
    zIndex = 20;
  } else if (absOffset === 2) {
    translateX = sign * (spreadX * 1.56) + dragDeltaX * 0.2;
    translateZ = -330;
    cardRotateY = -sign * 56;
    scale = 0.68;
    opacity = 0.56;
    zIndex = 10;
  } else {
    translateX = sign * (spreadX * 1.8);
    translateZ = -490;
    cardRotateY = -sign * 64;
    scale = 0.48;
    opacity = 0;
    zIndex = 0;
  }

  const isQuoteOnly = service.pricing.amount === null;
  const formattedNumber = String(serviceIndex + 1).padStart(2, '0');

  return (
    <motion.div
      aria-hidden={!isActive}
      initial={false}
      animate={{
        x: translateX,
        z: translateZ,
        rotateY: cardRotateY,
        scale,
        opacity,
      }}
      transition={
        reducedMotion
          ? { duration: 0.01 }
          : {
              duration: dragDeltaX !== 0 ? 0.12 : 0.85,
              ease: [0.22, 1, 0.36, 1],
            }
      }
      style={{ zIndex }}
      onClick={!isActive && opacity > 0 ? onSelect : undefined}
      className={cn(
        'absolute left-1/2 top-1/2 -ml-[145px] -mt-[234px] w-[290px] sm:-ml-[174px] sm:-mt-[248px] sm:w-[348px] lg:-ml-[186px] lg:-mt-[248px] lg:w-[372px]',
        !isActive && opacity > 0 && 'cursor-pointer',
        opacity === 0 && 'pointer-events-none'
      )}
    >
      <motion.article
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={
          isActive && !reducedMotion
            ? {
                rotateX,
                rotateY,
                transformPerspective: 1400,
              }
            : undefined
        }
        className={cn(
          'perspective-service-card relative flex h-[468px] flex-col justify-between overflow-hidden rounded-[24px] border border-[#E5E7EB] bg-white p-5 sm:h-[496px] sm:p-6',
          !isActive && 'perspective-service-card--inactive'
        )}
      >
        {/* Realistic directional Coverflow shading sheen on angled side cards */}
        {!isActive && (
          <div
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute inset-0 z-10 rounded-[28px]',
              offset < 0
                ? 'bg-gradient-to-l from-slate-900/[0.08] via-slate-900/[0.02] to-transparent'
                : 'bg-gradient-to-r from-slate-900/[0.08] via-slate-900/[0.02] to-transparent'
            )}
          />
        )}

        {/* Top Row: Category + Reference Number + Directional Arrow */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#F0F2F5] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#14243B]">
              {service.category}
            </span>
            <span className="font-mono text-[11px] font-medium text-[#6B7280]">
              {formattedNumber}
            </span>
          </div>

          <button
            type="button"
            tabIndex={isActive ? 0 : -1}
            aria-label={`Inspect ${service.name} details`}
            onClick={(e) => {
              e.stopPropagation();
              if (isActive) onViewDetails(service);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] text-[#14243B] transition-colors hover:border-[#14243B] hover:bg-[#14243B] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2855FF]"
          >
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Center Studio Visual Area */}
        <motion.div
          style={
            isActive && !reducedMotion && !webglActive
              ? { x: visualShiftX, y: visualShiftY }
              : undefined
          }
          className="mt-2.5 mb-2 shrink-0"
        >
          <ServiceCardVisual
            serviceId={service.id}
            iconName={service.iconName}
            serviceName={service.name}
            webglActive={webglActive}
          />
        </motion.div>

        {/* Content Area: Title, Full Description, Key Deliverables, Pricing & Timeline */}
        <div className="space-y-2">
          <div>
            <h3 className="font-display text-lg font-bold tracking-tight text-[#111827] sm:text-xl">
              {service.name}
            </h3>
            <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#4B5563] sm:text-xs">
              {service.shortDescription}
            </p>
          </div>

          {service.keyFeatures.length > 0 && (
            <ul className="space-y-1 rounded-xl bg-[#F8FAFC] px-3 py-2 ring-1 ring-[#E5E7EB]/80">
              {service.keyFeatures.slice(0, 3).map((feature) => (
                <li
                  key={feature}
                  className="flex items-start gap-1.5 text-[11px] leading-snug text-[#1F2937]"
                >
                  <Check
                    className="mt-0.5 h-3 w-3 shrink-0 text-[#2855FF]"
                    aria-hidden="true"
                  />
                  <span className="truncate">{feature}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-end justify-between border-t border-[#E5E7EB] pt-2.5">
            <div>
              <p className="font-display text-sm font-bold text-[#14243B] tabular-nums sm:text-base">
                {isQuoteOnly
                  ? service.isPlaceholder
                    ? 'Custom Scope Quote'
                    : 'Zero Upfront Fee'
                  : formatCurrency(service.pricing.amount, service.pricing.currency)}
              </p>
              <p className="text-[10px] text-[#6B7280]">{service.pricing.billingLabel}</p>
            </div>
            <div className="flex items-center gap-1 text-right text-[10px] font-medium text-[#6B7280]">
              <Clock className="h-3 w-3 shrink-0 text-[#2855FF]" aria-hidden="true" />
              <span>{service.estimatedTimeline}</span>
            </div>
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            tabIndex={isActive ? 0 : -1}
            className="rounded-full border-[#E5E7EB] text-[#14243B] hover:border-[#14243B]"
            onClick={(e) => {
              e.stopPropagation();
              if (isActive) onViewDetails(service);
            }}
          >
            View Details
          </Button>

          {isQuoteOnly ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              tabIndex={isActive ? 0 : -1}
              className="rounded-full bg-[#14243B] hover:bg-[#1f3557]"
              onClick={(e) => {
                e.stopPropagation();
                if (isActive) onRequestQuote(service);
              }}
            >
              Request {!service.isPlaceholder ? 'Support' : 'Quote'}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="sm"
              tabIndex={isActive ? 0 : -1}
              className="rounded-full bg-[#14243B] hover:bg-[#1f3557]"
              onClick={(e) => {
                e.stopPropagation();
                if (isActive) onPurchase(service);
              }}
            >
              Purchase Service
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          )}
        </div>
      </motion.article>
    </motion.div>
  );
};
