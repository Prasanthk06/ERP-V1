import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, Building2, Check, Compass, Scale } from 'lucide-react';
import { useAboutScrollAnimations } from '@/components/about/AboutScrollAnimations';
import {
  CORE_VALUES,
  EXPERTISE_AREAS,
  INSTITUTIONAL_METRICS,
  OPERATING_STANDARDS,
  UNIQUE_PROPOSITIONS,
} from '@/constants/about.data';
import { useReducedMotionPreference } from '@/hooks/useReducedMotionPreference';
import { siteConfig } from '@/config/site.config';
import '@/styles/about.css';

export const AboutSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const reducedMotion = useReducedMotionPreference();

  useAboutScrollAnimations(sectionRef, reducedMotion);

  return (
    <section
      id="about"
      ref={sectionRef}
      className="about-light-grid border-b border-slate-200 bg-[#F8FAFC] py-20 lg:py-28 overflow-x-clip"
    >
      <div className="mx-auto max-w-container px-4 sm:px-6 lg:px-8">
        <div className="grid gap-14 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5 space-y-8">
            <div className="about-seq-item space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#2855FF]">
                01 / About {siteConfig.companyName}
              </p>
              <h2 className="font-display text-3xl font-bold leading-tight text-navy-900 sm:text-4xl">
                Built for Institutional Clarity and Reliable Execution
              </h2>
              <p className="border-l-2 border-navy-900 pl-4 text-sm leading-relaxed text-slate-600 sm:text-base">
                {siteConfig.companyName} is structured around a disciplined principle: enterprise
                clients deserve predictable service scoping, transparent billing, and documented
                operational handoffs without unnecessary friction.
              </p>
            </div>

            {/* Clean Typographic Rule Ledger revealing one item at a time */}
            <div className="about-seq-item border-t border-slate-300 pt-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                Operating Governance Standards
              </p>
              <div data-about-stagger className="mt-4 divide-y divide-slate-200">
                {OPERATING_STANDARDS.map((std) => (
                  <div
                    key={std.code}
                    className="about-stagger-item group flex items-baseline gap-4 py-3.5 transition-colors"
                  >
                    <span className="font-display text-sm font-bold text-[#2855FF] tabular-nums">
                      {std.code}
                    </span>
                    <div>
                      <h3 className="font-display text-sm font-bold text-navy-900 transition-colors group-hover:text-[#2855FF]">
                        {std.title}
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                        {std.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="about-seq-item border-t border-slate-200 pt-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-navy-900">
                <Award className="h-4 w-4 text-[#2855FF]" aria-hidden="true" />
                Credentials &amp; Corporate Registry
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Placeholder section: Approved corporate registrations, ISO or industry certifications,
                and verified institutional credentials will be published here once confirmed by{' '}
                {siteConfig.companyName} leadership.
              </p>

              <div className="mt-6">
                <Link
                  to="/about"
                  className="inline-flex items-center gap-2.5 rounded-full bg-[#14243B] px-6 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-white transition-all duration-200 hover:bg-[#2855FF]"
                >
                  <span>Explore Full About Us Page</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            {/* Institutional Metrics Strip revealing one tile at a time (No photos) */}
            <div data-about-stagger className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {INSTITUTIONAL_METRICS.map((metric) => (
                <div
                  key={metric.label}
                  className="about-stagger-item about-glass-card rounded-2xl border border-slate-200 p-4"
                >
                  <p className="font-editorial-sans text-2xl font-semibold text-[#14243B] tabular-nums">
                    {metric.value}
                    <span className="text-xs font-medium text-[#2855FF]">{metric.suffix}</span>
                  </p>
                  <p className="mt-1.5 font-display text-xs font-bold text-[#14243B]">
                    {metric.label}
                  </p>
                </div>
              ))}
            </div>

            <div data-about-stagger className="grid gap-4 sm:grid-cols-2">
              <div className="about-stagger-item rounded-2xl border border-slate-200 bg-white p-7 shadow-subtle">
                <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-white">
                  <Compass className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="font-display text-lg font-bold text-navy-900">Our Mission</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  To deliver accountable corporate advisory and client service systems that translate
                  complex organizational priorities into verifiable operational outcomes.
                </p>
              </div>

              <div className="about-stagger-item rounded-2xl border border-slate-200 bg-white p-7 shadow-subtle">
                <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-xl bg-[#2855FF] text-white">
                  <Building2 className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="font-display text-lg font-bold text-navy-900">Our Vision</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  To set the benchmark for transparent digital client onboarding—uniting disciplined
                  human expertise with dependable, audit-ready technology workflows.
                </p>
              </div>
            </div>

            <div className="about-seq-item rounded-2xl border border-slate-200 bg-white p-7 shadow-subtle sm:p-8">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
                <Scale className="h-4 w-4 text-[#2855FF]" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold text-navy-900">
                  Core Business Values &amp; Areas of Expertise
                </h3>
              </div>

              <div className="mt-6 grid gap-8 md:grid-cols-2">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                    Areas of Expertise
                  </h4>
                  <ul className="mt-3 space-y-2.5">
                    {EXPERTISE_AREAS.map((area) => (
                      <li key={area} className="flex items-start gap-2.5 text-sm text-slate-700">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#2855FF]" aria-hidden="true" />
                        <span>{area}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                    Our Distinguishing Approach
                  </h4>
                  <ul className="mt-3 space-y-2.5">
                    {UNIQUE_PROPOSITIONS.map((usp) => (
                      <li key={usp} className="flex items-start gap-2.5 text-sm text-slate-700">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-navy-900" aria-hidden="true" />
                        <span>{usp}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-8 grid gap-4 border-t border-slate-100 pt-6 sm:grid-cols-3">
                {CORE_VALUES.map((val) => (
                  <div key={val.code}>
                    <p className="font-display text-sm font-bold text-navy-900">{val.name}</p>
                    <p className="mt-1 text-xs text-slate-600">{val.description}</p>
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
