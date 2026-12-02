import type { OnboardingQuestion } from '@/types/domain.types';

export const PROVISIONAL_ONBOARDING_QUESTIONS: OnboardingQuestion[] = [
  {
    id: 'q1-company-name',
    order: 1,
    prompt: 'What is your company or business name?',
    helperText: 'Registered legal entity or trading name for your engagement record.',
    inputType: 'text',
    placeholder: 'e.g., Meridian Holdings Ltd.',
    required: true,
  },
  {
    id: 'q2-industry',
    order: 2,
    prompt: 'Which industry does your business operate in?',
    helperText: 'Helps our delivery team align regulatory and operational context.',
    inputType: 'select',
    options: [
      'Financial Services & Insurance',
      'Manufacturing & Supply Chain',
      'Enterprise Technology & SaaS',
      'Healthcare & Life Sciences',
      'Retail & Commercial Distribution',
      'Professional Services & Legal',
      'Other Corporate Sector',
    ],
    placeholder: 'Select your primary industry',
    required: true,
  },
  {
    id: 'q3-service-requirements',
    order: 3,
    prompt: 'What are your primary service requirements?',
    helperText: 'Summarize the core deliverables, workflows, or operational areas you need addressed.',
    inputType: 'textarea',
    placeholder: 'Describe your key operational requirements, scope priorities, or current bottlenecks...',
    required: true,
  },
  {
    id: 'q4-expected-outcome',
    order: 4,
    prompt: 'What is your expected outcome or business objective?',
    helperText: 'Define what a successful engagement looks like for your leadership team.',
    inputType: 'textarea',
    placeholder: 'e.g., Standardize client intake compliance, reduce turnaround time, establish governance...',
    required: true,
  },
  {
    id: 'q5-timeline-additional',
    order: 5,
    prompt: 'What is your preferred timeline, and do you have any additional requirements?',
    helperText: 'Include target milestones, internal review dates, or stakeholder constraints.',
    inputType: 'textarea',
    placeholder: 'e.g., Target kickoff within 2 weeks; weekly executive briefing required...',
    required: true,
  },
];

export const AI_SUGGESTED_FOLLOWUPS: string[] = [
  'Summarize my onboarding brief and recommended next steps',
  'What documentation should our team prepare before kickoff?',
  'How are delivery milestones and status updates communicated?',
  'Escalate this engagement to a human corporate advisor',
];
