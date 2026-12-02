import React from 'react';

export const ServicesHeading: React.FC = () => {
  return (
    <div className="services-heading-group max-w-2xl space-y-3">
      <p className="services-reveal text-[11px] font-semibold uppercase tracking-[0.18em] text-[#2855FF]">
        02 / CORPORATE SERVICE CATALOG
      </p>
      <h2 className="services-reveal font-display text-3xl font-semibold leading-[1.1] tracking-[-0.03em] text-[#111827] sm:text-5xl">
        Expertise that moves
        <br />
        business forward.
      </h2>
      <p className="services-reveal max-w-xl text-sm leading-relaxed text-[#6B7280] sm:text-base">
        Explore tailored corporate engagements designed to strengthen operations, improve governance
        and deliver meaningful business outcomes.
      </p>
    </div>
  );
};
