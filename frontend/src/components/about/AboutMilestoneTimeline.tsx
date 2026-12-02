import React from 'react';
import { DELIVERY_TIMELINE } from '@/constants/about.data';

export const AboutMilestoneTimeline: React.FC = () => {
  return (
    <section className="border-b border-[#E5E7EB] bg-white py-20 lg:py-28">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="about-scroll-reveal max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2855FF]">
            04 / Engagement Architecture
          </p>
          <h2 className="mt-3 font-editorial-sans text-3xl font-light tracking-[-0.02em] text-[#14243B] sm:text-5xl">
            From commercial agreement to advisor accountability.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#64748B] sm:text-base">
            Scroll through the four deterministic checkpoints revealed sequentially across every
            corporate engagement at Lin and S Corporation.
          </p>
        </div>

        <div className="about-timeline-container relative mt-14 pl-8 sm:pl-12">
          <div
            aria-hidden="true"
            className="absolute bottom-2 left-3 top-2 w-[2px] bg-[#E5E7EB] sm:left-4"
          />
          <div
            aria-hidden="true"
            className="about-timeline-spine-fill absolute bottom-2 left-3 top-2 w-[2px] bg-gradient-to-b from-[#14243B] via-[#2855FF] to-[#60A5FA] sm:left-4"
          />

          <div className="space-y-8">
            {DELIVERY_TIMELINE.map((item) => (
              <article
                key={item.step}
                className="about-seq-item relative rounded-3xl border border-[#E5E7EB] bg-[#F8FAFC] p-6 transition-all duration-300 hover:border-[#14243B]/30 hover:bg-white hover:shadow-card sm:p-8"
              >
                <span
                  aria-hidden="true"
                  className="absolute -left-[25px] top-8 flex h-4 w-4 items-center justify-center rounded-full border-2 border-[#2855FF] bg-white sm:-left-[37px]"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#2855FF]" />
                </span>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-[#14243B] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-white">
                      {item.step}
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#2855FF]">
                      {item.phase}
                    </span>
                  </div>
                  <span className="text-xs font-medium text-[#64748B]">
                    Output: <strong className="font-semibold text-[#14243B]">{item.deliverable}</strong>
                  </span>
                </div>

                <h3 className="mt-4 font-display text-xl font-bold text-[#14243B] sm:text-2xl">
                  {item.title}
                </h3>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#475569]">
                  {item.summary}
                </p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
