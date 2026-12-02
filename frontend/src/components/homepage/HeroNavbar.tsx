import React from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { siteConfig } from '@/config/site.config';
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

  return (
    <header className="hero-navbar pointer-events-none fixed inset-x-0 top-0 z-40">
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
            className="hero-nav-logo inline-flex items-center gap-2.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2855FF]"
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
              <path
                d="M7 6V25H16"
                stroke="#F5F5F5"
                strokeWidth="2.2"
                strokeLinecap="square"
              />
              <path
                d="M24 10.5C24 8.567 22.433 7 20.5 7H17.5C15.567 7 14 8.567 14 10.5C14 12.433 15.567 14 17.5 14H20.5C22.433 14 24 15.567 24 17.5V19.5C24 21.433 22.433 23 20.5 23H14"
                stroke="#2855FF"
                strokeWidth="2.2"
                strokeLinecap="square"
              />
            </svg>
            <div className="flex flex-col leading-none">
              <span className="font-editorial-sans text-sm font-medium tracking-[0.12em] text-[#F5F5F5] uppercase">
                Lin &amp; S
              </span>
              <span className="mt-0.5 text-[9px] font-normal tracking-[0.26em] text-[#A3A3A3] uppercase">
                {siteConfig.companyName.replace('Lin and S ', '')}
              </span>
            </div>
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
            className="hero-nav-cta hero-pill-btn rounded-full px-6 py-2.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F5F5F5] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2855FF]"
          >
            Let&apos;s Talk
          </motion.button>
        </div>
      </div>
    </header>
  );
};
