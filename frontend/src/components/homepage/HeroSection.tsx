import React, { Suspense, lazy, useRef } from 'react';
import { ArchitecturalGrid } from '@/components/homepage/ArchitecturalGrid';
import { HeroTypography } from '@/components/homepage/HeroTypography';
import { CompanyInformation } from '@/components/homepage/CompanyInformation';
import { ScrollIndicator } from '@/components/homepage/ScrollIndicator';
import { StaticSculptureFallback } from '@/components/three/StaticSculptureFallback';
import { useHeroAnimations } from '@/components/homepage/HeroAnimations';
import { usePointerPosition } from '@/hooks/usePointerPosition';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import '@/styles/hero.css';
import '@/styles/animations.css';

const HeroScene = lazy(() => import('@/components/three/HeroScene'));

interface HeroSectionProps {
  onScrollToNextSection: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onScrollToNextSection }) => {
  const heroRef = useRef<HTMLElement>(null);
  const pointerRef = usePointerPosition(heroRef);
  const scrollProgressRef = useRef<number>(0);
  const reducedMotion = useReducedMotion();

  useHeroAnimations({
    heroRef,
    scrollProgressRef,
    reducedMotion,
  });

  return (
    <section
      id="home"
      ref={heroRef}
      className="cinematic-hero-root relative flex h-[100svh] min-h-[640px] w-full flex-col justify-between overflow-hidden"
    >
      {/* Background Three.js Curved Glass + Intertwined Metallic Blue Ribbon */}
      <div className="hero-webgl-wrapper absolute inset-0 z-0">
        <Suspense fallback={<StaticSculptureFallback />}>
          <HeroScene pointerRef={pointerRef} scrollProgressRef={scrollProgressRef} />
        </Suspense>
      </div>

      {/* Thin 1px Architectural Grid Lines */}
      <ArchitecturalGrid />

      {/* Top Spacer for Fixed Minimal Navbar */}
      <div className="h-20 shrink-0" aria-hidden="true" />

      {/* Asymmetrical Editorial Content (~35-40% from top on desktop) */}
      <div className="relative z-10 mx-auto my-auto w-full px-4 pt-6 sm:px-[5%] lg:pt-12">
        <HeroTypography />

        {/* Right-side Corporate Information Block on desktop; stacked cleanly below on mobile */}
        <div className="mt-6 lg:absolute lg:right-[8%] lg:top-[10%] lg:mt-0">
          <CompanyInformation />
        </div>
      </div>

      {/* Bottom-Center Minimal Animated Scroll Indicator */}
      <div className="hero-scroll-fade relative z-20 flex justify-center pb-5 sm:pb-7">
        <ScrollIndicator onScrollDown={onScrollToNextSection} />
      </div>
    </section>
  );
};
