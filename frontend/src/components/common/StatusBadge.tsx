import React from 'react';
import { Badge, type BadgeProps } from '@/components/ui/Badge';
import type { ConversationStatus, OnboardingStatus, PaymentStatus } from '@/types/domain.types';
import {
  getConversationStatusLabel,
  getOnboardingStatusLabel,
  getPaymentStatusLabel,
} from '@/utils/formatters';

const PAYMENT_VARIANTS: Record<PaymentStatus, BadgeProps['variant']> = {
  order_creation: 'neutral',
  payment_processing: 'blue',
  payment_pending: 'warning',
  payment_verification: 'blue',
  payment_successful: 'success',
  payment_failed: 'danger',
  payment_cancelled: 'neutral',
  network_failure: 'danger',
};

const ONBOARDING_VARIANTS: Record<OnboardingStatus, BadgeProps['variant']> = {
  not_started: 'neutral',
  in_progress: 'blue',
  completed: 'success',
};

const CONVERSATION_VARIANTS: Record<ConversationStatus, BadgeProps['variant']> = {
  active: 'blue',
  escalated: 'warning',
  resolved: 'success',
};

export const PaymentStatusBadge: React.FC<{ status: PaymentStatus }> = ({ status }) => (
  <Badge variant={PAYMENT_VARIANTS[status]}>{getPaymentStatusLabel(status)}</Badge>
);

export const OnboardingStatusBadge: React.FC<{ status: OnboardingStatus }> = ({ status }) => (
  <Badge variant={ONBOARDING_VARIANTS[status]}>{getOnboardingStatusLabel(status)}</Badge>
);

export const ConversationStatusBadge: React.FC<{ status: ConversationStatus }> = ({ status }) => (
  <Badge variant={CONVERSATION_VARIANTS[status]}>{getConversationStatusLabel(status)}</Badge>
);
