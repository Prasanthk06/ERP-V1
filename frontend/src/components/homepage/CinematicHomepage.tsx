import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Lenis from 'lenis';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { HeroNavbar } from '@/components/homepage/HeroNavbar';
import { NavigationOverlay } from '@/components/homepage/NavigationOverlay';
import { HeroSection } from '@/components/homepage/HeroSection';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export const CinematicHomepage: React.FC = () => {
  const navigate = useNavigate();
  const lenisRef = useRef<Lenis | null>(null);
  const reducedMotion = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);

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

  const scrollToSection = useCallback((sectionId: string) => {
    const target = document.getElementById(sectionId);
    if (!target) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { offset: 0 });
    } else {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    window.history.replaceState(null, '', sectionId === 'home' ? '/' : `/#${sectionId}`);
  }, []);

  return (
    <>
      <HeroNavbar
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen((prev) => !prev)}
        onLetsTalk={() => navigate('/chat')}
        onNavigateHome={() => scrollToSection('home')}
      />
      <NavigationOverlay
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onNavigateSection={scrollToSection}
      />
      <HeroSection onScrollToNextSection={() => scrollToSection('about')} />
    </>
  );
};
