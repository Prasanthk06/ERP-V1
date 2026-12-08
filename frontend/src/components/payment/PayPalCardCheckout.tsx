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
  LockKeyhole,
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

    type: 'number' | 'expiry' | 'cvv' | 'name';

    placeholder?: string;

    style?: Record<
      string,
      Record<string, string>
    >;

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

// ==================== SHARED STYLING ====================

const inputClass = [

  'h-11',

  'min-w-0',

  'w-full',

  'rounded-md',

  'border',

  'border-slate-300',

  'bg-white',

  'px-3',

  'text-base',

  'text-slate-900',

  'outline-none',

  'placeholder:text-slate-400',

  'focus:border-blue-500',

  'focus:ring-2',

  'focus:ring-blue-100',

  'disabled:bg-slate-100',

  'transition-colors'

].join(' ');

// PayPal fields require an explicit height.
// Do not replace h-11 with min-h.

const fieldClass = [

  'relative',

  'h-11',

  'min-h-0',

  'max-h-11',

  'w-full',

  'min-w-0',

  'overflow-hidden',

  'rounded-md',

  'border',

  'border-slate-300',

  'bg-white',

  'box-border',

  'focus-within:border-blue-500',

  'focus-within:ring-2',

  'focus-within:ring-blue-100',

  '[&>*]:!block',

  '[&>*]:!h-full',

  '[&>*]:!w-full',

  '[&_iframe]:!block',

  '[&_iframe]:!h-full',

  '[&_iframe]:!w-full',

  '[&_iframe]:!border-0'

].join(' ');

