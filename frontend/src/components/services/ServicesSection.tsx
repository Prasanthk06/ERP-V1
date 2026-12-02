import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Info } from 'lucide-react';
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
    queryFn: () => customerService.getServices(),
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
    toast.info(`Please submit a custom scope enquiry for ${service.name}.`);
    const contactEl = document.getElementById('contact');
    if (contactEl) {
      contactEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const hasPlaceholders = services.some((s) => s.isPlaceholder);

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

        {hasPlaceholders && (
          <div className="services-reveal mt-8 flex items-start gap-3 rounded-2xl border border-[#DCE5F0] bg-white/80 px-4 py-3 text-xs text-[#14243B]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2855FF]" aria-hidden="true" />
            <p>
              <strong>Development Placeholder Catalog:</strong> Service titles, indicative fees,
              and timelines shown below are configurable placeholders awaiting final Lin and S
              Corporation commercial sign-off and backend API synchronization.
            </p>
          </div>
        )}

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
