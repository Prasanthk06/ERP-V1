export interface OperatingStandard {
  code: string;
  title: string;
  description: string;
}

export interface StoryChapter {
  id: string;
  code: string;
  eyebrow: string;
  title: string;
  summary: string;
  detail: string;
  metricLabel: string;
  metricValue: string;
  deliverable: string;
  checkpoints: string[];
}

export interface DeliveryPhase {
  step: string;
  phase: string;
  title: string;
  summary: string;
  deliverable: string;
}

export interface PracticeDirector {
  code: string;
  role: string;
  practice: string;
  focus: string;
  location: string;
}

export const EXPERTISE_AREAS = [
  'Operational Governance & Process Standardization',
  'Client Onboarding Architecture & Compliance Readiness',
  'Cross-Functional Workflow Modernization',
  'Executive Reporting & CRM Alignment',
] as const;

export const UNIQUE_PROPOSITIONS = [
  'Single continuous engagement path from service selection to structured intake',
  'Deterministic five-question business scoping prior to advisory allocation',
  'Backend-verified order integrity with transparent milestone visibility',
  'Dedicated escalation channel connecting clients directly with human advisors',
] as const;

export const OPERATING_STANDARDS: OperatingStandard[] = [
  {
    code: '01',
    title: 'Scope Traceability',
    description: 'Every service package maps directly to documented inclusions and milestones.',
  },
  {
    code: '02',
    title: 'Deterministic Intake',
    description: 'Five structured questions standardize client readiness before kickoff.',
  },
  {
    code: '03',
    title: 'CRM Continuity',
    description: 'Orders, payments, onboarding answers, and escalations stay unified.',
  },
];

export const CORE_VALUES = [
  {
    code: '01',
    name: 'Integrity',
    description: 'Server-verified commitments, transparent fee schedules, and candid scoping.',
  },
  {
    code: '02',
    name: 'Precision',
    description: 'Structured five-stage intake removes ambiguity prior to resource allocation.',
  },
  {
    code: '03',
    name: 'Accountability',
    description: 'Every client engagement preserves an auditable record and direct advisor path.',
  },
] as const;

export const INSTITUTIONAL_METRICS = [
  {
    value: '05',
    suffix: ' Stages',
    label: 'Deterministic Client Intake',
    note: 'Standardized pre-engagement business context capture',
  },
  {
    value: '100',
    suffix: '%',
    label: 'Server-Verified Orders',
    note: 'Authoritative backend calculation & payment confirmation',
  },
  {
    value: '04',
    suffix: ' Disciplines',
    label: 'Core Advisory Practices',
    note: 'Governance, compliance readiness, workflows & CRM alignment',
  },
  {
    value: '<24',
    suffix: ' Hours',
    label: 'Human Advisor Escalation',
    note: 'Direct executive desk response benchmark (indicative SLA)',
  },
] as const;

export const HERO_SPECIFICATIONS = [
  {
    code: 'SPEC-01',
    label: 'Commercial Governance',
    value: 'Documented Fixed & Quoted Scopes',
    status: 'Verified Architecture',
  },
  {
    code: 'SPEC-02',
    label: 'Payment Authorization',
    value: 'Authoritative Server-Side Capture',
    status: 'Zero Client Trust',
  },
  {
    code: 'SPEC-03',
    label: 'Client Readiness Intake',
    value: 'Five-Stage Persistent Questionnaire',
    status: 'Audit-Ready Schema',
  },
  {
    code: 'SPEC-04',
    label: 'Executive Escalation',
    value: 'Unified Human & AI Handoff Desk',
    status: 'Continuous Traceability',
  },
] as const;

