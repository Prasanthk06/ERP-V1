export interface NavSectionItem {
  id: string;
  label: string;
  href: string;
}

export const PUBLIC_NAV_ITEMS: NavSectionItem[] = [
  { id: 'home', label: 'Home', href: '/#home' },
  { id: 'about', label: 'About Us', href: '/#about' },
  { id: 'services', label: 'Services', href: '/#services' },
  { id: 'how-it-works', label: 'How It Works', href: '/#how-it-works' },
  { id: 'faq', label: 'FAQ', href: '/#faq' },
  { id: 'contact', label: 'Contact', href: '/#contact' },
];

export const FAQ_ITEMS = [
  {
    id: 'faq-services',
    question: 'What corporate services does Lin and S Corporation provide?',
    answer:
      'Lin and S Corporation offers structured corporate advisory, client operations setup, compliance workflow readiness, and business transformation packages. Specific service scopes and finalized pricing in this environment are marked as configurable placeholders until confirmed by corporate leadership.',
  },
  {
    id: 'faq-pricing',
    question: 'How is service pricing structured and confirmed?',
    answer:
      'Each service package lists an indicative placeholder rate or custom scope indicator. During checkout, final subtotal, applicable taxes, and total payable amount are calculated and returned authoritatively by the backend order service before payment authorization.',
  },
  {
    id: 'faq-payment',
    question: 'Which payment methods and gateways are supported?',
    answer:
      'The checkout architecture is built to integrate seamlessly with approved corporate payment providers such as Stripe, PayPal, or Razorpay. Final payment confirmation is always verified server-side; the frontend never marks a payment successful independently.',
  },
  {
    id: 'faq-onboarding',
    question: 'What happens immediately after payment is verified?',
    answer:
      'Once the backend confirms payment success, you are transitioned directly to the Lin and S Corporation Onboarding Portal. You will answer five mandatory intake questions to establish your business context before entering optional AI-assisted guidance or human specialist handoff.',
  },
  {
    id: 'faq-delivery',
    question: 'How are service timelines and deliverables managed?',
    answer:
      'Indicative timelines are displayed on each service specification. Following completion of your five onboarding questions, your dedicated advisor confirms milestone schedules, documentation checklists, and review cadence.',
  },
  {
    id: 'faq-support',
    question: 'How can our team reach human support or escalate an active order?',
    answer:
      'Clients inside the Onboarding & Assistance Portal can trigger a direct Human Support Escalation at any time. Prospective clients can also submit structured enquiries through the Contact section with their preferred service interest.',
  },
  {
    id: 'faq-refunds',
    question: 'What is the cancellation and refund procedure?',
    answer:
      'Cancellations and refund requests are governed by the finalized corporate Refund & Cancellation Policy and processed strictly through backend-authorized administrative workflows tied to your verified Order ID.',
  },
];
