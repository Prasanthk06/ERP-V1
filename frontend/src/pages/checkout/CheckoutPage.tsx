import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  Check,
  CreditCard,
  Info,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/common/BrandLogo';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { ErrorState } from '@/components/common/StateFeedback';
import { LegalModal } from '@/components/common/LegalModal';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  PaymentStatePanel,
  type ExtendedPaymentUiState,
} from '@/components/checkout/PaymentStatePanel';
import {
  AcceptedRailsStrip,
  PaymentProviderLogo,
} from '@/components/checkout/PaymentBrandLogos';
import { env } from '@/config/env';
import { siteConfig, type LegalDocumentConfig } from '@/config/site.config';
import { checkoutCustomerSchema, type CheckoutCustomerFormValues } from '@/schemas/forms.schema';
import { customerService } from '@/services/customer.service';
import { paymentService } from '@/services/payment.service';
import { useAppStore } from '@/store/useAppStore';
import { formatCurrency } from '@/utils/formatters';
import type { OrderQuoteSummary, PaymentProvider, PaymentStatus } from '@/types/domain.types';

export const CheckoutPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const serviceIdParam = searchParams.get('serviceId');

  const selectedService = useAppStore((s) => s.selectedService);
  const setSelectedService = useAppStore((s) => s.setSelectedService);
  const setActiveOrderQuote = useAppStore((s) => s.setActiveOrderQuote);

  const [legalDoc, setLegalDoc] = useState<LegalDocumentConfig['id'] | null>(null);
  const [paymentPhase, setPaymentPhase] = useState<ExtendedPaymentUiState | null>(null);
  const [quote, setQuote] = useState<OrderQuoteSummary | null>(null);
  const [mockOutcome, setMockOutcome] = useState<PaymentStatus>('payment_successful');
  const [flowError, setFlowError] = useState<string | undefined>(undefined);

  const {
    data: services = [],
    isLoading: servicesLoading,
    isError: servicesError,
    refetch: refetchServices,
  } = useQuery({
    queryKey: ['public-services'],
    queryFn: () => customerService.getPublicServices(),
  });

  const activeService =
    services.find((s) => s.id === serviceIdParam) ||
    (selectedService && services.find((s) => s.id === selectedService.id)) ||
    services[0] ||
    null;

  useEffect(() => {
    if (activeService && activeService.id !== selectedService?.id) {
      setSelectedService(activeService);
    }
  }, [activeService, selectedService, setSelectedService]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CheckoutCustomerFormValues>({
    resolver: zodResolver(checkoutCustomerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      companyName: '',
      taxId: '',
      notes: '',
      paymentProvider: 'stripe',
    },
  });

  const chosenProvider = watch('paymentProvider');

  const executeOrderAndPayment = async (values: CheckoutCustomerFormValues) => {
    if (!activeService) return;
    setFlowError(undefined);
    setPaymentPhase('order_creation');

    try {
      const createdQuote = await paymentService.createOrder({
        serviceId: activeService.id,
        customer: {
          fullName: values.fullName,
          email: values.email,
          phone: values.phone,
          companyName: values.companyName,
          taxId: values.taxId,
          notes: values.notes,
        },
        paymentProvider: values.paymentProvider as PaymentProvider,
        acceptedTerms: values.acceptedTerms,
      });

      setQuote(createdQuote);
      setActiveOrderQuote(createdQuote);
      setPaymentPhase('payment_processing');

      const result = await paymentService.captureOrder(
        createdQuote.orderId,
        env.useMockApi ? mockOutcome : undefined
      );

      setPaymentPhase('payment_verification');
      const verified = await paymentService.getVerifiedPaymentStatus(result.orderId);

      navigate(`/payment/status?orderId=${encodeURIComponent(verified.orderId)}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to process checkout request.';
      setFlowError(message);
      setPaymentPhase('network_failure');
      toast.error(message);
    }
  };

  if (servicesLoading) {
    return <LoadingSpinner fullScreen label="Loading Lin and S Corporation checkout..." />;
  }

  if (servicesError || !activeService) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-16">
        <div className="mx-auto max-w-2xl">
          <ErrorState
            title="Checkout Unavailable"
            description="Could not load service catalog for checkout. Please verify connectivity."
            onRetry={() => refetchServices()}
          />
        </div>
      </div>
    );
  }

  const indicativeSubtotal = activeService.pricing.amount ?? 1500;
  const indicativeTax = Math.round(indicativeSubtotal * 0.08);
  const indicativeTotal = indicativeSubtotal + indicativeTax;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-20 max-w-container items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="Return to Lin and S Corporation home">
            <BrandLogo />
          </Link>
          <div className="flex items-center gap-4">
            <span className="hidden items-center gap-1.5 text-xs font-medium text-slate-600 sm:inline-flex">
              <Lock className="h-3.5 w-3.5 text-corporate-blue" aria-hidden="true" />
              Backend-Verified Order Checkout
            </span>
            <Link
              to="/#services"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-900 hover:text-corporate-blue"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Services
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-container px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-corporate-blue">
              Service Checkout
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold text-navy-900">
              Complete Order &amp; Initiate Payment
            </h1>
          </div>

          <div className="w-full sm:w-72">
            <label htmlFor="checkout-service-switcher" className="block text-xs font-medium text-slate-600 mb-1">
              Selected Service Package
            </label>
            <select
              id="checkout-service-switcher"
              value={activeService.id}
              onChange={(e) => {
                const found = services.find((s) => s.id === e.target.value);
                if (found) {
                  setSelectedService(found);
                  navigate(`/checkout?serviceId=${encodeURIComponent(found.id)}`, { replace: true });
                }
              }}
              className="block w-full rounded-sm border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 focus:border-corporate-blue focus:outline-none"
            >
              {services.map((svc) => (
                <option key={svc.id} value={svc.id}>
                  {svc.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {paymentPhase ? (
          <div className="mx-auto max-w-3xl">
            <PaymentStatePanel
              uiState={paymentPhase}
              orderNumber={quote?.orderNumber}
              serviceName={activeService.name}
              amount={quote?.finalPayableAmount ?? indicativeTotal}
              currency={activeService.pricing.currency}
              provider={chosenProvider}
              errorMessage={flowError}
              onRetryPayment={() => setPaymentPhase(null)}
              onReverifyStatus={() => {
                if (quote?.orderId) {
                  navigate(`/payment/status?orderId=${encodeURIComponent(quote.orderId)}`);
                }
              }}
              onReturnToServices={() => navigate('/#services')}
            />
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-6">
              <form
                onSubmit={handleSubmit(executeOrderAndPayment)}
                className="border border-slate-200 bg-white p-6 shadow-subtle sm:p-8 space-y-6"
                noValidate
              >
                <div className="border-b border-slate-100 pb-4">
                  <h2 className="font-display text-lg font-bold text-navy-900">
                    1. Customer &amp; Billing Information
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Used to create your customer profile and verified engagement record.
                  </p>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <Input
                    label="Full Name"
                    placeholder="Alex Mercer"
                    required
                    error={errors.fullName?.message}
                    {...register('fullName')}
                  />
                  <Input
                    label="Corporate Email"
                    type="email"
                    placeholder="alex@company.com"
                    required
                    error={errors.email?.message}
                    {...register('email')}
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <Input
                    label="Phone Number"
                    type="tel"
                    placeholder="+1 (000) 555-0190"
                    required
                    error={errors.phone?.message}
                    {...register('phone')}
                  />
                  <Input
                    label="Company / Business Name"
                    placeholder="Enterprise Holdings Inc."
                    required
                    error={errors.companyName?.message}
                    {...register('companyName')}
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <Input
                    label="Corporate Tax / VAT ID (Optional)"
                    placeholder="Optional billing registration"
                    error={errors.taxId?.message}
                    {...register('taxId')}
                  />
                </div>

                <Textarea
                  label="Order Notes (Optional)"
                  rows={2}
                  placeholder="Optional reference PO number or billing contact note..."
                  error={errors.notes?.message}
                  {...register('notes')}
                />

                <div className="border-t border-slate-100 pt-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-bold text-navy-900">
                      2. Payment Gateway Selection
                    </h2>
                    <Badge variant="warning">Provider Pending Confirmation</Badge>
                  </div>

                  <div className="space-y-3">
                    {siteConfig.paymentProviders.map((provider) => {
                      const isSelected = chosenProvider === provider.id;
                      return (
                        <label
                          key={provider.id}
                          className={`flex cursor-pointer items-start justify-between gap-4 border p-4 transition-all ${
                            isSelected
                              ? 'border-navy-900 bg-navy-50/40 shadow-subtle'
                              : 'border-slate-200 bg-white hover:border-slate-400'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <input
                              type="radio"
                              value={provider.id}
                              checked={isSelected}
                              onChange={() => setValue('paymentProvider', provider.id)}
                              className="mt-1 h-4 w-4 text-navy-900"
                            />
                            <div>
                              <p className="text-sm font-semibold text-navy-900">{provider.label}</p>
                              <p className="mt-0.5 text-xs text-slate-500">{provider.note}</p>
                            </div>
                          </div>
                          <div className="shrink-0 pt-0.5">
                            <PaymentProviderLogo provider={provider.id} />
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {env.useMockApi && (
                  <div className="border border-blue-200 bg-blue-50/70 p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-navy-900">
                      <Info className="h-4 w-4 text-corporate-blue" aria-hidden="true" />
                      Demonstration Mode: Simulated Gateway Outcome
                    </div>
                    <p className="text-xs text-slate-600">
                      Because <code>VITE_USE_MOCK_API=true</code>, select the simulated backend
                      payment outcome to test all payment states.
                    </p>
                    <select
                      aria-label="Simulated mock payment outcome"
                      value={mockOutcome}
                      onChange={(e) => setMockOutcome(e.target.value as PaymentStatus)}
                      className="block w-full rounded-sm border border-blue-300 bg-white px-3 py-2 text-xs font-medium text-navy-900"
                    >
                      <option value="payment_successful">Verified Payment Success (Proceed to Onboarding)</option>
                      <option value="payment_pending">Payment Pending Confirmation</option>
                      <option value="payment_failed">Payment Failed / Declined</option>
                      <option value="payment_cancelled">Payment Cancelled</option>
                      <option value="network_failure">Simulated Network Failure</option>
                    </select>
                  </div>
                )}

                <div className="border-t border-slate-100 pt-5 space-y-3">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 rounded-sm border-slate-300 text-navy-900"
                      {...register('acceptedTerms')}
                    />
                    <span className="text-xs leading-relaxed text-slate-600">
                      I accept the{' '}
                      <button
                        type="button"
                        onClick={() => setLegalDoc('terms')}
                        className="font-semibold text-corporate-blue underline"
                      >
                        Terms &amp; Conditions
                      </button>
                      ,{' '}
                      <button
                        type="button"
                        onClick={() => setLegalDoc('privacy')}
                        className="font-semibold text-corporate-blue underline"
                      >
                        Privacy Policy
                      </button>
                      , and{' '}
                      <button
                        type="button"
                        onClick={() => setLegalDoc('refund')}
                        className="font-semibold text-corporate-blue underline"
                      >
                        Refund &amp; Cancellation Policy
                      </button>{' '}
                      of {siteConfig.companyName}.
                    </span>
                  </label>
                  {errors.acceptedTerms && (
                    <p role="alert" className="text-xs font-medium text-red-600">
                      {errors.acceptedTerms.message}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-5">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
                    <span>No raw payment card credentials are stored in the browser.</span>
                  </div>
                  <Button type="submit" size="lg" isLoading={isSubmitting}>
                    <CreditCard className="h-4 w-4" aria-hidden="true" />
                    Proceed to Payment
                  </Button>
                </div>
              </form>
            </div>

            <aside className="lg:col-span-5">
              <div className="sticky top-8 border border-slate-200 bg-white p-6 shadow-subtle space-y-6">
                <div className="border-b border-slate-100 pb-4">
                  <Badge variant="navy">{activeService.category}</Badge>
                  <h2 className="mt-3 font-display text-xl font-bold text-navy-900">
                    {activeService.name}
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {activeService.shortDescription}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Package Inclusions
                  </p>
                  <ul className="mt-3 space-y-2">
                    {activeService.inclusions.map((inc) => (
                      <li key={inc} className="flex items-start gap-2 text-xs text-slate-700">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-corporate-blue" aria-hidden="true" />
                        <span>{inc}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-3 border-t border-slate-200 pt-4 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal {activeService.pricing.isPlaceholder ? '(Indicative)' : ''}</span>
                    <span className="font-medium tabular-nums">
                      {formatCurrency(indicativeSubtotal, activeService.pricing.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Applicable Taxes (Calculated by Backend)</span>
                    <span className="font-medium tabular-nums">
                      {formatCurrency(indicativeTax, activeService.pricing.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-3 font-display text-base font-bold text-navy-900">
                    <span>Final Payable Amount</span>
                    <span className="tabular-nums">
                      {formatCurrency(
                        quote?.finalPayableAmount ?? indicativeTotal,
                        activeService.pricing.currency
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Authoritative payable totals are returned by <code>POST /api/checkout/create-order</code>{' '}
                    and confirmed via <code>GET /api/checkout/status/:orderId</code>.
                  </p>
                  <div className="border-t border-slate-100 pt-3">
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Prepared Payment Rails
                    </p>
                    <AcceptedRailsStrip />
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      <LegalModal documentId={legalDoc} onClose={() => setLegalDoc(null)} />
    </div>
  );
};