export const ABOUT_STORY_CHAPTERS: StoryChapter[] = [
  {
    id: 'clarity',
    code: '01',
    eyebrow: 'INSTITUTIONAL THESIS',
    title: 'Clarity before complexity.',
    summary:
      'Most advisory engagements stall during handoff—between commercial agreement, intake questionnaires, and operational kickoff.',
    detail:
      'Lin and S Corporation eliminates fragmented onboarding spreadsheets by coupling transparent service specifications directly to verified checkout and structured intake.',
    metricLabel: 'Handoff Architecture',
    metricValue: 'Single Thread',
    deliverable: 'Unified Commercial-to-Delivery Spine',
    checkpoints: [
      'Explicitly defined service deliverables before checkout',
      'Zero orphaned spreadsheets or disconnected email threads',
      'Live milestone visibility anchored to verified Order ID',
    ],
  },
  {
    id: 'scoping',
    code: '02',
    eyebrow: 'DETERMINISTIC SCOPING',
    title: 'Five structured questions set the baseline.',
    summary:
      'Before an advisor allocates specialist hours, leadership context must be captured with zero ambiguity.',
    detail:
      'Our two-stage onboarding system records organizational profile, regulatory posture, target milestones, and priority bottlenecks before transitioning cleanly into guided follow-up or advisor review.',
    metricLabel: 'Intake Protocol',
    metricValue: '5-Point Schema',
    deliverable: 'Resumable Client Readiness Dossier',
    checkpoints: [
      'Persistent answer state saved across client sessions',
      'Departmental scope & operational priority classification',
      'Automatic briefing compilation for assigned principals',
    ],
  },
  {
    id: 'integrity',
    code: '03',
    eyebrow: 'COMMERCIAL GOVERNANCE',
    title: 'Backend-verified order & CRM continuity.',
    summary:
      'Commercial commitments, payment states, onboarding transcripts, and client escalations live on one auditable spine.',
    detail:
      'Whether engaging a fixed-scope Operations Advisory package or scoping a Multi-Entity Transformation Program, every authorization is validated authoritatively by backend services.',
    metricLabel: 'Audit Continuity',
    metricValue: 'End-to-End',
    deliverable: 'Immutable Transaction & Intake Ledger',
    checkpoints: [
      'Server-side tax, subtotal, and settlement verification',
      'Unified CRM timeline linking payments to onboarding logs',
      'Clear separation of provisional placeholders from live contracts',
    ],
  },
  {
    id: 'stewardship',
    code: '04',
    eyebrow: 'HUMAN STEWARDSHIP',
    title: 'Technology accelerates; advisors own the outcome.',
    summary:
      'Structured software organizes client context cleanly, while seasoned corporate operators remain directly accountable at every stage.',
    detail:
      'Every client session maintains an immediate Human Escalation channel so executive teams retain direct partner access from kickoff charter through quarterly review.',
    metricLabel: 'Advisory Accountability',
    metricValue: 'Direct Partner Access',
    deliverable: 'Executive Escalation & Sign-Off Desk',
    checkpoints: [
      'One-click transition from AI-assisted intake to human specialist',
      'Documented escalation timestamps inside administrative CRM',
      'Dedicated governance review cadence for enterprise retainers',
    ],
  },
];

export const DELIVERY_TIMELINE: DeliveryPhase[] = [
  {
    step: 'Phase 01',
    phase: 'Service Alignment',
    title: 'Transparent Package Selection',
    summary:
      'Corporate stakeholders review documented inclusions, indicative timelines, and commercial terms across our six core practice offerings.',
    deliverable: 'Confirmed Service Scope Charter',
  },
  {
    step: 'Phase 02',
    phase: 'Order Verification',
    title: 'Authoritative Checkout & Confirmation',
    summary:
      'Order subtotals, tax calculations, and payment gateway captures are validated server-side prior to unlocking the client onboarding workspace.',
    deliverable: 'Verified Order Reference & Receipt',
  },
  {
    step: 'Phase 03',
    phase: 'Structured Intake',
    title: 'Five-Question Readiness Protocol',
    summary:
      'Clients complete our deterministic scoping interview—persisted across sessions—capturing operational maturity, compliance timelines, and key stakeholders.',
    deliverable: 'Baseline Organizational Dossier',
  },
  {
    step: 'Phase 04',
    phase: 'Execution & Escalation',
    title: 'Advisor Delivery & CRM Traceability',
    summary:
      'Practice leads review completed dossiers in our unified CRM workspace, coordinate milestone delivery, and maintain live AI-assisted or human support continuity.',
    deliverable: 'Executive Milestone & Audit Log',
  },
];

export const PRACTICE_LEADERSHIP: PracticeDirector[] = [
  {
    code: 'DIR-01',
    role: 'Managing Principal, Corporate Strategy',
    practice: 'Corporate Operations Advisory',
    focus: 'Operating model restructuring, subsidiary alignment, and board-level governance charters.',
    location: 'Financial District HQ (Placeholder)',
  },
  {
    code: 'DIR-02',
    role: 'Head of Governance & Intake Systems',
    practice: 'Compliance & Readiness',
    focus: 'Audit-ready onboarding protocols, KYC/KYB readiness standards, and control documentation.',
    location: 'Compliance & Risk Desk (Placeholder)',
  },
  {
    code: 'DIR-03',
    role: 'Director, Enterprise Delivery & CRM',
    practice: 'Workflow Modernization',
    focus: 'Cross-functional handoff automation, SLA instrumentation, and executive telemetry.',
    location: 'Delivery Operations Desk (Placeholder)',
  },
];
