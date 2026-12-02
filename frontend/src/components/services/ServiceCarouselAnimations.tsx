import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function useServiceCarouselAnimations(
  sectionRef: React.RefObject<HTMLElement>,
  reducedMotion: boolean,
  stageReady: boolean
) {
  useEffect(() => {
    if (reducedMotion || !sectionRef.current || !stageReady) return;

    const ctx = gsap.context(() => {
      const revealEls = sectionRef.current?.querySelectorAll('.services-reveal');
      if (revealEls && revealEls.length > 0) {
        gsap.fromTo(
          revealEls,
          { y: 18, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.7,
            stagger: 0.08,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 78%',
              once: true,
            },
          }
        );
      }

      const stageEl = sectionRef.current?.querySelector('.service-carousel-stage');
      if (stageEl) {
        gsap.fromTo(
          stageEl,
          { y: 26, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.85,
            ease: 'expo.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: stageEl,
              start: 'top 82%',
              once: true,
            },
          }
        );
      }
    }, sectionRef);

    return () => ctx.revert();
  }, [sectionRef, reducedMotion, stageReady]);
}
