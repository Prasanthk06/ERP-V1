import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BrandLogo } from '@/components/common/BrandLogo';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { ErrorState } from '@/components/common/StateFeedback';
import {
  PaymentStatePanel,
  type ExtendedPaymentUiState,
} from '@/components/checkout/PaymentStatePanel';
import { env } from '@/config/env';
import { updateMockOrderPaymentStatus } from '@/mocks/db.mock';
import { ApiClientError } from '@/services/api';
import { paymentService } from '@/services/payment.service';
import { useAppStore } from '@/store/useAppStore';

export const PaymentStatusPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const orderId = searchParams.get('orderId') || '';

  const setVerifiedOrderId = useAppStore((s) => s.setVerifiedOrderId);
  const [uiOverride, setUiOverride] = useState<ExtendedPaymentUiState | null>(null);
  const [autoRedirectSeconds, setAutoRedirectSeconds] = useState<number | null>(null);

  const {
    data: verifiedStatus,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['payment-status', orderId],
    queryFn: () => paymentService.getVerifiedPaymentStatus(orderId),
    enabled: Boolean(orderId),
    retry: false,
  });

  useEffect(() => {
    if (verifiedStatus?.paymentStatus === 'payment_successful') {
      setVerifiedOrderId(verifiedStatus.orderId);
      setAutoRedirectSeconds(3);
    }
  }, [verifiedStatus, setVerifiedOrderId]);

  useEffect(() => {
    if (autoRedirectSeconds === null || autoRedirectSeconds <= 0) return;
    const timer = setTimeout(() => {
      setAutoRedirectSeconds((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [autoRedirectSeconds]);

  useEffect(() => {
    if (autoRedirectSeconds === 0 && verifiedStatus?.orderId) {
      navigate(`/chat?orderId=${encodeURIComponent(verifiedStatus.orderId)}`);
    }
  }, [autoRedirectSeconds, verifiedStatus, navigate]);

  const effectiveState: ExtendedPaymentUiState =
    uiOverride ??
    (isError && error instanceof ApiClientError && error.isNetworkError
      ? 'network_failure'
      : verifiedStatus?.paymentStatus ?? 'payment_verification');

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-20 max-w-container items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="Return to home">
            <BrandLogo />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        {!orderId ? (
          <ErrorState
            title="Missing Order Reference"
            description="No order identifier was provided for payment verification. Please select a service to begin checkout."
            onRetry={() => navigate('/#services')}
          />
        ) : isLoading ? (
          <LoadingSpinner label="Retrieving backend-verified payment status..." />
        ) : isError && !(error instanceof ApiClientError && error.isNetworkError) ? (
          <ErrorState
            title="Unable to Verify Payment"
            description={error instanceof Error ? error.message : 'Order record not found.'}
            onRetry={() => refetch()}
          />
        ) : (
          <div className="space-y-6">
            {verifiedStatus?.paymentStatus === 'payment_successful' && autoRedirectSeconds !== null && (
              <div className="border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
                Payment confirmed by backend. Redirecting to Customer Onboarding Portal in{' '}
                <span className="font-bold tabular-nums">{autoRedirectSeconds}s</span>...
              </div>
            )}

            <PaymentStatePanel
              uiState={effectiveState}
              orderNumber={verifiedStatus?.orderNumber}
              serviceName={verifiedStatus?.serviceName}
              amount={verifiedStatus?.finalPayableAmount}
              currency={verifiedStatus?.currency}
              provider={verifiedStatus?.paymentProvider}
              errorMessage={verifiedStatus?.failureReason}
              onProceedToOnboarding={() =>
                navigate(`/chat?orderId=${encodeURIComponent(orderId)}`)
              }
              onReverifyStatus={() => {
                setUiOverride(null);
                refetch();
              }}
              onRetryPayment={() => {
                setUiOverride('retry_payment');
                if (verifiedStatus?.serviceId) {
                  navigate(`/checkout?serviceId=${encodeURIComponent(verifiedStatus.serviceId)}`);
                } else {
                  navigate('/checkout');
                }
              }}
              onReturnToServices={() => navigate('/#services')}
            />

            {env.useMockApi && (
              <div className="border border-slate-200 bg-white p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Demo Mode State Inspector (VITE_USE_MOCK_API=true)
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Inspect how the payment status screen handles every gateway state before backend
                  integration:
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {(
                    [
                      'order_creation',
                      'payment_processing',
                      'payment_pending',
                      'payment_verification',
                      'payment_successful',
                      'payment_failed',
                      'payment_cancelled',
                      'network_failure',
                      'retry_payment',
                    ] as ExtendedPaymentUiState[]
                  ).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        if (
                          st !== 'retry_payment' &&
                          st !== 'network_failure' &&
                          orderId
                        ) {
                          updateMockOrderPaymentStatus(orderId, st);
                        }
                        setAutoRedirectSeconds(null);
                        setUiOverride(st);
                      }}
                      className="rounded-sm border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-navy-900 hover:border-navy-900"
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
