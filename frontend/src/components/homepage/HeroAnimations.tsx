import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface UseCinematicHeroAnimationsParams {
  heroRef: React.RefObject<HTMLElement>;
  scrollProgressRef: React.MutableRefObject<number>;
  reducedMotion: boolean;
}

/**
 * 6-stage GSAP entrance sequence (~2.0s total) + ScrollTrigger parallax transitions.
 * Preserves full browser scroll control with zero scroll hijacking.
 */
export function useHeroAnimations({
  heroRef,
  scrollProgressRef,
  reducedMotion,
}: UseCinematicHeroAnimationsParams) {
  useEffect(() => {
    if (reducedMotion || !heroRef.current) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

      // Stage 1: Dark background & WebGL stage
      tl.fromTo(
        '.hero-webgl-wrapper',
        { opacity: 0 },
        { opacity: 1, duration: 0.55 }
      )
        // Stage 2: Architectural grid lines
        .fromTo(
          '.hero-grid-h',
          { scaleX: 0, opacity: 0 },
          { scaleX: 1, opacity: 1, duration: 0.55, stagger: 0.08, clearProps: 'transform' },
          0.15
        )
        .fromTo(
          '.hero-grid-v',
          { scaleY: 0, opacity: 0 },
          { scaleY: 1, opacity: 1, duration: 0.55, stagger: 0.08, clearProps: 'transform' },
          0.2
        )
        // Stage 4: Oversized asymmetrical headline lines
        .fromTo(
          '.hero-line-1',
          { yPercent: 105, opacity: 0 },
          { yPercent: 0, opacity: 1, duration: 0.85, ease: 'expo.out', clearProps: 'transform' },
          0.45
        )
        .fromTo(
          '.hero-line-2',
          { yPercent: 105, opacity: 0 },
          { yPercent: 0, opacity: 1, duration: 0.85, ease: 'expo.out', clearProps: 'transform' },
          0.62
        )
        // Stage 5: Smooth opacity reveal on WebGL stage (3D scale intro handled inside R3F loop)
        .fromTo(
          '.hero-webgl-wrapper',
          { opacity: 0.35 },
          { opacity: 1, duration: 0.9, ease: 'power2.out' },
          0.35
        )
        // Stage 6: Supporting editorial label, company info, and scroll indicator
        .fromTo(
          ['.hero-editorial-label', '.hero-company-info', '.hero-scroll-indicator'],
          { y: 12, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.6, stagger: 0.1, clearProps: 'transform' },
          0.95
        );

      // Scroll-linked transitions
      ScrollTrigger.create({
        trigger: heroRef.current,
        start: 'top top',
        end: 'bottom top',
        scrub: true,
        onUpdate: (self) => {
          scrollProgressRef.current = self.progress;
        },
      });

      gsap.to('.hero-line-1', {
        x: -60,
        ease: 'none',
        scrollTrigger: {
          trigger: heroRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });

      gsap.to('.hero-line-2', {
        x: 45,
        ease: 'none',
        scrollTrigger: {
          trigger: heroRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });

      gsap.to(['.hero-arch-grid', '.hero-scroll-fade'], {
        opacity: 0,
        ease: 'none',
        scrollTrigger: {
          trigger: heroRef.current,
          start: '5% top',
          end: '60% top',
          scrub: true,
        },
      });
    }, heroRef);

    return () => ctx.revert();
  }, [heroRef, scrollProgressRef, reducedMotion]);
}