const labelClass =

  'mb-1.5 block text-xs font-semibold text-slate-700';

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

  // ==================== HOSTED FIELD REFERENCES ====================

  const nameRef =
    useRef<HTMLDivElement>(null);

  const numberRef =
    useRef<HTMLDivElement>(null);

  const expiryRef =
    useRef<HTMLDivElement>(null);

  const cvvRef =
    useRef<HTMLDivElement>(null);

  const cardSessionRef =
    useRef<PayPalCardSession | null>(null);

  const submissionRef = useRef(false);

  // ==================== STATE ====================

  const [ready, setReady] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [retry, setRetry] =
    useState(0);

  const [submitting, setSubmitting] =
    useState(false);

  const [address, setAddress] = useState({

    streetAddress: '',

    city: '',

    state: '',

    postalCode: '',

  });

  const busy = disabled || submitting;

  // ==================== INITIALIZE CARD FIELDS ====================

  useEffect(() => {

    let cancelled = false;

    const nameContainer =
      nameRef.current;

    const numberContainer =
      numberRef.current;

    const expiryContainer =
      expiryRef.current;

    const cvvContainer =
      cvvRef.current;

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

          clientToken:
            configuration.clientToken,

          components:
            ['card-fields'],

          pageType:
            'checkout',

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

        // ==================== PAYPAL INPUT STYLES ====================

        const style = {

          input: {

            fontSize: '16px',

            fontWeight: '400',

            fontFamily: 'Arial, sans-serif',

            color: '#0f172a',

            lineHeight: '20px',

            paddingLeft: '12px',

            paddingRight: '12px',

            border: 'none',

            background: 'transparent',

            outline: 'none',

          },

          '.invalid': {

            color: '#dc2626',

          },

          ':focus': {

            color: '#0f172a',

          },

        };

        // ==================== CARDHOLDER NAME ====================

        const nameField =
          session.createCardFieldsComponent({

            type: 'name',

            placeholder: 'Name on card',

            style,

          });

        // ==================== CARD NUMBER ====================

        const numberField =
          session.createCardFieldsComponent({

            type: 'number',

            placeholder: '1234 5678 9012 3456',

            style,

          });

        // ==================== EXPIRATION ====================

        const expiryField =
          session.createCardFieldsComponent({

            type: 'expiry',

            placeholder: 'MM / YY',

            style,

          });

        // ==================== SECURITY CODE ====================

        const cvvField =
          session.createCardFieldsComponent({

            type: 'cvv',

            placeholder: 'CVV',

            style,

          });

        if (

          cancelled ||

          !nameContainer ||

          !numberContainer ||

          !expiryContainer ||

          !cvvContainer

        ) {

          return;

        }

        // Explicit dimensions for each SDK component.

        const fields = [

          nameField,

          numberField,

          expiryField,

          cvvField

        ];

        fields.forEach(field => {

          field.style.display = 'block';

          field.style.width = '100%';

          field.style.height = '100%';

          field.style.minHeight = '0';

          field.style.maxHeight = '100%';

        });

        // Mount the PayPal-hosted inputs.

        nameContainer.replaceChildren(
          nameField
        );

        numberContainer.replaceChildren(
          numberField
        );

        expiryContainer.replaceChildren(
          expiryField
        );

        cvvContainer.replaceChildren(
          cvvField
        );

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

      nameContainer?.replaceChildren();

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

    const session =
      cardSessionRef.current;

    if (

      busy ||

      submissionRef.current ||

      !ready ||

      !session

    ) {

      return;

    }

    setError(null);

    if (!validateAddress()) {

      return;

    }

    submissionRef.current = true;

    setSubmitting(true);

    try {

      await runPayment(async () => {

        // Create or recover the server-owned payment order.

        const checkout =
          await invoiceService.createCardCheckout(
            token
          );

        // Do not resubmit card details when an existing
        // order has already been approved or captured.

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

        // Card details are submitted directly
        // through PayPal-hosted fields.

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
                address.postalCode
                  .trim()
                  .toUpperCase(),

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
            // the PayPal order before capture.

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

    } catch {

      setError(
        'Unable to confirm payment. Please verify the existing transaction before retrying.'
      );

    } finally {

      submissionRef.current = false;

      setSubmitting(false);

    }

  }

  // ==================== VERIFY EXISTING PAYMENT ====================

  async function verifyExistingPayment() {

    if (busy || submissionRef.current) {

      return;

    }

    submissionRef.current = true;

    setSubmitting(true);

    setError(null);

    try {

      await runPayment(() =>

        invoiceService.captureCardPayment(
          token
        )

      );

    } catch {

      setError(
        'Unable to verify the existing payment.'
      );

    } finally {

      submissionRef.current = false;

      setSubmitting(false);

    }

  }

  // ==================== INTERFACE ====================

  return (

    <section className="min-w-0 space-y-3 rounded-md border border-slate-200 bg-white p-3 sm:p-4">

      {/* HEADER */}

      <div className="flex items-center gap-2">

        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-100">

          <CreditCard className="h-4 w-4 text-navy-900" />

        </div>

        <div className="min-w-0">

          <h3 className="text-sm font-bold text-navy-900">

            Debit / Credit Card

          </h3>

          <p className="text-[11px] text-slate-500">

            Secure direct card checkout

          </p>

        </div>

      </div>

      {/* SECURITY INFORMATION */}

      <p className="text-xs leading-relaxed text-slate-500">

        Pay securely without logging into a PayPal account.

      </p>

      {/* LOADING */}

      {loading && (

        <div

          role="status"

          className="flex items-center justify-center gap-2 rounded-md bg-slate-50 py-5 text-xs text-slate-600"

        >

          <Loader2 className="h-4 w-4 animate-spin" />

          Loading secure checkout...

        </div>

      )}

      {/* ERROR */}

      {error && (

        <div

          role="alert"

          className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-700"

        >

          <AlertCircle className="h-4 w-4 shrink-0" />

          <span>{error}</span>

        </div>

      )}

      {/* RETRY INITIALIZATION */}

      {!loading && !ready && (

        <button

          type="button"

          disabled={busy}

          onClick={() =>

            setRetry(value => value + 1)

          }

          className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-300 px-3 py-2.5 text-xs font-semibold text-navy-900 hover:bg-slate-50 disabled:opacity-50"

        >

          <RefreshCw className="h-4 w-4" />

          Reload Card Checkout

        </button>

      )}

      {/* PAYMENT FORM */}

      <form

        onSubmit={handleCardPayment}

        aria-hidden={!ready}

        className={

          ready

            ? 'min-w-0 space-y-3'

            : 'pointer-events-none invisible absolute h-0 w-full overflow-hidden'

        }

      >

        <fieldset

          disabled={busy || !ready}

          className="min-w-0 space-y-3"

        >

          {/* CARDHOLDER NAME */}

          <div className="min-w-0">

            <p

              id="paypal-name-label"

              className={labelClass}

            >

              Cardholder name

            </p>

            <div

              ref={nameRef}

              role="group"

              aria-labelledby="paypal-name-label"

              className={fieldClass}

            />

          </div>

          {/* CARD NUMBER */}

          <div className="min-w-0">

            <p

              id="paypal-number-label"

              className={labelClass}

            >

              Card number

            </p>

            <div

              ref={numberRef}

              role="group"

              aria-labelledby="paypal-number-label"

              className={fieldClass}

            />

          </div>

          {/* EXPIRATION AND CVV */}

          <div className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3">

            <div className="min-w-0">

              <p

                id="paypal-expiry-label"

                className={labelClass}

              >

                Expiry date

              </p>

              <div

                ref={expiryRef}

                role="group"

                aria-labelledby="paypal-expiry-label"

                className={fieldClass}

              />

            </div>

            <div className="min-w-0">

              <p

                id="paypal-cvv-label"

                className={labelClass}

              >

                Security code

              </p>

              <div

                ref={cvvRef}

                role="group"

                aria-labelledby="paypal-cvv-label"

                className={fieldClass}

              />

            </div>

          </div>

          {/* BILLING ADDRESS */}

          <div className="space-y-3 border-t border-slate-200 pt-3">

            <h4 className="text-xs font-bold text-navy-900">

              Billing Address

            </h4>

            {/* STREET */}

            <div className="min-w-0">

              <label

                htmlFor="billing-street"

                className={labelClass}

              >

                Street address

              </label>

              <input

                id="billing-street"

                className={inputClass}

                placeholder="Street address"

                autoComplete="billing address-line1"

                value={address.streetAddress}

                maxLength={200}

                required

                onChange={event =>

                  setAddress(previous => ({

                    ...previous,

                    streetAddress:
                      event.target.value,

                  }))

                }

              />

            </div>

            {/* CITY */}

            <div className="min-w-0">

              <label

                htmlFor="billing-city"

                className={labelClass}

              >

                City

              </label>

              <input

                id="billing-city"

                className={inputClass}

                placeholder="City"

                autoComplete="billing address-level2"

                value={address.city}

                maxLength={100}

                required

                onChange={event =>

                  setAddress(previous => ({

                    ...previous,

                    city:
                      event.target.value,

                  }))

                }

              />

            </div>

            {/* STATE AND POSTAL CODE */}

            <div className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3">

              <div className="min-w-0">

                <label

                  htmlFor="billing-state"

                  className={labelClass}

                >

                  {billingCountry === 'US'

                    ? 'State'

                    : 'Province'}

                </label>

                <input

                  id="billing-state"

                  className={inputClass}

                  placeholder={

                    billingCountry === 'US'

                      ? 'State'

                      : 'Province'

                  }

                  autoComplete="billing address-level1"

                  value={address.state}

                  maxLength={100}

                  required

                  onChange={event =>

                    setAddress(previous => ({

                      ...previous,

                      state:
                        event.target.value,

                    }))

                  }

                />

              </div>

              <div className="min-w-0">

                <label

                  htmlFor="billing-postal"

                  className={labelClass}

                >

                  {billingCountry === 'US'

                    ? 'ZIP code'

                    : 'Postal code'}

                </label>

                <input

                  id="billing-postal"

                  className={inputClass}

                  placeholder={

                    billingCountry === 'US'

                      ? 'ZIP code'

                      : 'Postal code'

                  }

                  autoComplete="billing postal-code"

                  value={address.postalCode}

                  maxLength={10}

                  required

                  onChange={event =>

                    setAddress(previous => ({

                      ...previous,

                      postalCode:
                        event.target.value,

                    }))

                  }

                />

              </div>

            </div>

            {/* BILLING COUNTRY */}

            <div>

              <p className={labelClass}>

                Country

              </p>

              <div className="flex h-11 items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700">

                <span>

                  {billingCountry === 'US'

                    ? 'United States'

                    : 'Canada'}

                </span>

                <LockKeyhole className="h-3.5 w-3.5 text-slate-400" />

              </div>

              <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">

                Billing country is determined by your invoice.

              </p>

            </div>

          </div>

          {/* PAYMENT BUTTON */}

          <button

            type="submit"

            disabled={!ready || busy}

            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-[#0B1B35] px-3 py-3 text-sm font-bold text-white transition-colors hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50"

          >

            {busy ? (

              <Loader2 className="h-4 w-4 animate-spin" />

            ) : (

              <ShieldCheck className="h-4 w-4" />

            )}

            {busy

              ? 'Processing...'

              : `Pay ${amountLabel}`}

          </button>

        </fieldset>

      </form>

      {/* VERIFY EXISTING PAYMENT */}

      {processing && (

        <button

          type="button"

          disabled={busy}

          onClick={() => {

            void verifyExistingPayment();

          }}

          className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-300 px-3 py-2.5 text-xs font-semibold text-navy-900 hover:bg-slate-50 disabled:opacity-50"

        >

          <RefreshCw

            className={

              busy

                ? 'h-4 w-4 animate-spin'

                : 'h-4 w-4'

            }

          />

          Verify Existing Card Payment

        </button>

      )}

      {/* SECURITY FOOTER */}

      <div className="border-t border-slate-100 pt-3">

        <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-500">

          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />

          Securely processed by PayPal · Sandbox

        </p>

        <p className="mt-1 text-center text-[10px] leading-relaxed text-slate-400">

          Your card details are handled securely by PayPal.

        </p>

      </div>

    </section>

  );

};