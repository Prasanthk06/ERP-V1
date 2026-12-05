import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/utils/cn';

interface HeroNavbarProps {
  menuOpen: boolean;
  onToggleMenu: () => void;
  onLetsTalk: () => void;
  onNavigateHome: () => void;
}

export const HeroNavbar: React.FC<HeroNavbarProps> = ({
  menuOpen,
  onToggleMenu,
  onLetsTalk,
  onNavigateHome,
}) => {
  const reducedMotion = useReducedMotion();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 160);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header
      className={cn(
        'hero-navbar pointer-events-none fixed inset-x-0 top-0 z-40 transition-colors duration-200',
        scrolled && !menuOpen && 'border-b border-[#E5E7EB]/80 bg-white/88 backdrop-blur-md'
      )}
    >
      <div className="mx-auto flex h-20 w-full items-center justify-between px-4 sm:px-[5%]">
        {/* Left: Electric blue square menu button + transparent minimal corporate logo */}
        <div className="pointer-events-auto flex items-center gap-4">
          <motion.button
            type="button"
            onClick={onToggleMenu}
            aria-expanded={menuOpen}
            aria-controls="cinematic-nav-overlay"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            whileHover={reducedMotion ? undefined : { scale: 1.06 }}
            whileTap={reducedMotion ? undefined : { scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="hero-nav-menu-btn flex h-10 w-10 items-center justify-center bg-[#2855FF] text-white transition-colors hover:bg-[#244DD8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9E0FF]"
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

          <a
            href="/#home"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHome();
            }}
            className="hero-nav-logo inline-flex items-center rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2855FF]"
            aria-label="Lin and S Corporation Home"
          >
            <BrandLogo variant={scrolled && !menuOpen ? 'dark' : 'light'} compact />
          </a>
        </div>

        {/* Right: Outlined Magnetic Pill "Let's Talk" button */}
        <div className="pointer-events-auto">
          <motion.button
            type="button"
            onClick={onLetsTalk}
            whileHover={reducedMotion ? undefined : { scale: 1.04, y: -1 }}
            whileTap={reducedMotion ? undefined : { scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'hero-nav-cta hero-pill-btn rounded-full px-6 py-2.5 text-[10px] font-semibold uppercase tracking-[0.18em] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2855FF]',
              scrolled && !menuOpen
                ? '!border-[#14243B] !bg-[#14243B] !text-white hover:!bg-[#1f3557]'
                : 'text-[#F5F5F5]'
            )}
          >
            Let&apos;s Talk
          </motion.button>
        </div>
      </div>
    </header>
  );
};
