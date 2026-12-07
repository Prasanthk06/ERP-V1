import React, { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AboutNavbar } from '@/components/about/AboutNavbar';
import { AboutHero } from '@/components/about/AboutHero';
import { AboutStatementBand } from '@/components/about/AboutStatementBand';
import { AboutScrollStory } from '@/components/about/AboutScrollStory';
import { AboutPillarsGrid } from '@/components/about/AboutPillarsGrid';
import { AboutMilestoneTimeline } from '@/components/about/AboutMilestoneTimeline';
import { AboutLeadershipSection } from '@/components/about/AboutLeadershipSection';
import { useAboutScrollAnimations } from '@/components/about/AboutScrollAnimations';
import { Footer } from '@/components/layout/Footer';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import '@/styles/about.css';

export const AboutPage: React.FC = () => {
  const pageRef = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const reducedMotion = useReducedMotion();

  useAboutScrollAnimations(pageRef, reducedMotion);

  useEffect(() => {
    try {
      window.scrollTo(0, 0);
    } catch {
      // Ignore in non-browser environments
    }
  }, []);

  useEffect(() => {
    if (reducedMotion) return;

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    lenisRef.current = lenis;
    lenis.on('scroll', ScrollTrigger.update);

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    return () => {
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [reducedMotion]);

  const handleScrollToStory = () => {
    const el = document.getElementById('about-operating-story');
    if (!el) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(el, { offset: -64 });
    } else {
      el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  return (
    <div ref={pageRef} className="about-page-root min-h-screen flex flex-col">
      <AboutNavbar />
      <main id="main-content" className="flex-1">
        <AboutHero onScrollToStory={handleScrollToStory} />
        <AboutStatementBand />
        <AboutScrollStory />
        <AboutPillarsGrid />
        <AboutMilestoneTimeline />
        <AboutLeadershipSection />
      </main>
      <Footer imagelessBrand />
    </div>
  );
};
