import React from 'react';

export const ServicesHeading: React.FC = () => {
  return (
    <div className="services-heading-group max-w-2xl space-y-3">
      <p className="services-reveal text-[11px] font-semibold uppercase tracking-[0.18em] text-[#2855FF]">
        02 / SUPPORT &amp; INFRASTRUCTURE SERVICES
      </p>
      <h2 className="services-reveal font-display text-3xl font-semibold leading-[1.1] tracking-[-0.03em] text-[#111827] sm:text-5xl">
        Descriptive services built around your operations.
      </h2>
      <p className="services-reveal max-w-xl text-sm leading-relaxed text-[#6B7280] sm:text-base">
        Review clear technical scopes for printer fleets, production servers, and enterprise Wi-Fi
        networks—every engagement starts with live engineer diagnosis before billing.
      </p>
    </div>
  );
};
