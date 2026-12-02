import type { PaymentStatus, OnboardingStatus, ConversationStatus } from '@/types/domain.types';

export function formatCurrency(amount: number | null, currency = 'USD'): string {
  if (amount === null || Number.isNaN(amount)) {
    return 'Scope Quote (Pending)';
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(date);
}

export function formatDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getPaymentStatusLabel(status: PaymentStatus): string {
  const map: Record<PaymentStatus, string> = {
    order_creation: 'Order Created',
    payment_processing: 'Processing',
    payment_pending: 'Pending Confirmation',
    payment_verification: 'Verifying Status',
    payment_successful: 'Verified & Paid',
    payment_failed: 'Payment Failed',
    payment_cancelled: 'Cancelled',
    network_failure: 'Network Error',
  };
  return map[status];
}

export function getOnboardingStatusLabel(status: OnboardingStatus): string {
  const map: Record<OnboardingStatus, string> = {
    not_started: 'Not Started',
    in_progress: 'In Progress',
    completed: 'Completed',
  };
  return map[status];
}

export function getConversationStatusLabel(status: ConversationStatus): string {
  const map: Record<ConversationStatus, string> = {
    active: 'Active',
    escalated: 'Escalated to Human',
    resolved: 'Resolved',
  };
  return map[status];
}
