# Lin and S Corporation — Frontend Platform

Production-ready React + TypeScript Single Page Application for **Lin and S Corporation**, encompassing the public corporate website, service catalog, backend-verified checkout & payment status flow, two-stage customer onboarding & AI portal, and protected Admin CRM dashboard.

> **Architecture Boundary:** This repository contains strictly the `frontend/` SPA. Backend REST APIs, database persistence, payment gateway verification, Slack notifications, and AI orchestration are implemented separately by the backend service.

---

## Tech Stack

- **Framework:** React 18, TypeScript, Vite
- **Styling:** Tailwind CSS (`Manrope` + `Inter` corporate typography)
- **Routing:** React Router DOM v6 (lazy-loaded private/admin routes)
- **State & Data:** Zustand (client UI context), TanStack Query (server cache), Axios (centralized REST client)
- **Forms & Validation:** React Hook Form + Zod
- **Animations & Icons:** GSAP (hero entrance), Motion (component & accordion transitions), Lucide React
- **Analytics & Notifications:** Recharts, Sonner, React Markdown (`remark-gfm`, safe rendering without raw HTML)
- **Testing:** Vitest, React Testing Library, Playwright

---

## Quick Start

```bash
cd frontend
npm install
npm run dev
```

### Required Verification Commands

```bash
npm run lint    # TypeScript typecheck (tsc --noEmit)
npm test        # Vitest unit & integration suite
npm run build   # Production TypeScript + Vite bundle
npm run preview # Preview production build locally
```

---

## Environment Configuration

Copy `.env.example` to `.env` and adjust as needed:

```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_USE_MOCK_API=true
VITE_APP_NAME=Lin and S Corporation
VITE_ENABLE_AI_CHAT=true
VITE_ENABLE_ADMIN_SERVICE_MANAGEMENT=true
VITE_SHOW_TESTIMONIALS=false
VITE_PUBLIC_SITE_URL=https://www.linandscorp.example.com
```

> **Security Note:** All `VITE_*` variables are bundled into browser JavaScript. Never place private keys, payment secrets, or Slack webhooks in `.env`.

### Mock / Demonstration Mode (`VITE_USE_MOCK_API=true`)

When `VITE_USE_MOCK_API=true`, all services in `src/services/` resolve against local mock state (`src/mocks/db.mock.ts`) so the complete flow can be demonstrated without a running backend:

- **Placeholder Catalog & Legal Copy:** Service pricing, timelines, office contact placeholders, and provisional legal templates are clearly labeled for review prior to production release.
- **Testimonials Gating:** `TestimonialsSection` stays hidden until approved content is supplied and `VITE_SHOW_TESTIMONIALS=true`.
- **Payment State Testing:** Checkout and `/payment/status` include a Demo Outcome selector / state inspector in mock mode to exercise all 9 payment UI states (`order_creation`, `payment_processing`, `payment_pending`, `payment_verification`, `payment_successful`, `payment_failed`, `payment_cancelled`, `network_failure`, `retry_payment`).
- **Admin CRM Demo Login:**
  - Email: `admin@linandscorp.example.com`
  - Password: `AdminDemo@2026`

Set `VITE_USE_MOCK_API=false` before deploying to production.

---

## Available Client Routes

| Route | Access | Purpose |
|---|---|---|
| `/` | Public | Corporate SPA (`#about`, `#services`, `#how-it-works`, `#faq`, `#contact`) |
| `/checkout` | Public | Service checkout, billing details, order creation |
| `/payment/status` | Public | Backend-verified payment status & onboarding transition |
| `/chat` | Payment-Verified | Stage 1 (5 mandatory questions) + Stage 2 (AI assistant & escalation) |
| `/admin/login` | Public | Admin CRM authentication |
| `/admin/dashboard` | Protected Admin | KPI metrics, Recharts analytics, recent activity |
| `/admin/customers` | Protected Admin | Searchable, filterable, paginated customer directory & dossier |
| `/admin/services` | Protected Admin | Service catalog CRUD & visibility toggles |
| `/admin/orders` | Protected Admin | Order tracking & details drawer |
| `/admin/payments` | Protected Admin | Payment transactions & permission-aware refund state |
| `/admin/onboarding` | Protected Admin | 5-question intake progress & response inspector |
| `/admin/conversations` | Protected Admin | Client chat transcripts & human escalation queue |
| `/admin/settings` | Protected Admin | Runtime flags, session info, demo reset |

---

## Folder Architecture

```text
frontend/
├── public/
│   ├── logos/             # Brand mark SVG
│   ├── _redirects         # Static host SPA fallback (Netlify/Cloudflare)
│   ├── robots.txt         # Excludes /checkout, /payment/, /chat, /admin/ from indexing
│   └── sitemap.xml
├── docs/
│   └── API_CONTRACT.md    # Backend handover REST contract
├── src/
│   ├── components/
│   │   ├── ui/            # Reusable design primitives (Button, Input, Select, Textarea, Modal, Badge, ConfirmDialog)
│   │   ├── common/        # BrandLogo, ErrorBoundary, SkeletonLoader, StateFeedback, StatusBadge, LegalModal
│   │   ├── layout/        # Navbar, Footer
│   │   ├── website/       # Hero, About, Services, ServiceDetailDrawer, WhyChooseUs, HowItWorks, Testimonials, FAQ, Contact
│   │   ├── checkout/      # PaymentStatePanel (9 payment states)
│   │   ├── chatbot/       # ChatMarkdown, HumanEscalationModal
│   │   └── dashboard/     # AdminLayout, ProtectedAdminRoute, PaginationControls
│   ├── config/            # env.ts, site.config.ts
│   ├── constants/         # navigation.constants.ts, onboarding.constants.ts
│   ├── hooks/             # useScrollSpy.ts, useReducedMotionPreference.ts
│   ├── mocks/             # services.mock.ts, crm.mock.ts, db.mock.ts
│   ├── pages/             # public/, checkout/, payment/, chatbot/, admin/
│   ├── routes/            # AppRouter.tsx (lazy code splitting)
│   ├── schemas/           # Zod validation schemas
│   ├── services/          # api.ts, auth, customer, payment, onboarding, chatbot, admin services
│   ├── store/             # Zustand store
│   ├── styles/            # Tailwind CSS base & typography tokens
│   ├── types/             # api.types.ts, domain.types.ts
│   └── utils/             # cn.ts, formatters.ts
└── tests/
    ├── unit/              # Vitest + React Testing Library specs
    └── e2e/               # Playwright E2E specs
```

---

## Deployment Notes

`public/_redirects` and `vercel.json` are included so static hosts route `/checkout`, `/payment/status`, `/chat`, and `/admin/*` back to `index.html` cleanly on direct visits or page refreshes.

For backend integration instructions, refer to [docs/API_CONTRACT.md](./docs/API_CONTRACT.md).
