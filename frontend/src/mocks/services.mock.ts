import type { CorporateService } from '@/types/domain.types';

/**
 * Provisional placeholder catalog for Lin and S Corporation.
 * All prices, timelines, and deliverables marked `isPlaceholder: true`
 * must be replaced with corporate-approved service definitions via GET /api/services.
 */
export const MOCK_SERVICES: CorporateService[] = [
  {
    id: 'svc-lin-advisory-01',
    slug: 'corporate-operations-advisory',
    name: 'Corporate Operations Advisory',
    category: 'Advisory & Strategy',
    iconName: 'compass',
    shortDescription:
      'Placeholder scope: Structured operational assessment and executive governance alignment for growing business units.',
    detailedDescription:
      'Development placeholder description for Lin and S Corporation. Designed to evaluate internal reporting workflows, stakeholder accountability, and cross-functional service readiness prior to scale.',
    keyFeatures: [
      'Executive discovery & diagnostic brief (Placeholder)',
      'Governance & accountability matrix review',
      'Prioritized 90-day operational roadmap',
      'Dedicated onboarding & progress tracking',
    ],
    inclusions: [
      'Five-question structured business intake',
      'Stakeholder alignment documentation package',
      'Scheduled executive readout & milestone sign-off',
    ],
    pricing: {
      amount: 1250,
      currency: 'USD',
      billingLabel: 'Placeholder Engagement Fee',
      isPlaceholder: true,
    },
    estimatedTimeline: '2–3 Business Weeks (Indicative)',
    isPlaceholder: true,
    isActive: true,
  },
  {
    id: 'svc-lin-compliance-02',
    slug: 'client-intake-compliance-setup',
    name: 'Client Intake & Compliance Readiness',
    category: 'Governance & Risk',
    iconName: 'shield',
    shortDescription:
      'Placeholder scope: Standardized client onboarding controls, policy documentation, and audit-ready intake workflows.',
    detailedDescription:
      'Development placeholder description for Lin and S Corporation. Establishes repeatable customer verification checklists, escalation pathways, and documented compliance handoffs.',
    keyFeatures: [
      'Standardized intake & verification framework (Placeholder)',
      'Documented escalation and SLA workflow',
      'Cross-department handoff checklist',
      'Post-onboarding audit readiness summary',
    ],
    inclusions: [
      'Structured five-question onboarding configuration',
      'Standard operating procedure (SOP) draft kit',
      'Two review cycles with assigned specialist',
    ],
    pricing: {
      amount: 1850,
      currency: 'USD',
      billingLabel: 'Placeholder Fixed Package',
      isPlaceholder: true,
    },
    estimatedTimeline: '3–4 Business Weeks (Indicative)',
    isPlaceholder: true,
    isActive: true,
  },
  {
    id: 'svc-lin-workflow-03',
    slug: 'process-modernization-blueprint',
    name: 'Enterprise Workflow Modernization',
    category: 'Operations & Delivery',
    iconName: 'workflow',
    shortDescription:
      'Placeholder scope: End-to-end mapping of manual client service bottlenecks into structured digital processes.',
    detailedDescription:
      'Development placeholder description for Lin and S Corporation. Focuses on reducing turnaround latency between client acquisition, payment confirmation, and service delivery teams.',
    keyFeatures: [
      'Current-state service delivery mapping (Placeholder)',
      'Target-state architecture & CRM handoff design',
      'Exception and human-escalation routing plan',
      'KPI measurement definition sheet',
    ],
    inclusions: [
      'Discovery questionnaire synthesis',
      'Annotated process blueprint documentation',
      'Implementation readiness briefing',
    ],
    pricing: {
      amount: 2400,
      currency: 'USD',
      billingLabel: 'Placeholder Engagement Fee',
      isPlaceholder: true,
    },
    estimatedTimeline: '4 Business Weeks (Indicative)',
    isPlaceholder: true,
    isActive: true,
  },
  {
    id: 'svc-lin-analytics-04',
    slug: 'executive-reporting-architecture',
    name: 'Executive Reporting & CRM Alignment',
    category: 'Analytics & Insights',
    iconName: 'barChart',
    shortDescription:
      'Placeholder scope: Leadership visibility standards covering order velocity, client onboarding, and service SLAs.',
    detailedDescription:
      'Development placeholder description for Lin and S Corporation. Aligns operational KPIs across finance, client success, and delivery teams without duplicating manual spreadsheets.',
    keyFeatures: [
      'Executive KPI taxonomy & data dictionary (Placeholder)',
      'Order-to-onboarding funnel measurement',
      'Exception alerting criteria definition',
      'Quarterly executive review pack template',
    ],
    inclusions: [
      'Initial data & reporting gap assessment',
      'Metric definition workbook',
      'Leadership review session',
    ],
    pricing: {
      amount: 1600,
      currency: 'USD',
      billingLabel: 'Placeholder Package Rate',
      isPlaceholder: true,
    },
    estimatedTimeline: '2–3 Business Weeks (Indicative)',
    isPlaceholder: true,
    isActive: true,
  },
  {
    id: 'svc-lin-retainer-05',
    slug: 'dedicated-corporate-service-desk',
    name: 'Dedicated Corporate Service Desk',
    category: 'Client Operations',
    iconName: 'briefcase',
    shortDescription:
      'Placeholder scope: Ongoing structured client assistance, priority escalation handling, and quarterly reviews.',
    detailedDescription:
      'Development placeholder description for Lin and S Corporation. Provides continuous structured support following onboarding completion with documented SLA response windows.',
    keyFeatures: [
      'Dedicated advisory ticket & escalation path (Placeholder)',
      'Monthly service health review',
      'Priority onboarding updates for new subsidiaries',
      'Direct specialist escalation channel',
    ],
    inclusions: [
      'Full onboarding intake & baseline setup',
      'Monthly structured executive digest',
      'Dedicated point-of-contact coordination',
    ],
    pricing: {
      amount: 950,
      currency: 'USD',
      billingLabel: 'Placeholder Monthly Retainer',
      isPlaceholder: true,
    },
    estimatedTimeline: 'Ongoing / Immediate Onboarding',
    isPlaceholder: true,
    isActive: true,
  },
  {
    id: 'svc-lin-custom-06',
    slug: 'multi-entity-transformation-program',
    name: 'Multi-Entity Transformation Program',
    category: 'Enterprise Programs',
    iconName: 'layers',
    shortDescription:
      'Placeholder scope: Tailored multi-department advisory and onboarding program for complex corporate groups.',
    detailedDescription:
      'Development placeholder description for Lin and S Corporation. Structured for organizations requiring coordinated rollout across multiple business units, compliance regimes, or regional offices.',
    keyFeatures: [
      'Cross-entity stakeholder scoping (Placeholder)',
      'Phased rollout & milestone governance',
      'Executive steering committee cadence',
      'Custom SLA & reporting alignment',
    ],
    inclusions: [
      'Comprehensive five-stage intake & discovery',
      'Dedicated program lead assignment',
      'Custom delivery charter & milestone tracker',
    ],
    pricing: {
      amount: null,
      currency: 'USD',
      billingLabel: 'Custom Corporate Quote (Pending)',
      isPlaceholder: true,
    },
    estimatedTimeline: '6–10 Business Weeks (Indicative)',
    isPlaceholder: true,
    isActive: true,
  },
];
