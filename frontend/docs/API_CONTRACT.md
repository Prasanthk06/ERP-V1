# Lin and S Corporation — Frontend API Integration Contract

This document defines the REST API contract expected by the React frontend (`frontend/src/services/`).

## Base URL & Conventions

- Configured via `VITE_API_BASE_URL` (example: `http://localhost:5000/api`).
- All endpoint paths in the Axios client omit `/api` so `/api` is never duplicated.
- Mock mode (`VITE_USE_MOCK_API=true`) must be set to `false` in production builds.
- Admin endpoints (`/admin/*`) send `Authorization: Bearer <token>` from session/local storage.
- Never place secrets, Slack webhooks, payment gateway secret keys, or LLM keys in `VITE_*` variables.

## Standard Response Envelope

### Success
```json
{
  "success": true,
  "data": {},
  "message": "Optional status note",
  "meta": {
    "page": 1,
    "pageSize": 10,
    "totalItems": 42,
    "totalPages": 5
  }
}
```

### Error
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable error description",
    "details": {
      "email": ["Enter a valid corporate email address."]
    }
  }
}
```

## Public, Checkout & Onboarding Endpoints

| Method | Path (relative to `VITE_API_BASE_URL`) | Purpose |
|---|---|---|
| `GET` | `/services` | List active corporate services |
| `GET` | `/services/:serviceId` | Retrieve detailed service specification |
| `POST` | `/contact/enquiries` | Submit public contact enquiry (`referenceId` returned) |
| `POST` | `/customers` | Create or resolve customer profile |
| `POST` | `/checkout/create-order` | Create backend order and compute authoritative subtotal, tax, and final payable amount |
| `POST` | `/checkout/capture-order` | Capture/confirm payment with approved gateway (Stripe/PayPal/Razorpay) |
| `GET` | `/checkout/status/:orderId` | Authoritative backend-verified payment status (`payment_successful`, `payment_pending`, `payment_failed`, `payment_cancelled`) |
| `GET` | `/orders/:orderId` | Retrieve order summary |
| `GET` | `/onboarding/questions` | Fetch the 5 mandatory Stage 1 questions |
| `POST` | `/onboarding/session` | Initialize or resume onboarding session for a verified paid order |
| `POST` | `/onboarding/answer` | Persist single onboarding question answer and recompute completion % |
| `GET` | `/onboarding/progress/:sessionId` | Resume previously saved onboarding progress |

## AI Conversation & Escalation Endpoints (Subject to Company Approval)

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/chatbot/history/:sessionId` | Restore Stage 2 conversation messages |
| `POST` | `/chatbot/message` | Send prompt to backend AI orchestrator (supports `AbortSignal` cancellation) |
| `POST` | `/chatbot/escalate` | Log human advisor escalation and notify backend Slack/CRM workflows |

## Admin CRM Endpoints (Requires Backend Auth)

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/admin/auth/login` | Authenticate administrator and issue bearer token |
| `GET` | `/admin/auth/me` | Validate active session and return user permissions |
| `POST` | `/admin/auth/logout` | Invalidate administrator session |
| `GET` | `/admin/dashboard` | Retrieve KPI metrics, revenue series, customer growth, and payment distribution |
| `GET` | `/admin/customers` | Paginated, searchable, filterable customer list |
| `GET` | `/admin/orders` | Paginated order records |
| `GET` | `/admin/payments` | Paginated gateway transactions |
| `GET` | `/admin/onboarding` | Paginated 5-question onboarding records |
| `GET` | `/admin/conversations` | Paginated client conversation histories & escalations |
| `GET` | `/admin/services` | Full service catalog (active & inactive) |
| `POST` | `/admin/services` | Create or update corporate service |
| `PATCH` | `/admin/services/:serviceId` | Toggle active/inactive status |
| `GET` | `/admin/notifications` | Retrieve CRM notifications |
| `POST` | `/admin/notifications/mark-read` | Mark all notifications as read |
