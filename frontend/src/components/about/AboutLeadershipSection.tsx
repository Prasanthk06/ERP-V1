import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, Building, FileCheck2, Shield } from 'lucide-react';
import { PRACTICE_LEADERSHIP } from '@/constants/about.data';
import { siteConfig } from '@/config/site.config';

const REGISTRY_ATTESTATIONS = [
  { label: 'Corporate Entity Designation', value: siteConfig.companyName },
  { label: 'Headquarters Schedule', value: siteConfig.contact.addressLine1 },
  { label: 'Commercial Hours', value: siteConfig.contact.businessHours },
  { label: 'Governance Verification', value: 'Provisional Registry (Pending Legal Sign-Off)' },
] as const;

export const AboutLeadershipSection: React.FC = () => {
  return (
    <section className="bg-[#F5F5F7] py-20 lg:py-28">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          <div className="about-scroll-reveal lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2855FF]">
                05 / Practice Leadership &amp; Registry
              </p>
              <h2 className="mt-3 font-editorial-sans text-3xl font-light tracking-[-0.02em] text-[#14243B] sm:text-4xl">
                Advisory oversight designed for audit readiness.
              </h2>
            </div>

            {/* Pure typographic Corporate Registry & Credentials Brief (No photos) */}
            <div className="about-glass-card rounded-[24px] border border-[#E5E7EB] p-7">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
                <div className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#14243B]">
                  <Award className="h-4 w-4 text-[#2855FF]" aria-hidden="true" />
                  <span>Credentials &amp; Corporate Registry</span>
                </div>
                <FileCheck2 className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
              </div>

              <dl className="mt-4 divide-y divide-[#E5E7EB]">
                {REGISTRY_ATTESTATIONS.map((row) => (
                  <div key={row.label} className="about-seq-item py-3">
                    <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#64748B]">
                      {row.label}
                    </dt>
                    <dd className="mt-1 font-display text-sm font-semibold text-[#14243B]">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <p className="mt-4 rounded-xl border border-[#DCE5F0] bg-[#EFF6FF]/60 px-4 py-3 text-xs leading-relaxed text-[#334155]">
                Development placeholder: Official corporate registrations, ISO or regulatory
                attestations, and executive leadership biographies will be published here following{' '}
                {siteConfig.companyName} sign-off.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {PRACTICE_LEADERSHIP.map((leader) => (
              <div
                key={leader.code}
                className="about-seq-item rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-subtle transition-all duration-200 hover:border-[#14243B]/35 sm:p-7"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[#2855FF]">
                    {leader.code}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F0F4F8] px-3 py-1 text-[11px] font-medium text-[#14243B]">
                    <Building className="h-3 w-3 text-[#2855FF]" aria-hidden="true" />
                    {leader.location}
                  </span>
                </div>
                <h3 className="mt-3 font-display text-lg font-bold text-[#14243B]">
                  {leader.role}
                </h3>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#64748B]">
                  Practice: {leader.practice}
                </p>
                <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">{leader.focus}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Closing Architectural Dark CTA */}
        <div className="about-scroll-reveal about-dark-glass-panel relative mt-20 overflow-hidden rounded-[32px] border border-white/10 p-8 text-white sm:p-12 lg:p-14">
          <div className="about-architectural-grid pointer-events-none absolute inset-0" aria-hidden="true" />

          <div className="relative z-10 flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C9E0FF]">
                <Shield className="h-3.5 w-3.5 text-[#2855FF]" aria-hidden="true" />
                <span>Ready for Structured Onboarding</span>
              </div>
              <h2 className="font-editorial-sans text-3xl font-light tracking-[-0.02em] text-white sm:text-4xl">
                Align your organization with {siteConfig.companyName}.
              </h2>
              <p className="text-sm leading-relaxed text-[#A3A3A3] sm:text-base">
                Browse our packaged advisory catalog or initiate a custom multi-entity scope enquiry
                directly with our corporate desk.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/#services"
                className="inline-flex items-center gap-2 rounded-full bg-[#2855FF] px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#244DD8]"
              >
                Explore Services
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                to="/#contact"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition-colors hover:border-white/50 hover:bg-white/[0.12]"
              >
                Contact Advisory Desk
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
