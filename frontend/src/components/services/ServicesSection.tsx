import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, Clock, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { customerService } from '@/services/customer.service';
import { ApiClientError } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';
import { CardGridSkeleton } from '@/components/common/SkeletonLoader';
import { EmptyState, ErrorState } from '@/components/common/StateFeedback';
import { ServicesHeading } from '@/components/services/ServicesHeading';
import { ServiceFilters } from '@/components/services/ServiceFilters';
import { ServiceCarousel3D } from '@/components/services/ServiceCarousel3D';
import { CarouselNavigation } from '@/components/services/CarouselNavigation';
import { ServiceDetailsModal } from '@/components/services/ServiceDetailsModal';
import { useServiceCarouselAnimations } from '@/components/services/ServiceCarouselAnimations';
import { useCarousel } from '@/hooks/useCarousel';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { CorporateService } from '@/types/domain.types';
import '@/styles/service-carousel.css';

export const ServicesSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const setSelectedService = useAppStore((s) => s.setSelectedService);

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [modalService, setModalService] = useState<CorporateService | null>(null);

  const {
    data: services = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['public-services'],
    queryFn: () => customerService.getPublicServices(),
  });

  useServiceCarouselAnimations(
    sectionRef,
    reducedMotion,
    !isLoading && !isError && services.length > 0
  );

  const categories = useMemo(() => {
    const unique = Array.from(new Set(services.map((s) => s.category)));
    return ['All', ...unique];
  }, [services]);

  const filteredServices = useMemo(() => {
    if (selectedCategory === 'All') return services;
    return services.filter((s) => s.category === selectedCategory);
  }, [services, selectedCategory]);

  const { activeIndex, goTo, next, prev, reset, getRelativeOffset } = useCarousel({
    totalItems: filteredServices.length,
  });

  const activeService = filteredServices[activeIndex] ?? filteredServices[0] ?? null;

  const handleSelectCategory = (category: string) => {
    setSelectedCategory(category);
    reset();
  };

  const handlePurchase = (service: CorporateService) => {
    if (service.pricing.amount === null) {
      handleRequestQuote(service);
      return;
    }
    setSelectedService(service);
    navigate(`/checkout?serviceId=${encodeURIComponent(service.id)}`);
  };

  const handleRequestQuote = (service: CorporateService) => {
    setSelectedService(service);
    if (!service.isPlaceholder && service.pricing.amount === null) {
      navigate(`/chat?category=${encodeURIComponent(service.category)}`);
      return;
    }
    toast.info(`Please submit a custom scope enquiry for ${service.name}.`);
    const contactEl = document.getElementById('contact');
    if (contactEl) {
      contactEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section
      id="services"
      ref={sectionRef}
      className="border-b border-[#E5E7EB] bg-[#F5F5F7] py-20 lg:py-28 overflow-x-clip"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <ServicesHeading />
          <ServiceFilters
            categories={categories}
            selectedCategory={selectedCategory}
            onSelectCategory={handleSelectCategory}
          />
        </div>

        <div className="mt-10">
          {isLoading ? (
            <CardGridSkeleton count={3} />
          ) : isError ? (
            <ErrorState
              isNetwork={error instanceof ApiClientError && error.isNetworkError}
              description={error instanceof Error ? error.message : undefined}
              onRetry={() => refetch()}
            />
          ) : filteredServices.length === 0 ? (
            <EmptyState
              title="No matching services"
              description="No corporate services are currently published in this category."
              actionLabel="Show All Services"
              onAction={() => handleSelectCategory('All')}
            />
          ) : (
            <>
              <ServiceCarousel3D
                services={filteredServices}
                activeIndex={activeIndex}
                getRelativeOffset={getRelativeOffset}
                onSelectIndex={goTo}
                onNext={next}
                onPrev={prev}
                onViewDetails={setModalService}
                onPurchase={handlePurchase}
                onRequestQuote={handleRequestQuote}
              />

              <CarouselNavigation
                activeIndex={activeIndex}
                total={filteredServices.length}
                serviceNames={filteredServices.map((s) => s.name)}
                onPrev={prev}
                onNext={next}
                onSelectIndex={goTo}
              />

              {activeService && (
                <div
                  aria-label={`${activeService.name} full service specification`}
                  className="mt-10 rounded-[28px] border border-[#E5E7EB] bg-white p-6 shadow-sm sm:p-8 lg:p-10"
                >
                  <div className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-6 lg:flex-row lg:items-center">
                    <div className="max-w-3xl space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="rounded-full bg-[#EEF2FF] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2855FF]">
                          {activeService.category} Specification
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280]">
                          <Clock className="h-3.5 w-3.5 text-[#2855FF]" aria-hidden="true" />
                          {activeService.estimatedTimeline}
                        </span>
                      </div>
                      <p className="font-display text-xl font-bold text-[#14243B] sm:text-2xl">
                        {activeService.name} — Detailed Scope
                      </p>
                      <p className="text-sm leading-relaxed text-[#4B5563]">
                        {activeService.detailedDescription}
                      </p>
                    </div>

                    <div className="shrink-0 rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] px-5 py-4 lg:min-w-[235px]">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                        Billing &amp; Triage Model
                      </p>
                      <p className="mt-1 font-display text-lg font-bold text-[#14243B]">
                        {activeService.pricing.amount === null
                          ? activeService.isPlaceholder
                            ? 'Custom Scope Quote'
                            : 'Zero Upfront Fee'
                          : `$${activeService.pricing.amount.toLocaleString('en-US')} ${activeService.pricing.currency}`}
                      </p>
                      <p className="text-xs text-[#6B7280]">{activeService.pricing.billingLabel}</p>
                    </div>
                  </div>

                  <div className="mt-6 grid gap-6 md:grid-cols-2 lg:gap-10">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#14243B]">
                        Technical Coverage &amp; Diagnostics
                      </p>
                      <ul className="mt-3.5 space-y-2.5">
                        {activeService.keyFeatures.map((item) => (
                          <li
                            key={item}
                            className="flex items-start gap-2.5 text-sm leading-relaxed text-[#1F2937]"
                          >
                            <Check
                              className="mt-1 h-4 w-4 shrink-0 text-[#2855FF]"
                              aria-hidden="true"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#14243B]">
                        Engagement Inclusions &amp; Safeguards
                      </p>
                      <ul className="mt-3.5 space-y-2.5">
                        {activeService.inclusions.map((inc) => (
                          <li
                            key={inc}
                            className="flex items-start gap-2.5 text-sm leading-relaxed text-[#1F2937]"
                          >
                            <ShieldCheck
                              className="mt-1 h-4 w-4 shrink-0 text-[#14243B]"
                              aria-hidden="true"
                            />
                            <span>{inc}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <ServiceDetailsModal
        service={modalService}
        onClose={() => setModalService(null)}
        onPurchase={handlePurchase}
        onRequestQuote={handleRequestQuote}
      />
    </section>
  );
};
