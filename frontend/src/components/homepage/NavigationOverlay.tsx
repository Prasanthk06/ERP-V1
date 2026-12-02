import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, X } from 'lucide-react';
import { HERO_CONFIG } from '@/config/hero.config';
import { siteConfig } from '@/config/site.config';
import { useReducedMotion } from '@/hooks/useReducedMotion';

interface NavigationOverlayProps {
  open: boolean;
  onClose: () => void;
  onNavigateSection: (sectionId: string) => void;
}

export const NavigationOverlay: React.FC<NavigationOverlayProps> = ({
  open,
  onClose,
  onNavigateSection,
}) => {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => closeBtnRef.current?.focus(), 40);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          id="cinematic-nav-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation menu"
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="hero-glass-overlay fixed inset-0 z-50 flex flex-col justify-between px-6 py-8 text-[#F5F5F5] sm:px-[5%]"
        >
          {/* Subtle matching architectural lines inside overlay */}
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="absolute inset-y-0 left-[5%] w-px bg-white/[0.06]" />
            <div className="absolute inset-y-0 right-[5%] w-px bg-white/[0.06]" />
          </div>

          <div className="relative z-10 flex items-center justify-between">
            <span className="font-editorial-sans text-xs font-medium uppercase tracking-[0.2em] text-[#A3A3A3]">
              {siteConfig.companyName}
            </span>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-white transition-colors hover:border-[#2855FF] hover:bg-[#2855FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9E0FF]"
            >
              <span>Close</span>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <nav className="relative z-10 my-auto lg:pl-[12%]" aria-label="Primary directory">
            <ul className="space-y-2 sm:space-y-3">
              {HERO_CONFIG.navigation.map((item, idx) => (
                <motion.li
                  key={item.id}
                  initial={reducedMotion ? false : { opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.35,
                    delay: reducedMotion ? 0 : idx * 0.05,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigateSection(item.id);
                    }}
                    className="group flex items-baseline gap-6 text-left font-editorial-sans text-4xl font-light tracking-[-0.02em] text-[#F5F5F5] transition-colors hover:text-[#2855FF] sm:text-6xl lg:text-7xl focus-visible:outline-none focus-visible:text-[#2855FF]"
                  >
                    <span className="font-mono text-xs text-[#A3A3A3] transition-colors group-hover:text-[#C9E0FF]">
                      0{idx + 1}
                    </span>
                    <span>{item.label}</span>
                  </button>
                </motion.li>
              ))}
            </ul>
          </nav>

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5 text-xs text-[#A3A3A3]">
            <span>{siteConfig.contact.email}</span>
            <div className="flex flex-wrap items-center gap-6">
              <Link to="/about" onClick={onClose} className="inline-flex items-center gap-1 hover:text-white">
                Corporate Dossier
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link to="/checkout" onClick={onClose} className="inline-flex items-center gap-1 hover:text-white">
                Service Checkout
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link to="/chat" onClick={onClose} className="inline-flex items-center gap-1 hover:text-white">
                Onboarding Portal
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link to="/admin/login" onClick={onClose} className="inline-flex items-center gap-1 hover:text-white">
                Admin CRM
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
