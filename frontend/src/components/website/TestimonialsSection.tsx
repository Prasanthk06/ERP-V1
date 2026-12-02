import React from 'react';
import { Quote } from 'lucide-react';
import type { TestimonialItem } from '@/types/domain.types';
import { env } from '@/config/env';

interface TestimonialsSectionProps {
  testimonials: TestimonialItem[];
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/**
 * Supports approved client feedback with name, designation, and company.
 * Uses crisp typographic monogram emblems (zero raster images) and stays hidden
 * unless approved testimonials exist and display flag is enabled.
 */
export const TestimonialsSection: React.FC<TestimonialsSectionProps> = ({ testimonials }) => {
  const approvedList = testimonials.filter((item) => item.approved);

  if (!env.showTestimonials || approvedList.length === 0) {
    return null;
  }

  return (
    <section
      id="testimonials"
      aria-label="Client Endorsements"
      className="border-b border-slate-200 bg-white py-20 lg:py-24"
    >
      <div className="mx-auto max-w-container px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-corporate-blue">
            Client Credibility
          </p>
          <h2 className="font-display text-3xl font-bold text-navy-900 sm:text-4xl">
            Verified Client Perspectives
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {approvedList.map((item) => (
            <blockquote
              key={item.id}
              className="flex flex-col justify-between border border-slate-200 bg-slate-50 p-6"
            >
              <div>
                <Quote className="h-5 w-5 text-corporate-blue" aria-hidden="true" />
                <p className="mt-4 text-sm leading-relaxed text-slate-700">“{item.feedback}”</p>
              </div>
              <footer className="mt-6 flex items-center gap-3 border-t border-slate-200 pt-4">
                <div
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center border border-slate-300 bg-navy-900 font-display text-xs font-bold text-white"
                >
                  {getInitials(item.customerName)}
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-navy-900">
                    {item.customerName}
                  </p>
                  <p className="text-xs text-slate-600">
                    {item.designation}, {item.companyName}
                  </p>
                </div>
              </footer>
            </blockquote>
          ))}
        </div>
      </div>
    </section>
  );
};
