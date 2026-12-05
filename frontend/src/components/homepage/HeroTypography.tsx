import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Printer, Server, Wifi } from 'lucide-react';
import { HERO_CONFIG } from '@/config/hero.config';
import { EditorialLabel } from '@/components/homepage/EditorialLabel';
import { CompanyInformation } from '@/components/homepage/CompanyInformation';

const CORE_PILLARS = [
  {
    category: 'PRINTER',
    title: 'Printer Support',
    description:
      'Queue recovery, driver installation, network spooler fixes, and fleet configuration.',
    icon: Printer,
  },
  {
    category: 'SERVER',
    title: 'Server Support',
    description:
      'Active service diagnostics, storage performance tuning, and production uptime resolution.',
    icon: Server,
  },
  {
    category: 'WIFI',
    title: 'Wi-Fi & Networking',
    description:
      'Access point optimization, VLAN setup, packet-loss triage, and secure office connectivity.',
    icon: Wifi,
  },
] as const;

export const HeroTypography: React.FC = () => {
  const { firstLine, secondAccent, secondPrimary } = HERO_CONFIG.headline;

  return (
    <div className="relative z-10 mx-auto flex w-full max-w-[1260px] flex-col justify-between gap-7 lg:gap-9">
      {/* Asymmetrical Showcase Row matching architectural editorial composition */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-9">
          <div className="mb-3 pl-1">
            <EditorialLabel />
          </div>

          <h1 className="font-editorial-sans font-light leading-[0.98] tracking-[-0.03em] text-[#F5F5F5]">
            <span className="hero-line-1 block text-[clamp(2.85rem,6.4vw,5.4rem)]">
              {firstLine}
            </span>
            <span className="hero-line-2 mt-2 block text-[clamp(2.85rem,6.4vw,5.4rem)] sm:mt-4 sm:pl-[20%] lg:mt-6 lg:pl-[30%]">
              <span className="text-[#2855FF]">{secondAccent}</span>{' '}
              <span className="text-[#F5F5F5]">{secondPrimary}</span>
            </span>
          </h1>
        </div>

        <div className="lg:col-span-3 lg:flex lg:justify-end">
          <CompanyInformation />
        </div>
      </div>

      {/* Direct Support Actions + 3-Pillar Technical Service Strip */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/chat"
            className="inline-flex items-center gap-2 rounded-lg bg-[#2855FF] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white shadow-[0_10px_25px_-8px_rgba(40,85,255,0.6)] transition-colors hover:bg-[#1D4ED8]"
          >
            <span>Start Live Support</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <a
            href="/#services"
            className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/[0.04] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white backdrop-blur-sm transition-colors hover:border-white/40 hover:bg-white/10"
          >
            <span>Explore Services</span>
          </a>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-3">
          {CORE_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <Link
                key={pillar.title}
                to={`/chat?category=${encodeURIComponent(pillar.category)}`}
                className="group rounded-xl border border-white/15 bg-[#090B10]/80 p-4 backdrop-blur-md transition-all hover:border-[#2855FF]/70 hover:bg-[#0D111A]/90"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2855FF]/20 text-[#60A5FA] transition-colors group-hover:bg-[#2855FF] group-hover:text-white">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h2 className="font-display text-sm font-semibold text-white">
                    {pillar.title}
                  </h2>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {pillar.description}
                </p>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
};
