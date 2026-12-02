import React from 'react';
import { ArrowDown, ArrowUpRight, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { HERO_SPECIFICATIONS } from '@/constants/about.data';
import { siteConfig } from '@/config/site.config';

interface AboutHeroProps {
  onScrollToStory: () => void;
}

export const AboutHero: React.FC<AboutHeroProps> = ({ onScrollToStory }) => {
  return (
    <section className="about-dark-glass-panel relative overflow-hidden pt-28 pb-20 text-white lg:pt-36 lg:pb-28">
      <div className="about-architectural-grid pointer-events-none absolute inset-0" aria-hidden="true" />

      <div className="relative z-10 mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-7">
            <div className="about-hero-enter inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2855FF]" aria-hidden="true" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#C9E0FF]">
                Corporate Dossier • {siteConfig.companyName}
              </span>
            </div>

            <h1 className="about-hero-enter font-editorial-sans text-4xl font-light leading-[1.03] tracking-[-0.03em] text-white sm:text-6xl lg:text-[4.25rem]">
              Institutional{' '}
              <span className="font-normal text-[#2855FF]">Clarity.</span>
              <br />
              Built for Reliable Execution.
            </h1>

            <p className="about-hero-enter max-w-2xl text-base leading-relaxed text-[#A3A3A3] sm:text-lg">
              {siteConfig.companyName} is structured around a disciplined corporate operating thesis:
              enterprise stakeholders deserve predictable scoping, server-verified commercial integrity,
              and documented advisory continuity from selection through delivery.
            </p>

            <div className="about-hero-enter flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onScrollToStory}
                className="inline-flex items-center gap-2.5 rounded-full bg-[#2855FF] px-6 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-white transition-all duration-200 hover:bg-[#244DD8]"
              >
                Explore Operating Thesis
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <Link
                to="/#services"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.04] px-6 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#F5F5F5] transition-colors hover:border-white/50 hover:bg-white/[0.1]"
              >
                Service Catalog
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Typographic Architectural Governance Dossier (No photographic media) */}
          <div className="lg:col-span-5">
            <div className="about-dossier-surface rounded-[26px] border border-white/12 p-6 sm:p-8">
              <div className="about-hero-enter flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#C9E0FF]">
                    Architectural Specifications
                  </p>
                  <p className="mt-1 font-display text-sm font-semibold text-white">
                    Operational Control Spine
                  </p>
                </div>
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#2855FF]/20 text-[#C9E0FF]">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>

              <div className="mt-4 divide-y divide-white/10">
                {HERO_SPECIFICATIONS.map((spec) => (
                  <div
                    key={spec.code}
                    className="about-hero-enter flex items-start justify-between gap-4 py-3.5"
                  >
                    <div>
                      <span className="font-mono text-[10px] font-semibold tracking-wider text-[#60A5FA]">
                        {spec.code}
                      </span>
                      <p className="mt-0.5 text-xs font-medium text-[#A3A3A3]">{spec.label}</p>
                      <p className="mt-0.5 font-display text-sm font-semibold text-white">
                        {spec.value}
                      </p>
                    </div>
                    <span className="mt-1 shrink-0 rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[10px] font-medium text-[#C9E0FF]">
                      {spec.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
