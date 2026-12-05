import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BrandLogo } from '@/components/common/BrandLogo';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { ErrorState } from '@/components/common/StateFeedback';
import { type ExtendedPaymentUiState } from '@/components/checkout/PaymentStatePanel';
import { PaymentReceiptView } from '@/components/checkout/PaymentReceiptView';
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
    }
  }, [verifiedStatus, setVerifiedOrderId]);

  const effectiveState: ExtendedPaymentUiState =
    uiOverride ??
    (isError && error instanceof ApiClientError && error.isNetworkError
      ? 'network_failure'
      : verifiedStatus?.paymentStatus ?? 'payment_verification');

  return (
    <div className="min-h-screen bg-[#D5D9E0]/65">
      <header className="print-hidden border-b border-slate-300 bg-white">
        <div className="mx-auto flex h-20 max-w-container items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="Return to home">
            <BrandLogo />
          </Link>

          <Link
            to="/#services"
            className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-600 transition-colors hover:text-navy-900"
          >
            Back to Services
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-container px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        {!orderId ? (
          <div className="mx-auto max-w-3xl">
            <ErrorState
              title="Missing Order Reference"
              description="No order identifier was provided for payment verification. Please select a service to begin checkout."
              onRetry={() => navigate('/#services')}
            />
          </div>
        ) : isLoading ? (
          <LoadingSpinner label="Retrieving backend-verified payment status..." />
        ) : isError && !(error instanceof ApiClientError && error.isNetworkError) ? (
          <div className="mx-auto max-w-3xl">
            <ErrorState
              title="Unable to Verify Payment"
              description={error instanceof Error ? error.message : 'Order record not found.'}
              onRetry={() => refetch()}
            />
          </div>
        ) : (
          <div className="space-y-6">
            {effectiveState === 'payment_successful' && (
              <div className="print-hidden rounded-sm border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-950">
                Payment confirmed by backend. Review or print your official payment receipt below,
                or continue directly to your five-question onboarding portal.
              </div>
            )}

            <PaymentReceiptView
              uiState={effectiveState}
              orderId={verifiedStatus?.orderId ?? orderId}
              orderNumber={verifiedStatus?.orderNumber}
              serviceId={verifiedStatus?.serviceId}
              serviceName={verifiedStatus?.serviceName}
              customerName={verifiedStatus?.customerName}
              customerEmail={verifiedStatus?.customerEmail}
              companyName={verifiedStatus?.companyName}
              subtotal={verifiedStatus?.subtotal}
              taxAmount={verifiedStatus?.taxAmount}
              finalPayableAmount={verifiedStatus?.finalPayableAmount}
              currency={verifiedStatus?.currency}
              provider={verifiedStatus?.paymentProvider}
              createdAt={verifiedStatus?.createdAt}
              verifiedAt={verifiedStatus?.verifiedAt}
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
              <div className="print-hidden rounded-sm border border-slate-300 bg-white p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Demo Mode State Inspector (VITE_USE_MOCK_API=true)
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Inspect how the formal receipt and status panel handle every gateway state before
                  backend integration:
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
