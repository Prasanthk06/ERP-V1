import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useScroll, useSpring } from 'motion/react';
import { NavigationOverlay } from '@/components/homepage/NavigationOverlay';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { siteConfig } from '@/config/site.config';
import { cn } from '@/utils/cn';

export const AboutNavbar: React.FC = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  const handleNavigateSection = (sectionId: string) => {
    if (sectionId === 'about') {
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
      return;
    }
    if (sectionId === 'home') {
      navigate('/');
      return;
    }
    navigate(`/#${sectionId}`);
  };

  return (
    <>
      <header className="about-glass-header fixed inset-x-0 top-0 z-40 border-b border-[#E5E7EB]/80">
        {!reducedMotion && (
          <motion.div
            aria-hidden="true"
            style={{ scaleX }}
            className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-gradient-to-r from-[#14243B] via-[#2855FF] to-[#60A5FA]"
          />
        )}

        <div className="mx-auto flex h-20 w-full max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-10">
          <div className="flex items-center gap-4">
            <motion.button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-controls="cinematic-nav-overlay"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              whileHover={reducedMotion ? undefined : { scale: 1.05 }}
              whileTap={reducedMotion ? undefined : { scale: 0.96 }}
              className="flex h-10 w-10 items-center justify-center bg-[#2855FF] text-white transition-colors hover:bg-[#1E40AF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2855FF]"
            >
              <span className="relative flex h-2.5 w-4 flex-col justify-between" aria-hidden="true">
                <span
                  className={cn(
                    'block h-[1.5px] w-full bg-white transition-transform duration-200',
                    menuOpen && 'translate-y-[4.5px] rotate-45'
                  )}
                />
                <span
                  className={cn(
                    'block h-[1.5px] w-full bg-white transition-transform duration-200',
                    menuOpen && '-translate-y-[4px] -rotate-45'
                  )}
                />
              </span>
            </motion.button>

            <Link
              to="/"
              className="inline-flex items-center gap-2.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2855FF]"
              aria-label="Lin and S Corporation Home"
            >
              <svg
                width="28"
                height="28"
                viewBox="0 0 32 32"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
                className="shrink-0"
              >
                <path d="M7 6V25H16" stroke="#14243B" strokeWidth="2.2" strokeLinecap="square" />
                <path
                  d="M24 10.5C24 8.567 22.433 7 20.5 7H17.5C15.567 7 14 8.567 14 10.5C14 12.433 15.567 14 17.5 14H20.5C22.433 14 24 15.567 24 17.5V19.5C24 21.433 22.433 23 20.5 23H14"
                  stroke="#2855FF"
                  strokeWidth="2.2"
                  strokeLinecap="square"
                />
              </svg>
              <div className="flex flex-col leading-none">
                <span className="font-editorial-sans text-sm font-semibold tracking-[0.12em] text-[#14243B] uppercase">
                  Lin &amp; S
                </span>
                <span className="mt-0.5 text-[9px] font-medium tracking-[0.26em] text-[#64748B] uppercase">
                  {siteConfig.companyName.replace('Lin and S ', '')}
                </span>
              </div>
            </Link>
          </div>

          <nav aria-label="About page quick navigation" className="hidden items-center gap-8 md:flex">
            <Link
              to="/"
              className="text-xs font-medium uppercase tracking-[0.16em] text-[#475569] transition-colors hover:text-[#14243B]"
            >
              Home
            </Link>
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#2855FF]">
              About Us
            </span>
            <Link
              to="/#services"
              className="text-xs font-medium uppercase tracking-[0.16em] text-[#475569] transition-colors hover:text-[#14243B]"
            >
              Services
            </Link>
            <Link
              to="/#how-it-works"
              className="text-xs font-medium uppercase tracking-[0.16em] text-[#475569] transition-colors hover:text-[#14243B]"
            >
              Our Process
            </Link>
          </nav>

          <Link
            to="/#contact"
            className="rounded-full border border-[#14243B] bg-[#14243B] px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-white transition-all duration-200 hover:border-[#2855FF] hover:bg-[#2855FF]"
          >
            Let&apos;s Talk
          </Link>
        </div>
      </header>

      <NavigationOverlay
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onNavigateSection={handleNavigateSection}
      />
    </>
  );
};
