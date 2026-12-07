
import React, {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  CreditCard,
  Loader2,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

import {
  invoiceService,
} from '@/services/invoice.service';

import type {
  BillingCountry,
  PayPalCaptureResult,
} from '@/services/invoice.service';

// ==================== TYPES ====================

interface BillingAddress {
  streetAddress: string;
  city: string;
  state: string;
  postalCode: string;
  countryCode: BillingCountry;
}

interface CardSubmitResult {
  state: string;
  data?: {
    orderId?: string;
    liabilityShift?: string;
    message?: string;
  };
}

interface PayPalCardSession {
  createCardFieldsComponent(options: {
    type: 'number' | 'expiry' | 'cvv';
    placeholder?: string;
    style?: Record<string, Record<string, string>>;
  }): HTMLElement;

  submit(
    orderId: string,
    options: {
      billingAddress: BillingAddress;
    }
  ): Promise<CardSubmitResult>;
}

interface PayPalSDK {
  createInstance(options: {
    clientToken: string;
    components: string[];
    pageType: string;
  }): Promise<{
    findEligibleMethods(options: {
      currencyCode: string;
    }): Promise<{
      isEligible(method: string): boolean;
    }>;

    createCardFieldsOneTimePaymentSession():
      PayPalCardSession;
  }>;
}

interface Props {
  token: string;
  amountLabel: string;
  currency: string;
  billingCountry: BillingCountry;
  disabled: boolean;
  processing: boolean;

  runPayment: (
    action: () => Promise<PayPalCaptureResult>
  ) => Promise<void>;
}

// ==================== SDK LOADER ====================

const SDK_URL =
  'https://www.sandbox.paypal.com/web-sdk/v6/core';

let sdkPromise: Promise<PayPalSDK> | null = null;

function getPayPalSDK(): PayPalSDK | undefined {

  return (
    window as unknown as {
      paypal?: PayPalSDK;
    }
  ).paypal;

}

function loadPayPalSDK(): Promise<PayPalSDK> {

  const existing = getPayPalSDK();

  if (existing?.createInstance) {
    return Promise.resolve(existing);
  }

  if (sdkPromise) {
    return sdkPromise;
  }

  sdkPromise = new Promise((resolve, reject) => {

    const script = document.createElement('script');

    script.src = SDK_URL;
    script.async = true;
    script.referrerPolicy = 'no-referrer';

    script.onload = () => {

      const sdk = getPayPalSDK();

      if (!sdk?.createInstance) {

        script.remove();
        sdkPromise = null;

        reject(
          new Error('PayPal SDK unavailable.')
        );

        return;

      }

      resolve(sdk);

    };

    script.onerror = () => {

      script.remove();
      sdkPromise = null;

      reject(
        new Error('Unable to load PayPal SDK.')
      );

    };

    document.head.appendChild(script);

  });

  return sdkPromise;

}

// ==================== COMPONENT ====================

export const PayPalCardCheckout: React.FC<Props> = ({

  token,
  amountLabel,
  currency,
  billingCountry,
  disabled,
  processing,
  runPayment,

}) => {

  const numberRef = useRef<HTMLDivElement>(null);

  const expiryRef = useRef<HTMLDivElement>(null);

  const cvvRef = useRef<HTMLDivElement>(null);

  const cardSessionRef =
    useRef<PayPalCardSession | null>(null);

  const [ready, setReady] = useState(false);

  const [loading, setLoading] = useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [retry, setRetry] = useState(0);

  const [address, setAddress] = useState({

    streetAddress: '',

    city: '',

    state: '',

    postalCode: '',

  });

  // ==================== INITIALIZE CARD FIELDS ====================

  useEffect(() => {

    let cancelled = false;

    const numberContainer = numberRef.current;
    const expiryContainer = expiryRef.current;
    const cvvContainer = cvvRef.current;

    setLoading(true);
    setReady(false);
    setError(null);

    cardSessionRef.current = null;

    async function initialize() {

      try {

        const configuration =
          await invoiceService.getCardClientToken(
            token
          );

        if (cancelled) return;

        if (
          configuration.currency !== currency ||
          configuration.billingCountry !== billingCountry
        ) {

          throw new Error(
            'Invoice payment configuration has changed.'
          );

        }

        const paypal = await loadPayPalSDK();

        if (cancelled) return;

        const sdk = await paypal.createInstance({

          clientToken: configuration.clientToken,

          components: ['card-fields'],

          pageType: 'checkout',

        });

        if (cancelled) return;

        const eligible =
          await sdk.findEligibleMethods({

            currencyCode: currency,

          });

        if (cancelled) return;

        if (!eligible.isEligible('advanced_cards')) {

          throw new Error(
            'Direct card payments are unavailable for this checkout.'
          );

        }

        const session =
          sdk.createCardFieldsOneTimePaymentSession();

        const style = {

          input: {

            fontSize: '15px',

            color: '#0f172a',

            fontFamily: 'Arial, sans-serif',

          },

          '.invalid': {

            color: '#dc2626',

          },

        };

        const numberField =
          session.createCardFieldsComponent({

            type: 'number',

            placeholder: 'Card number',

            style,

          });

        const expiryField =
          session.createCardFieldsComponent({

            type: 'expiry',

            placeholder: 'MM / YY',

            style,

          });

        const cvvField =
          session.createCardFieldsComponent({

            type: 'cvv',

            placeholder: 'CVV',

            style,

          });

        if (
          cancelled ||
          !numberContainer ||
          !expiryContainer ||
          !cvvContainer
        ) {
          return;
        }

        numberContainer.replaceChildren(numberField);

        expiryContainer.replaceChildren(expiryField);

        cvvContainer.replaceChildren(cvvField);

        cardSessionRef.current = session;

        setReady(true);

      } catch {

        if (!cancelled) {

          setError(
            'Unable to initialize secure card checkout. Please retry or use PayPal Wallet.'
          );

        }

      } finally {

        if (!cancelled) {
          setLoading(false);
        }

      }

    }

    void initialize();

    return () => {

      cancelled = true;

      cardSessionRef.current = null;

      numberContainer?.replaceChildren();

      expiryContainer?.replaceChildren();

      cvvContainer?.replaceChildren();

    };

  }, [token, currency, billingCountry, retry]);

  // ==================== ADDRESS VALIDATION ====================

  function validateAddress(): boolean {

    if (
      !address.streetAddress.trim() ||
      !address.city.trim() ||
      !address.state.trim()
    ) {

      setError(
        'Please enter your complete billing address.'
      );

      return false;

    }

    const postalCode =
      address.postalCode.trim();

    const validPostalCode =
      billingCountry === 'US'
        ? /^\d{5}(-\d{4})?$/.test(postalCode)
        : /^[A-Z]\d[A-Z]\s?\d[A-Z]\d$/i.test(
            postalCode
          );

    if (!validPostalCode) {

      setError(
        billingCountry === 'US'
          ? 'Enter a valid US ZIP code.'
          : 'Enter a valid Canadian postal code.'
      );

      return false;

    }

    return true;

  }

  // ==================== CARD PAYMENT ====================

  async function handleCardPayment(
    event: React.FormEvent
  ) {

    event.preventDefault();

    const session = cardSessionRef.current;

    if (
      disabled ||
      !ready ||
      !session
    ) {
      return;
    }

    setError(null);

    if (!validateAddress()) {
      return;
    }

    await runPayment(async () => {

      // Create or recover the server-owned payment order.

      const checkout =
        await invoiceService.createCardCheckout(token);

      // Never submit card details again if the
      // existing order is already approved or captured.

      if (checkout.requiresCapture) {

        return invoiceService.captureCardPayment(
          token
        );

      }

      if (!checkout.paypalOrderId) {

        throw new Error(
          'PayPal order could not be created.'
        );

      }

      // Card information is submitted through
      // PayPal-hosted fields, not our backend.

      const result = await session.submit(

        checkout.paypalOrderId,

        {

          billingAddress: {

            streetAddress:
              address.streetAddress.trim(),

            city:
              address.city.trim(),

            state:
              address.state.trim(),

            postalCode:
              address.postalCode.trim().toUpperCase(),

            countryCode:
              billingCountry,

          },

        }

      );

      switch (result.state) {

        case 'succeeded':

          if (
            result.data?.orderId !==
            checkout.paypalOrderId
          ) {

            throw new Error(
              'Payment order requires verification.'
            );

          }

          // The backend independently verifies
          // authentication, amount and capture status.

          return invoiceService.captureCardPayment(
            token
          );

        case 'canceled':

          throw new Error(
            'Card authentication was cancelled. The existing payment must be resumed or verified.'
          );

        case 'failed':

          throw new Error(
            'Card payment could not be completed. Check your details or verify the existing payment.'
          );

        default:

          throw new Error(
            'Payment outcome is uncertain. Verify the existing transaction before retrying.'
          );

      }

    });

  }

  const inputClass =
    'w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 disabled:bg-slate-100';

  const fieldClass =
    'min-h-[48px] w-full overflow-hidden rounded-md border border-slate-300 bg-white px-3 py-1';

  // ==================== INTERFACE ====================

  return (

    <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4">

      <div className="flex items-center gap-2">

        <CreditCard className="h-5 w-5 text-navy-900" />

        <h3 className="text-sm font-bold text-navy-900">
          Debit / Credit Card
        </h3>

      </div>

      <p className="text-xs leading-relaxed text-slate-500">

        Pay securely without logging into a PayPal account.

      </p>

      {loading && (

        <div className="flex items-center justify-center gap-2 py-5 text-sm text-slate-500">

          <Loader2 className="h-4 w-4 animate-spin" />

          Loading secure checkout...

        </div>

      )}

      {error && (

        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700"
        >

          <AlertCircle className="h-4 w-4 shrink-0" />

          <span>{error}</span>

        </div>

      )}

      {!loading && !ready && (

        <button

          type="button"

          disabled={disabled}

          onClick={() => setRetry(value => value + 1)}

          className="w-full rounded-md border border-slate-300 p-2.5 text-xs font-semibold"

        >

          Reload Card Checkout

        </button>

      )}

      <form
        onSubmit={handleCardPayment}
        className={ready ? 'space-y-4' : 'hidden'}
      >

        <fieldset
          disabled={disabled}
          className="min-w-0 space-y-4"
        >

          {/* CARD NUMBER */}

          <div>

            <p className="mb-1.5 text-xs font-semibold text-slate-700">

              Card number

            </p>

            <div

              ref={numberRef}

              className={fieldClass}

            />

          </div>

          {/* EXPIRY AND CVV */}

          <div className="grid grid-cols-2 gap-3">

            <div>

              <p className="mb-1.5 text-xs font-semibold text-slate-700">

                Expiration date

              </p>

              <div

                ref={expiryRef}

                className={fieldClass}

              />

            </div>

            <div>

              <p className="mb-1.5 text-xs font-semibold text-slate-700">

                Security code

              </p>

              <div

                ref={cvvRef}

                className={fieldClass}

              />

            </div>

          </div>

          {/* BILLING ADDRESS */}

          <div className="space-y-3 border-t border-slate-200 pt-4">

            <h4 className="text-xs font-bold text-navy-900">

              Billing Address

            </h4>

            <input

              className={inputClass}

              aria-label="Street address"

              placeholder="Street address"

              autoComplete="billing address-line1"

              value={address.streetAddress}

              required

              onChange={event =>

                setAddress(previous => ({

                  ...previous,

                  streetAddress: event.target.value,

                }))

              }

            />

            <input

              className={inputClass}

              aria-label="City"

              placeholder="City"

              autoComplete="billing address-level2"

              value={address.city}

              required

              onChange={event =>

                setAddress(previous => ({

                  ...previous,

                  city: event.target.value,

                }))

              }

            />

            <div className="grid grid-cols-2 gap-3">

              <input

                className={inputClass}

                aria-label="State or province"

                placeholder={
                  billingCountry === 'US'
                    ? 'State'
                    : 'Province'
                }

                autoComplete="billing address-level1"

                value={address.state}

                required

                onChange={event =>

                  setAddress(previous => ({

                    ...previous,

                    state: event.target.value,

                  }))

                }

              />

              <input

                className={inputClass}

                aria-label="ZIP or postal code"

                placeholder={
                  billingCountry === 'US'
                    ? 'ZIP code'
                    : 'Postal code'
                }

                autoComplete="billing postal-code"

                value={address.postalCode}

                required

                onChange={event =>

                  setAddress(previous => ({

                    ...previous,

                    postalCode: event.target.value,

                  }))

                }

              />

            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700">

              {billingCountry === 'US'
                ? 'United States'
                : 'Canada'}

            </div>

            <p className="text-[11px] text-slate-500">

              Billing country is determined by your invoice.

            </p>

          </div>

          {/* PAY BUTTON */}

          <button

            type="submit"

            disabled={!ready || disabled}

            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#0B1B35] p-3.5 text-sm font-bold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-50"

          >

            {disabled ? (

              <Loader2 className="h-4 w-4 animate-spin" />

            ) : (

              <ShieldCheck className="h-4 w-4" />

            )}

            {disabled
              ? 'Processing...'
              : `Pay ${amountLabel}`}

          </button>

        </fieldset>

      </form>

      {/* RECOVER AN EXISTING CARD PAYMENT */}

      {processing && (

        <button

          type="button"

          disabled={disabled}

          onClick={() => {

            void runPayment(() =>

              invoiceService.captureCardPayment(
                token
              )

            );

          }}

          className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-300 p-3 text-xs font-semibold text-navy-900 disabled:opacity-50"

        >

          <RefreshCw className="h-4 w-4" />

          Verify Existing Card Payment

        </button>

      )}

      <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-500">

        <ShieldCheck className="h-3.5 w-3.5" />

        Securely processed by PayPal · Sandbox

      </p>

    </section>

  );

};
