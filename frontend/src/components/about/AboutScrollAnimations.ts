import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * Registers deterministic GSAP ScrollTrigger animations for About Us views:
 * - Zero downward drift or parallax sinking while scrolling
 * - Sequential one-by-one reveal for editorial blocks, spec rows, and timeline cards
 * - Progressive line-by-line statement illumination
 * - Scroll-linked vertical spine fill inside the timeline rail
 */
export function useAboutScrollAnimations(
  containerRef: React.RefObject<HTMLElement>,
  reducedMotion: boolean
) {
  useEffect(() => {
    const root = containerRef.current;
    if (reducedMotion || !root) return;

    const ctx = gsap.context(() => {
      const heroItems = root.querySelectorAll('.about-hero-enter');
      if (heroItems.length > 0) {
        gsap.fromTo(
          heroItems,
          { y: 16, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.72,
            stagger: 0.12,
            ease: 'power3.out',
            clearProps: 'transform',
          }
        );
      }

      const scrollReveals = root.querySelectorAll('.about-scroll-reveal');
      scrollReveals.forEach((el) => {
        gsap.fromTo(
          el,
          { y: 14, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.68,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: el,
              start: 'top 86%',
              once: true,
            },
          }
        );
      });

      const staggerGroups = root.querySelectorAll('[data-about-stagger]');
      staggerGroups.forEach((group) => {
        const children = group.querySelectorAll('.about-stagger-item');
        if (children.length === 0) return;
        gsap.fromTo(
          children,
          { y: 14, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.62,
            stagger: 0.14,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: group,
              start: 'top 84%',
              once: true,
            },
          }
        );
      });

      const sequentialItems = root.querySelectorAll('.about-seq-item');
      sequentialItems.forEach((item, index) => {
        gsap.fromTo(
          item,
          { y: 12, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.6,
            delay: (index % 2) * 0.06,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: item,
              start: 'top 88%',
              once: true,
            },
          }
        );
      });

      const statementLines = root.querySelectorAll('.about-scrub-line');
      statementLines.forEach((line, idx) => {
        gsap.fromTo(
          line,
          { opacity: 0.18, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            delay: idx * 0.12,
            ease: 'power2.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: line,
              start: 'top 88%',
              once: true,
            },
          }
        );
      });

      const spineTrack = root.querySelector('.about-timeline-spine-fill');
      const timelineContainer = root.querySelector('.about-timeline-container');
      if (spineTrack && timelineContainer) {
        gsap.fromTo(
          spineTrack,
          { scaleY: 0 },
          {
            scaleY: 1,
            transformOrigin: 'top center',
            ease: 'none',
            scrollTrigger: {
              trigger: timelineContainer,
              start: 'top 76%',
              end: 'bottom 74%',
              scrub: 0.35,
            },
          }
        );
      }
    }, root);

    return () => ctx.revert();
  }, [containerRef, reducedMotion]);
}
