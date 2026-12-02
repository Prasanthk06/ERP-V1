import React from 'react';
import { Building2, Check, Compass, Scale } from 'lucide-react';
import {
  CORE_VALUES,
  EXPERTISE_AREAS,
  OPERATING_STANDARDS,
  UNIQUE_PROPOSITIONS,
} from '@/constants/about.data';

export const AboutPillarsGrid: React.FC = () => {
  return (
    <section className="border-b border-[#E5E7EB] bg-[#F5F5F7] py-20 lg:py-28">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="about-scroll-reveal max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2855FF]">
            03 / Mandate &amp; Governance
          </p>
          <h2 className="mt-3 font-editorial-sans text-3xl font-light tracking-[-0.02em] text-[#14243B] sm:text-5xl">
            Principles anchored in institutional precision.
          </h2>
        </div>

        {/* Mission & Vision Split */}
        <div data-about-stagger className="mt-12 grid gap-6 lg:grid-cols-2">
          <div className="about-stagger-item rounded-[26px] border border-[#E5E7EB] bg-white p-8 shadow-subtle sm:p-10">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#14243B] text-white">
              <Compass className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-6 font-display text-2xl font-bold text-[#14243B]">Our Mission</h3>
            <p className="mt-3 text-sm leading-relaxed text-[#475569] sm:text-base">
              To deliver accountable corporate advisory and structured client service systems that
              translate complex organizational priorities into verifiable operational outcomes—without
              obscuring timelines, fees, or escalation paths.
            </p>
          </div>

          <div className="about-stagger-item rounded-[26px] border border-[#E5E7EB] bg-white p-8 shadow-subtle sm:p-10">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2855FF] text-white">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-6 font-display text-2xl font-bold text-[#14243B]">Our Vision</h3>
            <p className="mt-3 text-sm leading-relaxed text-[#475569] sm:text-base">
              To establish the corporate benchmark for transparent digital client onboarding—uniting
              disciplined human expertise with dependable, audit-ready operational technology.
            </p>
          </div>
        </div>

        {/* Governance Standards + Expertise / Approach */}
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="about-scroll-reveal rounded-[26px] border border-[#E5E7EB] bg-white p-8 shadow-subtle lg:col-span-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#64748B]">
              Operating Governance Standards
            </p>
            <div className="mt-5 divide-y divide-[#E5E7EB]">
              {OPERATING_STANDARDS.map((std) => (
                <div key={std.code} className="flex items-baseline gap-4 py-4">
                  <span className="font-mono text-xs font-bold text-[#2855FF]">{std.code}</span>
                  <div>
                    <h4 className="font-display text-sm font-bold text-[#14243B]">{std.title}</h4>
                    <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{std.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="about-scroll-reveal rounded-[26px] border border-[#E5E7EB] bg-white p-8 shadow-subtle lg:col-span-7">
            <div className="flex items-center gap-2.5 border-b border-[#E5E7EB] pb-4">
              <Scale className="h-4 w-4 text-[#2855FF]" aria-hidden="true" />
              <h3 className="font-display text-lg font-bold text-[#14243B]">
                Core Business Values &amp; Areas of Expertise
              </h3>
            </div>

            <div className="mt-6 grid gap-8 md:grid-cols-2">
              <div>
                <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#64748B]">
                  Areas of Expertise
                </h4>
                <ul className="mt-3.5 space-y-2.5">
                  {EXPERTISE_AREAS.map((area) => (
                    <li key={area} className="flex items-start gap-2.5 text-sm text-[#334155]">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#2855FF]" aria-hidden="true" />
                      <span>{area}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#64748B]">
                  Our Distinguishing Approach
                </h4>
                <ul className="mt-3.5 space-y-2.5">
                  {UNIQUE_PROPOSITIONS.map((usp) => (
                    <li key={usp} className="flex items-start gap-2.5 text-sm text-[#334155]">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#14243B]" aria-hidden="true" />
                      <span>{usp}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-8 grid gap-4 border-t border-[#E5E7EB] pt-6 sm:grid-cols-3">
              {CORE_VALUES.map((val) => (
                <div key={val.code}>
                  <p className="font-mono text-[10px] font-semibold text-[#2855FF]">{val.code}</p>
                  <p className="mt-0.5 font-display text-sm font-bold text-[#14243B]">{val.name}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{val.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
