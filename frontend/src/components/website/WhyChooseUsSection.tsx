import React from 'react';
import {
  Award,
  CheckSquare,
  Cpu,
  MessageSquare,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { RevealBlock } from '@/components/common/MotionPrimitives';
import { siteConfig } from '@/config/site.config';

const PILLARS = [
  {
    icon: Award,
    title: 'Professional Expertise',
    description:
      'Disciplined advisory methodologies grounded in operational clarity, governance rigor, and documented corporate execution.',
  },
  {
    icon: Users,
    title: 'Customer-Focused Solutions',
    description:
      'Every engagement starts with structured business intake tailored to your industry, organization size, and leadership priorities.',
  },
  {
    icon: MessageSquare,
    title: 'Transparent Communication',
    description:
      'Clear scope definitions, milestone checkpoints, and direct human escalation pathways throughout every phase.',
  },
  {
    icon: CheckSquare,
    title: 'Quality-Driven Execution',
    description:
      'Standardized review checklists and verifiable deliverables eliminate ambiguity between kickoff and sign-off.',
  },
  {
    icon: ShieldCheck,
    title: 'Reliable Service Delivery',
    description:
      'Backend-verified order confirmation and persistent onboarding progress ensure zero lost context across teams.',
  },
  {
    icon: Cpu,
    title: 'Technology-Enabled Business Solutions',
    description:
      'Modern web architecture uniting secure checkout, guided onboarding workflows, and structured CRM oversight.',
  },
];

export const WhyChooseUsSection: React.FC = () => {
  return (
    <section className="border-b border-navy-800 bg-navy-900 py-20 text-white lg:py-28">
      <div className="mx-auto max-w-container px-4 sm:px-6 lg:px-8">
        <RevealBlock className="max-w-2xl space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-300">
            03 / Why Choose {siteConfig.companyName}
          </p>
          <h2 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Enterprise Standards at Every Touchpoint
          </h2>
          <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
            Our platform and advisory operations are engineered to give corporate stakeholders
            dependable accountability from initial selection to final delivery.
          </p>
        </RevealBlock>

        <RevealBlock delay={0.08} className="mt-12 grid gap-px bg-navy-800 border border-navy-800 md:grid-cols-2 lg:grid-cols-3">
          {PILLARS.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="group bg-navy-900 p-7 transition-colors duration-200 hover:bg-navy-950/80"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center border border-navy-700 bg-navy-800/70 text-blue-300 transition-colors duration-200 group-hover:border-blue-400/50 group-hover:text-white">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="font-display text-xs font-semibold text-navy-400">
                    0{idx + 1}
                  </span>
                </div>
                <h3 className="mt-5 font-display text-lg font-bold text-white">{pillar.title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </RevealBlock>
      </div>
    </section>
  );
};
