import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Printer, Server, Wifi } from 'lucide-react';
import { HERO_CONFIG } from '@/config/hero.config';
import { EditorialLabel } from '@/components/homepage/EditorialLabel';

const CORE_PILLARS = [
  {
    title: 'Printer Support',
    description:
      'Queue recovery, driver installation, network spooler fixes, and fleet configuration.',
    icon: Printer,
  },
  {
    title: 'Server Support',
    description:
      'Active service diagnostics, storage performance tuning, and production uptime resolution.',
    icon: Server,
  },
  {
    title: 'Wi-Fi & Networking',
    description:
      'Access point optimization, VLAN setup, packet-loss triage, and secure office connectivity.',
    icon: Wifi,
  },
] as const;

export const HeroTypography: React.FC = () => {
  const { firstLine, secondAccent, secondPrimary } = HERO_CONFIG.headline;

  return (
    <div className="relative z-10 mx-auto w-full max-w-6xl">
      <div className="max-w-3xl">
        <div className="mb-3">
          <EditorialLabel />
        </div>

        <h1 className="font-editorial-sans font-light leading-[1.02] tracking-[-0.03em] text-[#F5F5F5]">
          <span className="hero-line-1 block text-[clamp(2.4rem,5vw,4.5rem)]">
            {firstLine}{' '}
            <span className="hero-line-2">
              <span className="text-[#2855FF]">{secondAccent}</span>{' '}
              <span className="text-[#F5F5F5]">{secondPrimary}</span>
            </span>
          </span>
        </h1>

        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
          On-demand technical support built around clarity for your team. Connect directly with a
          verified engineer for printer, server, and Wi-Fi troubleshooting—diagnosed first before any
          invoice is issued.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            to="/chat"
            className="inline-flex items-center gap-2 rounded-lg bg-[#2855FF] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-[#1D4ED8]"
          >
            <span>Start Live Support</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <a
            href="/#services"
            className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:border-white/40 hover:bg-white/10"
          >
            <span>Explore Services</span>
          </a>
        </div>
      </div>

      {/* Minimalistic descriptive service strip inside the banner */}
      <div className="mt-10 grid gap-3.5 sm:grid-cols-3">
        {CORE_PILLARS.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <div
              key={pillar.title}
              className="rounded-xl border border-white/15 bg-[#090B10]/85 p-4 backdrop-blur-sm transition-colors hover:border-[#2855FF]/70"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2855FF]/20 text-[#60A5FA]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="font-display text-sm font-semibold text-white">{pillar.title}</h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">{pillar.description}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
