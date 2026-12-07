
import React, {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  Plus,
  Trash2,
  Receipt,
  Copy,
  ExternalLink,
  CheckCircle2,
  Save,
} from 'lucide-react';

import { toast } from 'sonner';

import { Button } from '@/components/ui/Button';

import { invoiceService } from '@/services/invoice.service';

import type {
  DurationUnit,
  InvoiceExpiry,
  Invoice,
  InvoiceItemInput,
  PublishedInvoice,
} from '@/services/invoice.service';

// ==================== PROPS ====================

interface InvoiceBuilderProps {
  sessionId?: string;
  customerId?: string;
  customerNumber: number | null;
  draftInvoiceId?: string;
  onInvoiceChanged?: () => void;
  customerName: string;
  existingDiagnosis?: string | null;
  existingIssue?: string | null;
  onInvoiceGenerated?: () => void;
  draftsOnly?: boolean;
}

const inputClass =
  'w-full border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-corporate-blue disabled:bg-slate-100';

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Something went wrong. Please retry.';
}

function isMoney(value: string) {
  return /^\d{1,10}(\.\d{1,2})?$/.test(value);
}

// ==================== COMPONENT ====================

export const InvoiceBuilder: React.FC<
  InvoiceBuilderProps
> = ({
  sessionId,
  customerId,
  draftInvoiceId,
  onInvoiceChanged,
  customerNumber,
  customerName,
  existingDiagnosis,
  existingIssue,
  onInvoiceGenerated,
  draftsOnly = false,
}) => {

  const [technicalIssue, setTechnicalIssue] = useState(existingIssue ?? '');
  const [durationValue, setDurationValue] = useState(1);
  const [durationUnit, setDurationUnit] = useState<DurationUnit>('HOURS');
  const [diagnosis, setDiagnosis] = useState(
    existingDiagnosis ?? ''
  );

  const [diagnosisSaved, setDiagnosisSaved] =
    useState(Boolean(existingDiagnosis?.trim()));

  // ==================== BILLING COUNTRY ====================

  const [billingCountry, setBillingCountry] =
    useState<'US' | 'CA'>('US');

  const currency: 'USD' | 'CAD' =
    billingCountry === 'US' ? 'USD' : 'CAD';

  // ==================== INVOICE STATE ====================

  const [items, setItems] =
    useState<InvoiceItemInput[]>([
      {
        description: '',
        quantity: 1,
        unitPrice: '',
      },
    ]);

  const [taxAmount, setTaxAmount] = useState('0');

  const [discount, setDiscount] = useState('0');

  const [notes, setNotes] = useState('');
  const [validity, setValidity] = useState('30');
  const [validityUnit, setValidityUnit] = useState<'minutes' | 'hours' | 'days'>('days');
  const maxValidity = { minutes: 43200, hours: 720, days: 30 }[validityUnit];
  const paymentValidityMinutes = Number(validity) * ({ minutes: 1, hours: 60, days: 1440 }[validityUnit]);
  const validTimer = /^\d+$/.test(validity) && Number.isSafeInteger(paymentValidityMinutes) && paymentValidityMinutes >= 1 && paymentValidityMinutes <= 43200;

  function restoreValidity(minutes?: number) {
    const value = minutes ?? 43200;
    if (value % 1440 === 0) {
      setValidityUnit('days');
      setValidity(String(value / 1440));
    } else if (value % 60 === 0) {
      setValidityUnit('hours');
      setValidity(String(value / 60));
    } else {
      setValidityUnit('minutes');
      setValidity(String(value));
    }
  }

  function notifyInvoiceChanged() {
    onInvoiceChanged?.();
    if (onInvoiceGenerated !== onInvoiceChanged) onInvoiceGenerated?.();
  }

  const [invoice, setInvoice] =
    useState<Invoice | null>(null);

  const [published, setPublished] =
    useState<PublishedInvoice | null>(null);

  const [busy, setBusy] = useState(false);

  const busyRef = useRef(false);

  const [loading, setLoading] = useState(true);

  const [loadFailed, setLoadFailed] = useState(false);

  const [error, setError] =
    useState<string | null>(null);

  // ==================== LOAD EXISTING DATA ====================

  useEffect(() => {

    let cancelled = false;

    async function load() {

      try {

        if (!sessionId) {
          if (!customerId) throw new Error('Customer is required.');
          if (draftInvoiceId) {
            const draft = await invoiceService.getById(draftInvoiceId);
            if (draft.customerId !== customerId || draft.source !== 'DIRECT_CALL') {
              throw new Error('Invoice does not belong to this customer.');
            }
            if (!cancelled) {
              if (draft.status === "CANCELLED") throw new Error("Invoice was cancelled.");
              setInvoice(draft);
              restoreValidity(draft.paymentValidityMinutes);
              setTechnicalIssue(draft.technicalIssue ?? existingIssue ?? "");
              setDiagnosis(draft.serviceDiagnosis ?? '');
              setDiagnosisSaved(true);
            }
          }
          return;
        }

        const session =
          await invoiceService.getSessionDetails(
            sessionId
          );

        const existing = session.invoices?.find(item => item.status === 'DRAFT')
          ?? session.invoices?.find(item => item.status !== 'CANCELLED');
        // Do not permit a second invoice when a published one already exists,
        // even when the caller requests draftsOnly.

        const savedInvoice = existing
          ? await invoiceService.getById(existing.id)
          : null;

        if (cancelled) return;

        setTechnicalIssue(session.issue ?? existingIssue ?? '');
        setDiagnosis(savedInvoice?.serviceDiagnosis ?? session.diagnosis ?? '');
        if (savedInvoice) restoreValidity(savedInvoice.paymentValidityMinutes);

        setDiagnosisSaved(
          Boolean((savedInvoice?.serviceDiagnosis ?? session.diagnosis)?.trim())
        );

        setInvoice(savedInvoice);

      } catch (err) {

        if (!cancelled) {
          setError(errorMessage(err));
          setLoadFailed(true);
        }

      } finally {

        if (!cancelled) {
          setLoading(false);
        }

      }

    }

    setLoading(true);
    setLoadFailed(false);
    setError(null);
    setInvoice(null);
    setPublished(null);
    setDiagnosis(existingDiagnosis ?? "");
    setDiagnosisSaved(Boolean(existingDiagnosis?.trim()));
    setTechnicalIssue(existingIssue ?? "");
    restoreValidity();
    void load();

    return () => {
      cancelled = true;
    };

  }, [sessionId, customerId, draftInvoiceId, draftsOnly]);

  // ==================== PREVIEW TOTALS ====================

  const subtotal = items.reduce(

    (sum, item) =>

      sum +
      (Number(item.unitPrice) || 0) *
      (Number(item.quantity) || 0),

    0

  );

  const total =
    subtotal +
    (Number(taxAmount) || 0) -
    (Number(discount) || 0);

  const locked = Boolean(invoice);

  const disabled = busy || loading || loadFailed;

  // ==================== ADD ITEM ====================

  function addItem() {

    if (locked || items.length >= 50) return;

    setItems(previous => [

      ...previous,

      {
        description: '',
        quantity: 1,
        unitPrice: '',
      },

    ]);

  }

  // ==================== REMOVE ITEM ====================

  function removeItem(index: number) {

    if (locked || items.length === 1) return;

    setItems(previous =>
      previous.filter((_, i) => i !== index)
    );

  }

  // ==================== UPDATE ITEM ====================

  function updateItem(
    index: number,
    patch: Partial<InvoiceItemInput>
  ) {

    setItems(previous =>

      previous.map((item, i) =>

        i === index
          ? { ...item, ...patch }
          : item

      )

    );

  }

  // ==================== SAVE DIAGNOSIS ====================

  async function saveDiagnosis() {

    if (busyRef.current || disabled || locked) return;

    const value = diagnosis.trim();

    if (value.length < 5 || value.length > 10000) {

      setError(
        'Diagnosis must contain 5 to 10000 characters.'
      );

      return;

    }

    busyRef.current = true;

    setBusy(true);

    setError(null);

    try {

      if (sessionId) {
        await invoiceService.saveDiagnosis(sessionId, value);
      } else {
        if (!customerId) throw new Error('Customer is required.');
        // Direct-call diagnosis is stored with the invoice, not a session.
      }

      setDiagnosisSaved(true);

      toast.success(
        sessionId ? 'Technical diagnosis saved successfully.' : 'Diagnosis ready to include in invoice.'
      );

    } catch (err) {

      setError(errorMessage(err));

    } finally {

      busyRef.current = false;

      setBusy(false);

    }

  }

  // ==================== CREATE INVOICE ====================

  async function generateInvoice() {

    if (
      busyRef.current ||
      invoice ||
      loading ||
      loadFailed
    ) return;

    setError(null);

    if (technicalIssue.trim().length > 0 && technicalIssue.trim().length < 3) {
      setError('Technical issue must contain at least 3 characters.');
      return;
    }
    if (!Number.isInteger(durationValue) || durationValue < 1 || durationValue > 365) {
      setError('Enter a service duration between 1 and 365.');
      return;
    }
    if (!diagnosisSaved) {

      setError('Save the technical diagnosis first.');

      return;

    }

    if (
      billingCountry !== 'US' &&
      billingCountry !== 'CA'
    ) {

      setError(
        'Only United States and Canada are supported.'
      );

      return;

    }

    if (!validTimer) {
      setError('Payment link validity must be between 1 minute and 30 days.');
      return;
    }

    if (!sessionId && !customerId) {
      setError('Customer is required.');
      return;
    }

    const invalidItem = items.some(item =>

      item.description.trim().length < 3 ||

      item.description.trim().length > 500 ||

      !Number.isInteger(item.quantity) ||

      item.quantity < 1 ||

      item.quantity > 1000 ||

      !isMoney(item.unitPrice) ||

      Number(item.unitPrice) <= 0

    );

    if (invalidItem) {

      setError(
        'Enter a valid description, quantity and unit price for every item.'
      );

      return;

    }

    if (
      !isMoney(taxAmount) ||
      !isMoney(discount) ||
      Number(discount) > subtotal ||
      total <= 0
    ) {

      setError(
        'Check the tax, discount and total amount.'
      );

      return;

    }

    busyRef.current = true;

    setBusy(true);

    try {

      const payload = {

        billingCountry,

        currency,

        items: items.map(item => ({
          description: item.description.trim(),
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        })),

        taxAmount,

        discount,

        technicalIssue: technicalIssue.trim() || undefined,
        resolutionSummary: diagnosis.trim(),
        durationValue,
        durationUnit,
        notes: notes.trim(),
        paymentValidityMinutes,
      };

      const result = sessionId
        ? await invoiceService.create({ ...payload, supportSessionId: sessionId })
        : await invoiceService.createStandalone({
            ...payload,
            customerId: customerId!,
            serviceDiagnosis: diagnosis.trim(),
          });

      setInvoice(result);
      notifyInvoiceChanged();

      toast.success(
        'Draft invoice generated successfully.'
      );

    } catch (err) {

      setError(errorMessage(err));

    } finally {

      busyRef.current = false;

      setBusy(false);

    }

  }

  // ==================== PUBLISH INVOICE ====================

  async function publishInvoice() {

    if (
      !invoice ||
      invoice.status !== 'DRAFT' ||
      !validTimer ||
      busyRef.current ||
      disabled
    ) return;

    busyRef.current = true;

    setBusy(true);

    setError(null);

    try {

      const expiry: InvoiceExpiry = {
        value: Number(validity),
        unit: ({ minutes: 'MINUTES', hours: 'HOURS', days: 'DAYS' } as const)[validityUnit],
      };
      const result = await invoiceService.publish(invoice.id, expiry);

      setPublished(result);

      setInvoice(previous =>
        previous
          ? {
              ...previous,
              status: result.status,
              paymentUrl: result.paymentUrl,
              dueDate: result.dueDate,
              expiresAt: result.expiresAt,
              paymentValidityMinutes: result.paymentValidityMinutes ?? paymentValidityMinutes,
              publicTokenExpiresAt: result.publicTokenExpiresAt ?? result.expiresAt,
              paymentAvailable: result.paymentAvailable,
              paymentExpired: result.paymentExpired,
              sentAt: result.sentAt,
            }
          : null
      );

      notifyInvoiceChanged();
      toast.success('Customer invoice link generated.');

    } catch (err) {

      setError(errorMessage(err));

    } finally {

      busyRef.current = false;

      setBusy(false);

    }

  }

  // ==================== COPY INVOICE LINK ====================

  async function copyLink() {

    if (!published) return;

    try {

      await navigator.clipboard.writeText(
        published.invoiceUrl
      );

      toast.success('Invoice link copied.');

    } catch {

      toast.error(
        'Unable to copy. Select the link manually.'
      );

    }

  }

  // ==================== INTERFACE ====================

  return (

    <div className="space-y-6">

      {/* TECHNICAL DIAGNOSIS */}

      <section className="border border-slate-200 bg-white p-5">

        <h2 className="font-display text-lg font-bold text-navy-900">

          Technical Diagnosis

        </h2>

        <p className="mt-1 text-sm text-slate-500">

          Record the issue identified and work performed.

        </p>

        <label className="mt-4 block text-sm font-semibold">
          Technical issue (optional)
          <textarea rows={2} maxLength={5000} value={technicalIssue}
            disabled={disabled || locked}
            placeholder="Describe the customer's technical problem..."
            onChange={event => setTechnicalIssue(event.target.value)}
            className={`${inputClass} mt-2`} />
        </label>
        <label className="mt-4 block text-sm font-semibold">Technical diagnosis and resolution</label>
        <textarea

          rows={4}

          maxLength={10000}

          value={diagnosis}

          disabled={disabled || locked}

          placeholder="Enter technical findings..."

          onChange={event => {

            setDiagnosis(event.target.value);

            setDiagnosisSaved(false);

          }}

          className={`${inputClass} mt-4`}

        />

        <div className="mt-3 flex items-center gap-3">

          <Button

            type="button"

            onClick={saveDiagnosis}

            disabled={
              disabled ||
              locked ||
              diagnosis.trim().length < 5
            }

          >

            <Save className="h-4 w-4" />

            {sessionId ? "Save Diagnosis" : "Confirm Diagnosis"}

          </Button>

          {diagnosisSaved && (

            <span className="flex items-center gap-1 text-sm text-emerald-700">

              <CheckCircle2 className="h-4 w-4" />

              {sessionId ? "Saved" : "Ready to include in invoice"}

            </span>

          )}

        </div>

      </section>

      {/* INVOICE BUILDER */}

      <section className="space-y-5 border border-slate-200 bg-white p-5">

        <div className="flex items-center gap-3">

          <Receipt className="h-6 w-6 text-navy-900" />

          <div>

            <h2 className="font-display text-lg font-bold text-navy-900">

              Customer Invoice

            </h2>

            <p className="text-sm text-slate-500">

              {customerName}{customerNumber != null ? ` — #${customerNumber}` : ""}

            </p>

          </div>

        </div>

        {loading && (

          <p className="text-sm text-slate-500">

            Loading existing invoice information...

          </p>

        )}

        {!invoice && !loading && !loadFailed && (

          <>

            {/* BILLING COUNTRY AND CURRENCY */}

            <div className="space-y-4">

              <div>

                <label
                  htmlFor="billing-country"
                  className="mb-2 block text-sm font-semibold"
                >

                  Customer Billing Country

                </label>

                <select

                  id="billing-country"

                  value={billingCountry}

                  disabled={disabled}

                  onChange={event =>

                    setBillingCountry(
                      event.target.value as 'US' | 'CA'
                    )

                  }

                  className={inputClass}

                >

                  <option value="US">

                    United States

                  </option>

                  <option value="CA">

                    Canada

                  </option>

                </select>

                <p className="mt-1 text-xs text-slate-500">

                  Confirm the customer's billing country.
                  Only the United States and Canada are supported.

                </p>

              </div>

              <div>

                <label
                  htmlFor="billing-currency"
                  className="mb-2 block text-sm font-semibold"
                >

                  Billing Currency

                </label>

                <input

                  id="billing-currency"

                  readOnly

                  value={
                    currency === 'USD'
                      ? 'USD — US Dollar'
                      : 'CAD — Canadian Dollar'
                  }

                  className={`${inputClass} bg-slate-100`}

                />

                <p className="mt-1 text-xs text-slate-500">

                  Currency is automatically selected
                  based on the billing country.
                  Enter service prices in the selected currency.

                </p>

              </div>

              <div className="grid grid-cols-2 gap-4">
                <label className="block text-sm font-semibold">Service duration
                  <input type="number" min={1} max={365} step={1}
                    value={durationValue} disabled={disabled} className={`${inputClass} mt-2`}
                    onChange={event => setDurationValue(Number(event.target.value))} />
                </label>
                <label className="block text-sm font-semibold">Duration unit
                  <select value={durationUnit} disabled={disabled} className={`${inputClass} mt-2`}
                    onChange={event => setDurationUnit(event.target.value as DurationUnit)}>
                    <option value="HOURS">Hours</option>
                    <option value="DAYS">Days</option>
                    <option value="MONTHS">Months</option>
                  </select>
                </label>
              </div>
              <p className="text-xs text-slate-500">Service duration is separate from payment link validity.</p>
              <div className="flex items-center gap-2 border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">

                <CheckCircle2 className="h-4 w-4" />

                Supported billing region

              </div>

            </div>

            {/* INVOICE ITEMS */}

            {items.map((item, index) => (

              <div

                key={index}

                className="space-y-3 border border-slate-200 bg-slate-50 p-4"

              >

                <div className="flex items-center justify-between">

                  <p className="text-sm font-semibold">

                    Service Item {index + 1}

                  </p>

                  <button

                    type="button"

                    disabled={
                      items.length === 1 || disabled
                    }

                    onClick={() => removeItem(index)}

                    className="text-red-600 disabled:opacity-30"

                    aria-label="Remove service item"

                  >

                    <Trash2 className="h-4 w-4" />

                  </button>

                </div>

                <input

                  value={item.description}

                  disabled={disabled}

                  maxLength={500}

                  placeholder="Service description"

                  className={inputClass}

                  onChange={event => updateItem(
                    index,
                    { description: event.target.value }
                  )}

                />

                <div className="grid grid-cols-2 gap-3">

                  <div>

                    <label className="mb-1 block text-xs">

                      Quantity

                    </label>

                    <input

                      type="number"

                      min={1}

                      max={1000}

                      step={1}

                      value={item.quantity}

                      disabled={disabled}

                      className={inputClass}

                      onChange={event => updateItem(
                        index,
                        {
                          quantity: Number(
                            event.target.value
                          )
                        }
                      )}

                    />

                  </div>

                  <div>

                    <label className="mb-1 block text-xs">

                      Unit Price ({currency})

                    </label>

                    <input

                      type="number"

                      min="0.01"

                      step="0.01"

                      value={item.unitPrice}

                      disabled={disabled}

                      className={inputClass}

                      onChange={event => updateItem(
                        index,
                        {
                          unitPrice: event.target.value
                        }
                      )}

                    />

                  </div>

                </div>

                <p className="text-right text-sm font-semibold">

                  Amount: {currency}{' '}

                  {(
                    item.quantity *
                    (Number(item.unitPrice) || 0)
                  ).toFixed(2)}

                </p>

              </div>

            ))}

            <Button

              type="button"

              variant="outline"

              disabled={disabled || items.length >= 50}

              onClick={addItem}

            >

              <Plus className="h-4 w-4" />

              Add Service Item

            </Button>

            {/* TAX AND DISCOUNT */}

            <div className="grid grid-cols-2 gap-4">

              <div>

                <label className="mb-2 block text-sm">

                  Tax Amount ({currency})

                </label>

                <input

                  type="number"

                  min={0}

                  step="0.01"

                  value={taxAmount}

                  disabled={disabled}

                  onChange={event =>
                    setTaxAmount(event.target.value)
                  }

                  className={inputClass}

                />

              </div>

              <div>

                <label className="mb-2 block text-sm">

                  Discount ({currency})

                </label>

                <input

                  type="number"

                  min={0}

                  step="0.01"

                  value={discount}

                  disabled={disabled}

                  onChange={event =>
                    setDiscount(event.target.value)
                  }

                  className={inputClass}

                />

              </div>

            </div>

            {/* ADDITIONAL NOTES */}

            <textarea

              rows={3}

              maxLength={5000}

              placeholder="Additional invoice notes (optional)"

              value={notes}

              disabled={disabled}

              onChange={event =>
                setNotes(event.target.value)
              }

              className={inputClass}

            />

            {/* PAYMENT LINK VALIDITY */}
            <div className="space-y-2 border border-slate-200 bg-slate-50 p-4">
              <label htmlFor="invoice-validity" className="block text-sm font-semibold">
                Payment link validity
              </label>
              <div className="grid grid-cols-2 gap-3">
                <input id="invoice-validity" type="number" min={1} max={maxValidity} step={1}
                  value={validity} disabled={disabled} className={inputClass}
                  onChange={event => setValidity(event.target.value)} />
                <select aria-label="Payment validity unit" value={validityUnit}
                  disabled={disabled} className={inputClass}
                  onChange={event => setValidityUnit(event.target.value as typeof validityUnit)}>
                  <option value="minutes">Minutes</option>
                  <option value="hours">Hours</option>
                  <option value="days">Days</option>
                </select>
              </div>
              <p className="text-xs text-slate-600">Countdown starts when the invoice is published. Validity: 1 minute to 30 days.</p>
              {!validTimer && <p className="text-xs text-red-700">Enter a valid duration.</p>}
            </div>

            {/* INVOICE TOTALS */}

            <div className="space-y-3 border-t border-slate-200 pt-4 text-sm">

              <div className="flex justify-between">

                <span>Billing Country</span>

                <span>

                  {billingCountry === 'US'
                    ? 'United States'
                    : 'Canada'}

                </span>

              </div>

              <div className="flex justify-between">

                <span>Subtotal</span>

                <span>

                  {currency} {subtotal.toFixed(2)}

                </span>

              </div>

              <div className="flex justify-between">

                <span>Tax</span>

                <span>

                  {currency}{' '}
                  {(Number(taxAmount) || 0).toFixed(2)}

                </span>

              </div>

              <div className="flex justify-between">

                <span>Discount</span>

                <span>

                  −{currency}{' '}
                  {(Number(discount) || 0).toFixed(2)}

                </span>

              </div>

              <div className="flex justify-between border-t border-slate-200 pt-4 text-xl font-bold text-navy-900">

                <span>Total</span>

                <span>

                  {currency} {total.toFixed(2)}

                </span>

              </div>

            </div>

            <Button

              type="button"

              disabled={disabled || !diagnosisSaved || !validTimer}

              onClick={generateInvoice}

            >

              <Receipt className="h-4 w-4" />

              {busy
                ? 'Processing...'
                : 'Generate Invoice'}

            </Button>

          </>

        )}

        {/* GENERATED INVOICE */}

        {invoice && (

          <div className="space-y-4 border border-emerald-200 bg-emerald-50 p-5">

            <div className="flex items-center gap-2 text-emerald-800">

              <CheckCircle2 className="h-5 w-5" />

              <strong>Invoice Generated</strong>

            </div>

            <p className="break-all text-sm">

              {invoice.invoiceNumber}

            </p>

            <p className="text-sm">

              Status: {invoice.status}

            </p>
            {invoice.paymentValidityMinutes != null && (
              <p className="text-sm">Payment validity: {invoice.paymentValidityMinutes} minutes</p>
            )}

            <p className="text-sm">

              Billing Country:{' '}

              {invoice.billingCountry === 'US'
                ? 'United States'
                : invoice.billingCountry === 'CA'
                  ? 'Canada'
                  : 'Not recorded'}

            </p>

            <p className="text-sm">

              Currency: {invoice.currency}

            </p>

            {!invoice.billingCountry && (

              <p className="text-sm text-amber-700">

                This invoice was created without a billing
                country and is not eligible for PayPal payment.

              </p>

            )}

            {invoice.items.map((item, index) => (

              <div

                key={index}

                className="flex justify-between gap-3 text-sm"

              >

                <span>

                  {item.description} × {item.quantity}

                </span>

                <span>

                  {invoice.currency}{' '}
                  {Number(item.amount).toFixed(2)}

                </span>

              </div>

            ))}

            <div className="border-t border-emerald-200 pt-3">

              <p className="text-xs text-slate-500">

                Total Payable

              </p>

              <p className="text-2xl font-bold text-navy-900">

                {invoice.currency}{' '}

                {Number(invoice.totalAmount).toFixed(2)}

              </p>

            </div>

            {invoice.status !== 'DRAFT' && (invoice.expiresAt || invoice.publicTokenExpiresAt || invoice.dueDate) && (
              <p className="text-sm">Payment deadline: {new Date((invoice.expiresAt || invoice.publicTokenExpiresAt || invoice.dueDate)!).toLocaleString()}</p>
            )}
            {invoice.notes && <p className="whitespace-pre-wrap break-words text-sm">{invoice.notes}</p>}
            {invoice.status === 'DRAFT' && (
              <div className="space-y-3">
                <fieldset className="space-y-2 border border-slate-200 bg-white p-4">
                  <legend className="px-1 text-sm font-semibold">Payment link validity after publishing</legend>
                  <div className="grid grid-cols-2 gap-3">
                    <input aria-label="Publication validity" type="number" min={1} max={maxValidity} step={1}
                      value={validity} disabled={disabled} className={inputClass}
                      onChange={event => setValidity(event.target.value)} />
                    <select aria-label="Publication validity unit" value={validityUnit} disabled={disabled} className={inputClass}
                      onChange={event => setValidityUnit(event.target.value as typeof validityUnit)}>
                      <option value="minutes">Minutes</option>
                      <option value="hours">Hours</option>
                      <option value="days">Days</option>
                    </select>
                  </div>
                  <p className="text-xs text-slate-600">Countdown starts on publication. Maximum 30 days.</p>
                  {!validTimer && <p className="text-xs text-red-700">Enter a valid duration.</p>}
                </fieldset>
              <Button

                type="button"

                disabled={disabled || !validTimer}

                onClick={publishInvoice}

              >

                {busy
                  ? 'Publishing...'
                  : 'Publish Invoice'}

              </Button>
              </div>

            )}

            {invoice.status !== 'DRAFT' && !published && (

              <p className="text-sm text-slate-600">

                This invoice has already been issued.

                Its original public link cannot be retrieved
                from the stored token hash.

              </p>

            )}

          </div>

        )}

        {/* CUSTOMER INVOICE LINK */}

        {published && (

          <div className="space-y-4 border border-blue-200 bg-blue-50 p-5">

            <h3 className="font-bold text-navy-900">

              Customer Invoice Link

            </h3>
            {published.expiresAt && (
              <p className="text-sm font-semibold text-slate-700">
                Payment deadline: {new Date(published.expiresAt).toLocaleString()}
              </p>
            )}
            {published.emailStatus === 'FAILED' && (
              <p className="text-sm text-amber-700">Email delivery failed. Copy the link and share it securely.</p>
            )}

            <input

              readOnly

              value={published.invoiceUrl}

              className={inputClass}

            />

            <div className="flex flex-wrap gap-3">

              <Button

                type="button"

                onClick={copyLink}

              >

                <Copy className="h-4 w-4" />

                Copy Invoice Link

              </Button>

              <a

                href={published.invoiceUrl}

                target="_blank"

                rel="noopener noreferrer"

                className="inline-flex items-center gap-2 border border-slate-300 bg-white px-4 py-2 text-sm"

              >

                <ExternalLink className="h-4 w-4" />

                Open Invoice

              </a>

            </div>

            <p className="text-xs text-slate-600">

              Copy the invoice link before closing this
              workspace. Share it only with the intended customer.

            </p>

            {!published.paymentAvailable && (

              <p className="text-sm text-amber-700">

                Invoice published successfully.

                Online checkout is not yet available
                through the customer invoice interface.

              </p>

            )}

          </div>

        )}

        {/* ERROR MESSAGE */}

        {error && (

          <p

            role="alert"

            className="border border-red-200 bg-red-50 p-3 text-sm text-red-700"

          >

            {error}

          </p>

        )}

      </section>

    </div>

  );

};
