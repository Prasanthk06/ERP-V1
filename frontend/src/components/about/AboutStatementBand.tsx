import React from 'react';
import { INSTITUTIONAL_METRICS } from '@/constants/about.data';

export const AboutStatementBand: React.FC = () => {
  return (
    <section className="about-light-grid border-b border-[#E5E7EB] bg-[#F5F5F7] py-20 lg:py-28">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-3">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2855FF]">
              01 / Mandate
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#64748B]">
              Designed to replace fragmented spreadsheets and opaque retainers with verifiable client workflows.
            </p>
          </div>

          <div className="lg:col-span-9 space-y-4">
            <p className="about-scrub-line font-editorial-sans text-2xl font-normal leading-snug tracking-[-0.02em] text-[#14243B] sm:text-4xl">
              Every engagement begins with transparent scope boundaries,
            </p>
            <p className="about-scrub-line font-editorial-sans text-2xl font-normal leading-snug tracking-[-0.02em] text-[#14243B] sm:text-4xl">
              continues through authoritative order verification and structured five-stage intake,
            </p>
            <p className="about-scrub-line font-editorial-sans text-2xl font-normal leading-snug tracking-[-0.02em] text-[#2855FF] sm:text-4xl">
              and concludes with unified CRM accountability and direct advisor stewardship.
            </p>
          </div>
        </div>

        <div
          data-about-stagger
          className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {INSTITUTIONAL_METRICS.map((metric) => (
            <div
              key={metric.label}
              className="about-stagger-item about-glass-card rounded-2xl border border-[#E5E7EB] p-6 transition-transform duration-300 hover:-translate-y-1"
            >
              <p className="font-editorial-sans text-3xl font-semibold text-[#14243B] tabular-nums sm:text-4xl">
                {metric.value}
                <span className="text-lg font-medium text-[#2855FF]">{metric.suffix}</span>
              </p>
              <h2 className="mt-3 font-display text-sm font-bold text-[#14243B]">
                {metric.label}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">{metric.note}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
