import { env } from './env';

export interface LegalDocumentConfig {
  id: 'privacy' | 'terms' | 'refund';
  title: string;
  effectiveLabel: string;
  isPlaceholder: boolean;
  sections: Array<{ heading: string; body: string }>;
}

/**
 * Central corporate configuration for Lin and S Corporation.
 * Development placeholders are explicitly marked so corporate stakeholders
 * can replace them with final approved registry, contact, and legal copy prior to production.
 */
export const siteConfig = {
  companyName: env.appName,
  shortName: 'Novaline Labs',
  tagline: 'Learn • Build • Innovate — Technical Support & Infrastructure',
  contact: {
    email: 'support@novalinelabs.example.com',
    phone: '+1 (000) 555-0148',
    addressLine1: 'Corporate Headquarters (Address Pending Final Confirmation)',
    addressLine2: 'Suite 1400, Financial District',
    businessHours: 'Monday – Friday, 09:00 – 18:00 (Local Business Time)',
    isPlaceholder: true,
  },
  socialLinks: [
    { label: 'LinkedIn', href: 'https://www.linkedin.com', external: true },
    { label: 'X / Corporate Updates', href: 'https://x.com', external: true },
  ],
  paymentProviders: [
    {
      id: 'stripe',
      label: 'Card / Corporate Checkout (Provider Confirmation Pending)',
      note: 'Prepared for Stripe, Razorpay, or PayPal integration via backend order verification.',
    },
    {
      id: 'paypal',
      label: 'PayPal Checkout (Pending Confirmation)',
      note: 'Server-side order creation and capture flow supported.',
    },
    {
      id: 'razorpay',
      label: 'Razorpay Gateway (Pending Confirmation)',
      note: 'Server-side order verification supported.',
    },
  ] as const,
  legalDocuments: {
    privacy: {
      id: 'privacy',
      title: 'Privacy Policy (Provisional Template)',
      effectiveLabel: 'Development Placeholder — Pending Corporate Legal Review',
      isPlaceholder: true,
      sections: [
        {
          heading: '1. Data Collection & Purpose',
          body: 'Novaline Labs collects only the business contact, order, and onboarding details submitted voluntarily through service checkout, enquiry forms, and authorized onboarding workflows.',
        },
        {
          heading: '2. Payment Information Security',
          body: 'Raw payment card details are never stored or processed directly by this frontend application. All payment authorizations are processed by the approved payment gateway and verified exclusively by our backend services.',
        },
        {
          heading: '3. Retention & Access Requests',
          body: 'Final data retention periods, regional compliance clauses (such as GDPR or CCPA where applicable), and data controller contact records will be published upon legal sign-off prior to production launch.',
        },
      ],
    },
    terms: {
      id: 'terms',
      title: 'Terms & Conditions (Provisional Template)',
      effectiveLabel: 'Development Placeholder — Pending Corporate Legal Review',
      isPlaceholder: true,
      sections: [
        {
          heading: '1. Scope of Corporate Services',
          body: 'Services ordered through the Novaline Labs platform are governed by the selected service scope, onboarding responses, and formal statement of work confirmed after payment verification.',
        },
        {
          heading: '2. Client Onboarding Obligations',
          body: 'Upon verified payment completion, clients complete a mandatory five-question onboarding intake so our advisory and delivery teams have accurate operational context before engagement kickoff.',
        },
        {
          heading: '3. Intellectual Property & Confidentiality',
          body: 'Final governing law, arbitration, liability caps, and confidentiality clauses will be populated with approved corporate legal text before production release.',
        },
      ],
    },
    refund: {
      id: 'refund',
      title: 'Refund & Cancellation Policy (Provisional Template)',
      effectiveLabel: 'Development Placeholder — Pending Corporate Legal Review',
      isPlaceholder: true,
      sections: [
        {
          heading: '1. Cancellation Window',
          body: 'Requests to cancel an engagement prior to onboarding kickoff or resource allocation are reviewed through our backend administrative process in accordance with the approved corporate policy.',
        },
        {
          heading: '2. Refund Eligibility & Processing',
          body: 'Refund eligibility, partial-work deductions, and gateway settlement timelines depend on the selected payment provider and final approved corporate terms.',
        },
        {
          heading: '3. Assistance & Escalation',
          body: 'Clients requiring order amendments or cancellation reviews should contact our corporate desk with their verified Order ID.',
        },
      ],
    },
  } satisfies Record<'privacy' | 'terms' | 'refund', LegalDocumentConfig>,
};
