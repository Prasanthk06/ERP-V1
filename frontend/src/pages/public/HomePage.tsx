import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CinematicHomepage } from '@/components/homepage/CinematicHomepage';
import { Footer } from '@/components/layout/Footer';
import { AboutSection } from '@/components/website/AboutSection';
import { ServicesSection } from '@/components/services/ServicesSection';
import { WhyChooseUsSection } from '@/components/website/WhyChooseUsSection';
import { HowItWorksSection } from '@/components/website/HowItWorksSection';
import { TestimonialsSection } from '@/components/website/TestimonialsSection';
import { FaqSection } from '@/components/website/FaqSection';
import { ContactSection } from '@/components/website/ContactSection';
import { useScrollSpy } from '@/hooks/useScrollSpy';
import { customerService } from '@/services/customer.service';
import { APPROVED_TESTIMONIALS } from '@/mocks/crm.mock';

const SECTION_IDS = ['home', 'about', 'services', 'how-it-works', 'faq', 'contact'];

export const HomePage: React.FC = () => {
  const location = useLocation();
  useScrollSpy(SECTION_IDS);

  const { data: services = [] } = useQuery({
    queryKey: ['public-services'],
    queryFn: () => customerService.getPublicServices(),
  });

  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.replace('#', '');
    const target = document.getElementById(id);
    if (target) {
      setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    }
  }, [location.hash]);

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <main id="main-content" className="flex-1">
        <CinematicHomepage />
        <AboutSection />
        <ServicesSection />
        <WhyChooseUsSection />
        <HowItWorksSection />
        <TestimonialsSection testimonials={APPROVED_TESTIMONIALS} />
        <FaqSection />
        <ContactSection services={services} />
      </main>
      <Footer services={services} />
    </div>
  );
};
