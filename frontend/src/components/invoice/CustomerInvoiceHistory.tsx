import { useRef, useState } from 'react';

import {
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import {
  Plus,
  Loader2,
  AlertCircle,
} from 'lucide-react';

import { toast } from 'sonner';

import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/common/StateFeedback';

import { InvoiceBuilder } from './InvoiceBuilder';
import { InvoiceInspection } from './InvoiceInspection';

import { apiClient } from '@/services/api';
import { env } from '@/config/env';

import {
  formatCurrency,
  formatDateTime,
} from '@/utils/formatters';

import type { ApiResponse } from '@/types/api.types';
import type { CustomerRecord } from '@/types/domain.types';

import { invoiceService } from '@/services/invoice.service';

import type {
  Invoice,
  InvoiceSource,
} from '@/services/invoice.service';

// ==================== TYPES ====================

type HistoryInvoice = Pick<
  Invoice,
  | 'id'
  | 'invoiceNumber'
  | 'status'
  | 'totalAmount'
  | 'currency'
  | 'createdAt'
  | 'dueDate'
  | 'paymentExpired'
  | 'expiresAt'
  | 'publicTokenExpiresAt'
  | 'publicTokenRevokedAt'
  | 'renewalRequestedAt'
  | 'renewalSlackStatus'
>;

interface CustomerCase {
  id: string;
  status: string;
  category: string;
  issue: string | null;
  diagnosis: string | null;

  customer: {
    customerNumber: number | null;
  };

  invoices: HistoryInvoice[];
}

interface UnifiedInvoice extends HistoryInvoice {
  supportCase: CustomerCase | null;
  direct: boolean;
  source?: InvoiceSource;
  supportSessionId?: string | null;
}

interface Props {
  customer: CustomerRecord;
  portal: 'admin' | 'agent';
}

type ReplacementResult =
  | {
      outcome: 'PAID';
      invoiceId: string;
    }
  | {
      outcome: 'DRAFT_CREATED';
      invoiceId: string;
      invoiceNumber: string;
      source: InvoiceSource;
      supportSessionId: string | null;
    };

type InvoiceAction =
  | {
      type: 'DRAFT';
      invoice: UnifiedInvoice;
      label: string;
    }
  | {
      type: 'REPLACEMENT';
      invoice: UnifiedInvoice;
      label: string;
    }
  | {
      type: 'INSPECT';
      invoice: UnifiedInvoice;
      label: string;
    }
  | {
      type: 'SUPPORT';
      supportCase: CustomerCase;
      label: string;
    }
  | {
      type: 'DIRECT';
      label: string;
    };

// ==================== ERROR MESSAGE ====================

function getErrorMessage(error: unknown): string {

  if (typeof error === 'object' && error !== null) {

    const apiError = error as {
      response?: {
        data?: {
          message?: string;
        };
      };
      message?: string;
    };

    return (
      apiError.response?.data?.message ||
      apiError.message ||
      'Unable to complete invoice operation.'
    );

  }

  return 'Unable to complete invoice operation.';

}

// ==================== EXPIRY CHECK ====================

function isExpired(invoice: HistoryInvoice): boolean {

  if (
    !['SENT', 'PROCESSING'].includes(invoice.status)
  ) {
    return false;
  }

  if (invoice.publicTokenRevokedAt) {
    return false;
  }

  if (invoice.paymentExpired) {
    return true;
  }

  const deadlines = [
    invoice.expiresAt,
    invoice.publicTokenExpiresAt,
    invoice.dueDate,
  ]
    .filter(
      (value): value is string =>
        typeof value === 'string'
    )
    .map(value => Date.parse(value))
    .filter(Number.isFinite);

  if (!deadlines.length) {
    return false;
  }

  return Math.min(...deadlines) <= Date.now();

}

// ==================== STATUS LABEL ====================

function getInvoiceStatus(invoice: UnifiedInvoice) {

  if (invoice.status === 'PAID') {

    return {
      label: 'Paid',
      className: 'text-emerald-700',
    };

  }

  if (invoice.status === 'CANCELLED') {

    return {
      label: 'Cancelled',
      className: 'text-slate-500',
    };

  }

  if (invoice.status === 'REFUNDED') {

    return {
      label: 'Refunded',
      className: 'text-slate-600',
    };

  }

  if (invoice.status === 'DRAFT') {

    return {
      label: 'Draft',
      className: 'text-slate-600',
    };

  }

  if (isExpired(invoice)) {

    return {
      label: 'Expired',
      className: 'text-red-700',
    };

  }

  if (invoice.status === 'PROCESSING') {

    return {
      label: 'Processing',
      className: 'text-amber-700',
    };

  }

  return {
    label: 'Awaiting payment',
    className: 'text-blue-700',
  };

}

// ==================== COMPONENT ====================

export function CustomerInvoiceHistory({
  customer,
  portal,
}: Props) {

  const client = useQueryClient();

  const [generating, setGenerating] =
    useState(false);

  const [caseId, setCaseId] =
    useState('');

  const [invoiceId, setInvoiceId] =
    useState('');

  const [draftInvoiceId, setDraftInvoiceId] =
    useState<string | undefined>();

  const [selectedAction, setSelectedAction] =
    useState('');

  const [actionModalOpen, setActionModalOpen] =
    useState(false);

  const [busy, setBusy] =
    useState(false);

  const busyRef = useRef(false);

  const [operationError, setOperationError] =
    useState<string | null>(null);

  // ==================== QUERY KEYS ====================

  const queryKey = [
    'customer-invoices',
    portal,
    customer.id,
  ];

  const invoiceQueryKey = [
    'direct-invoices',
    portal,
    customer.id,
  ];

  // ==================== SUPPORT CASE HISTORY ====================

  const history = useQuery({

    queryKey,

    enabled: !env.useMockApi,

    refetchInterval: 30000,

    queryFn: async () => {

      const { data } = await apiClient.get<
        ApiResponse<{
          supportSessions: CustomerCase[];
        }>
      >(
        `/${portal}/customers/${encodeURIComponent(customer.id)}`
      );

      return data.data.supportSessions ?? [];

    },

  });

  // ==================== CUSTOMER INVOICES ====================

  const invoiceHistory = useQuery({

    queryKey: invoiceQueryKey,

    enabled: !env.useMockApi,

    refetchInterval: 30000,

    queryFn: () =>
      invoiceService.getCustomerInvoices(
        customer.id
      ),

  });

  const cases = history.data ?? [];

  // ==================== MERGE CASE INVOICES ====================

  const invoiceMap =
    new Map<string, UnifiedInvoice>();

  for (const supportCase of cases) {

    for (const invoice of supportCase.invoices ?? []) {

      invoiceMap.set(invoice.id, {

        ...invoice,

        supportCase,

        source: 'SUPPORT_SESSION',

        supportSessionId: supportCase.id,

        direct: false,

      });

    }

  }

  // Use the invoice endpoint to enrich support invoices
  // with expiration and renewal information.
  //
  // This also includes standalone direct-call invoices.

  for (const invoice of invoiceHistory.data ?? []) {

    const existing =
      invoiceMap.get(invoice.id);

    const supportCase =

      invoice.supportSessionId

        ? cases.find(
            item =>
              item.id === invoice.supportSessionId
          ) ?? existing?.supportCase ?? null

        : existing?.supportCase ?? null;

    invoiceMap.set(invoice.id, {

      ...existing,

      ...invoice,

      supportCase,

      direct:
        invoice.source === 'DIRECT_CALL',

    });

  }

  const invoices = [

    ...invoiceMap.values(),

  ].sort(

    (a, b) =>
      Date.parse(b.createdAt) -
      Date.parse(a.createdAt)

  );

  // ==================== DATA AVAILABILITY ====================

  const ready =

    !env.useMockApi &&

    history.isSuccess &&

    invoiceHistory.isSuccess;

  // ==================== SUPPORT CASE ELIGIBILITY ====================

  const canInvoice = (
    supportCase: CustomerCase
  ) => supportCase.status === 'ACTIVE';

  const eligibleCases = cases.filter(

    supportCase =>

      canInvoice(supportCase) &&

      !invoices.some(

        invoice =>

          invoice.supportSessionId === supportCase.id &&

          invoice.status !== 'CANCELLED'

      )

  );

  // ==================== EXISTING DRAFTS ====================

  const draftInvoices = invoices.filter(

    invoice =>

      invoice.status === 'DRAFT' &&

      (

        invoice.direct ||

        (

          invoice.supportCase !== null &&

          canInvoice(invoice.supportCase)

        )

      )

  );

  const hasAnyDraft = invoices.some(

    invoice => invoice.status === 'DRAFT'

  );

  // ==================== OUTSTANDING INVOICES ====================

  const outstandingInvoices = invoices.filter(

    invoice =>

      invoice.status === 'SENT' ||

      invoice.status === 'PROCESSING'

  );

  // ==================== REPLACEMENT REQUESTS ====================

  const replacementInvoices =
    outstandingInvoices.filter(

      invoice =>

        isExpired(invoice) &&

        Boolean(invoice.renewalRequestedAt) &&

        !invoice.publicTokenRevokedAt &&

        (

          invoice.direct ||

          (

            invoice.supportCase !== null &&

            canInvoice(invoice.supportCase)

          )

        )

    );

  // ==================== CUSTOMER INFORMATION ====================

  const customerNumber =

    'customerNumber' in customer &&

    typeof customer.customerNumber === 'number'

      ? customer.customerNumber

      : null;

  const selectedCase = cases.find(

    supportCase => supportCase.id === caseId

  );

  // ==================== DETERMINE AVAILABLE ACTIONS ====================

  const actions: InvoiceAction[] = [];

  if (ready) {

    // First priority: continue existing drafts.

    for (const invoice of draftInvoices) {

      actions.push({

        type: 'DRAFT',

        invoice,

        label: `Continue draft — ${invoice.invoiceNumber}`,

      });

    }

    // Second priority: requested replacements.

    for (const invoice of replacementInvoices) {

      actions.push({

        type: 'REPLACEMENT',

        invoice,

        label: `Replace expired invoice — ${invoice.invoiceNumber}`,

      });

    }

    // If unpaid invoices exist, allow them to be inspected
    // instead of silently creating duplicate charges.

    if (
      actions.length === 0 &&
      outstandingInvoices.length > 0
    ) {

      for (const invoice of outstandingInvoices) {

        actions.push({

          type: 'INSPECT',

          invoice,

          label: `Review existing invoice — ${invoice.invoiceNumber}`,

        });

      }

    }

    // New invoices are available only when there are
    // no outstanding invoices or existing drafts.

    if (
      !hasAnyDraft &&
      outstandingInvoices.length === 0
    ) {

      if (eligibleCases.length > 0) {

        for (const supportCase of eligibleCases) {

          actions.push({

            type: 'SUPPORT',

            supportCase,

            label: `Create invoice — ${
              supportCase.issue ||
              supportCase.category
            }`,

          });

        }

      } else {

        // Existing customers can receive a standalone
        // invoice without creating another support case.

        actions.push({

          type: 'DIRECT',

          label: 'Create new invoice',

        });

      }

    }

  }

  // ==================== ACTION IDENTIFIER ====================

  function getActionKey(action: InvoiceAction) {

    switch (action.type) {

      case 'DRAFT':

      case 'REPLACEMENT':

      case 'INSPECT':

        return `${action.type}:${action.invoice.id}`;

      case 'SUPPORT':

        return `SUPPORT:${action.supportCase.id}`;

      case 'DIRECT':

        return 'DIRECT';

    }

  }

  // ==================== REFRESH DATA ====================

  const refresh = () => {

    const keys = [

      queryKey,

      invoiceQueryKey,

      ['admin-customers'],

      ['admin-orders'],

      ['admin-orders-all'],

      ['admin-payments'],

      ['admin-dispatch-overview'],

      ['agent-customers'],

    ];

    for (const key of keys) {

      void client.invalidateQueries({

        queryKey: key,

      });

    }

  };

  async function refreshInvoiceHistory() {

    await Promise.all([

      history.refetch(),

      invoiceHistory.refetch(),

    ]);

  }

  // ==================== OPEN BUILDER ====================

  function openBuilder(

    supportSessionId?: string | null,

    existingDraftId?: string

  ) {

    setInvoiceId('');

    setCaseId(
      supportSessionId ?? ''
    );

    setDraftInvoiceId(
      existingDraftId
    );

    setGenerating(true);

  }

  // ==================== CREATE REPLACEMENT ====================

  async function createReplacement(
    invoice: UnifiedInvoice
  ) {

    // Server verifies the original PayPal order.
    // Only the backend can cancel the old invoice
    // and create a replacement draft.

    const { data } = await apiClient.post<
      ApiResponse<ReplacementResult>
    >(

      `/invoices/${encodeURIComponent(invoice.id)}/replacement-draft`,

      {}

    );

    const result = data.data;

    if (result.outcome === 'PAID') {

      toast.success(
        'Previous payment has already been completed. The original invoice has been updated.'
      );

      await refreshInvoiceHistory();

      refresh();

      return;

    }

    if (result.outcome !== 'DRAFT_CREATED') {

      throw new Error(
        'Unexpected replacement invoice response.'
      );

    }

    const sessionId =

      result.source === 'SUPPORT_SESSION'

        ? result.supportSessionId

        : null;

    if (
      result.source === 'SUPPORT_SESSION' &&
      !sessionId
    ) {

      throw new Error(
        'Replacement support session unavailable.'
      );

    }

    await refreshInvoiceHistory();

    openBuilder(

      sessionId,

      result.invoiceId

    );

    refresh();

    toast.success(
      'Replacement invoice draft created. Select a new payment validity period.'
    );

  }

  // ==================== EXECUTE INVOICE ACTION ====================

  async function executeAction(
    action: InvoiceAction
  ) {

    if (
      busyRef.current ||
      generating
    ) {
      return;
    }

    busyRef.current = true;

    setBusy(true);

    setOperationError(null);

    setActionModalOpen(false);

    try {

      switch (action.type) {

        // ==================== RESUME DRAFT ====================

        case 'DRAFT':

          openBuilder(

            action.invoice.supportSessionId ??
              action.invoice.supportCase?.id,

            action.invoice.id

          );

          break;

        // ==================== REPLACEMENT ====================

        case 'REPLACEMENT':

          await createReplacement(
            action.invoice
          );

          break;

        // ==================== INSPECT EXISTING ====================

        case 'INSPECT':

          setInvoiceId(
            action.invoice.id
          );

          break;

        // ==================== NEW SUPPORT INVOICE ====================

        case 'SUPPORT':

          openBuilder(
            action.supportCase.id
          );

          break;

        // ==================== NEW DIRECT INVOICE ====================

        case 'DIRECT':

          openBuilder();

          break;

      }

    } catch (error) {

      const message =
        getErrorMessage(error);

      setOperationError(message);

      toast.error(message);

      await refreshInvoiceHistory();

    } finally {

      busyRef.current = false;

      setBusy(false);

    }

  }

  // ==================== SINGLE GENERATE BUTTON ====================

  function handleGenerateInvoice() {

    if (

      !ready ||

      generating ||

      busyRef.current ||

      actions.length === 0

    ) {

      return;

    }

    setOperationError(null);

    // When the action is unambiguous, open it immediately.

    if (actions.length === 1) {

      void executeAction(
        actions[0]
      );

      return;

    }

    // Multiple drafts, cases or replacements:
    // let the technician choose the relevant record.

    setSelectedAction(
      getActionKey(actions[0])
    );

    setActionModalOpen(true);

  }

  // ==================== CLOSE BUILDER ====================

  function closeBuilder() {

    setGenerating(false);

    setCaseId('');

    setDraftInvoiceId(undefined);

    refresh();

  }

  // ==================== SELECTED ACTION ====================

  const chosenAction = actions.find(

    action =>
      getActionKey(action) === selectedAction

  );

  // ==================== GENERATE BUTTON AVAILABILITY ====================

  const canGenerate =

    ready &&

    !generating &&

    !busy &&

    actions.length > 0;

  // ==================== INTERFACE ====================

  return (

    <section className="space-y-4 rounded-[20px] border border-slate-200 bg-white p-5 sm:p-6">

      {/* ==================== HEADER ==================== */}

      <header className="flex flex-wrap items-start justify-between gap-3">

        <div>

          <h3 className="font-display text-lg font-bold text-navy-900">

            Invoice history

          </h3>

          <p className="mt-1 text-xs text-slate-600">

            View customer invoices, generate new
            invoices and manage replacement requests.

          </p>

        </div>

        {/* SINGLE GENERATE INVOICE BUTTON */}

        <Button

          type="button"

          size="sm"

          disabled={!canGenerate}

          onClick={handleGenerateInvoice}

        >

          {busy ? (

            <Loader2 className="h-4 w-4 animate-spin" />

          ) : (

            <Plus className="h-4 w-4" />

          )}

          {busy

            ? 'Please wait...'

            : 'Generate Invoice'}

        </Button>

      </header>

      {/* ==================== REPLACEMENT REQUEST ALERT ==================== */}

      {!generating &&

        replacementInvoices.length > 0 && (

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5">

            <div className="flex items-start gap-2">

              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />

              <div>

                <p className="text-xs font-semibold text-amber-900">

                  Replacement invoice requested

                </p>

                <p className="mt-1 text-xs leading-relaxed text-amber-800">

                  Click Generate Invoice to verify the
                  previous payment and prepare a
                  replacement invoice.

                </p>

              </div>

            </div>

          </div>

        )}

      {/* ==================== OPERATION ERROR ==================== */}

      {operationError && (

        <div

          role="alert"

          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"

        >

          <AlertCircle className="h-4 w-4 shrink-0" />

          <span>

            {operationError}

          </span>

        </div>

      )}

      {/* ==================== BUILDER INFORMATION ==================== */}

      {generating && (

        <p className="text-xs text-slate-500">

          Select the payment validity before publishing.
          Copy the generated link before closing the builder.

        </p>

      )}

      {/* ==================== LOADING AND ERROR STATES ==================== */}

      {(history.isError || invoiceHistory.isError) ? (

        <ErrorState

          description="Unable to load invoice history."

          onRetry={() => {

            void refreshInvoiceHistory();

          }}

        />

      ) : !env.useMockApi && (

        history.isPending ||

        invoiceHistory.isPending

      ) ? (

        <p

          role="status"

          className="text-sm text-slate-600"

        >

          Loading invoice history…

        </p>

      ) : invoices.length === 0 ? (

        <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">

          No invoices recorded.

        </p>

      ) : (

        /* ==================== INVOICE HISTORY ==================== */

        <div className="divide-y divide-slate-100">

          {invoices.map(invoice => {

            const status =
              getInvoiceStatus(invoice);

            const expired =
              isExpired(invoice);

            const replacementRequested =

              expired &&

              Boolean(invoice.renewalRequestedAt);

            return (

              <div

                key={invoice.id}

                className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm"

              >

                {/* INVOICE DETAILS */}

                <div className="min-w-0 flex-1">

                  <p className="break-all font-semibold text-navy-900">

                    {invoice.invoiceNumber}

                  </p>

                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">

                    <span className="text-slate-600">

                      {formatDateTime(
                        invoice.createdAt
                      )}

                    </span>

                    <span className="text-slate-400">

                      ·

                    </span>

                    <span

                      className={`font-semibold ${status.className}`}

                    >

                      {status.label}

                    </span>

                    <span className="text-slate-400">

                      ·

                    </span>

                    <span className="text-slate-600">

                      {invoice.direct

                        ? 'Direct call'

                        : 'Support session'}

                    </span>

                  </div>

                  {/* PAYMENT DEADLINE */}

                  {invoice.dueDate && (

                    <p className="mt-1 text-xs text-slate-500">

                      Deadline: {' '}

                      {formatDateTime(
                        invoice.dueDate
                      )}

                    </p>

                  )}

                  {/* REPLACEMENT REQUEST */}

                  {replacementRequested && (

                    <p className="mt-1.5 text-xs font-semibold text-amber-700">

                      Replacement requested

                    </p>

                  )}

                  {replacementRequested &&

                    invoice.renewalRequestedAt && (

                      <p className="mt-0.5 text-[11px] text-slate-500">

                        Requested: {' '}

                        {formatDateTime(
                          invoice.renewalRequestedAt
                        )}

                      </p>

                    )}

                  {/* PREVIOUS PAYMENT STATUS */}

                  {expired &&

                    invoice.status === 'PROCESSING' && (

                      <p className="mt-1 text-[11px] text-slate-500">

                        Previous payment requires verification.

                      </p>

                    )}

                  {/* SLACK DELIVERY FAILURE */}

                  {replacementRequested &&

                    invoice.renewalSlackStatus === 'FAILED' && (

                      <p className="mt-1 text-[11px] text-red-600">

                        Slack notification delivery failed.

                      </p>

                    )}

                </div>

                {/* AMOUNT AND INSPECTION */}

                <div className="flex flex-wrap items-center gap-2">

                  <span className="font-semibold text-navy-900">

                    {formatCurrency(

                      Number(invoice.totalAmount),

                      invoice.currency

                    )}

                    {' '}

                    {invoice.currency}

                  </span>

                  <Button

                    type="button"

                    variant="outline"

                    size="sm"

                    disabled={generating || busy}

                    onClick={() => {

                      setInvoiceId(
                        invoice.id
                      );

                    }}

                  >

                    Inspect invoice

                  </Button>

                </div>

              </div>

            );

          })}

        </div>

      )}

      {/* ==================== EXISTING DRAFT INFORMATION ==================== */}

      {ready &&

        !generating &&

        draftInvoices.length > 0 && (

          <p className="text-xs text-slate-600">

            Click Generate Invoice to continue an
            existing draft.

          </p>

        )}

      {/* ==================== EXISTING PAYMENT INFORMATION ==================== */}

      {ready &&

        !generating &&

        draftInvoices.length === 0 &&

        replacementInvoices.length === 0 &&

        outstandingInvoices.length > 0 && (

          <p className="text-xs text-slate-600">

            An unpaid invoice already exists.
            Click Generate Invoice to review it.

          </p>

        )}

      {/* ==================== UNAVAILABLE ACTION ==================== */}

      {ready &&

        !generating &&

        actions.length === 0 && (

          <p className="text-xs text-slate-600">

            No eligible invoice action is available.
            Review the existing invoice or support
            case permissions.

          </p>

        )}

      {/* ==================== MULTIPLE ACTION SELECTION ==================== */}

      <Modal

        open={actionModalOpen}

        onClose={() => {

          if (!busy) {

            setActionModalOpen(false);

          }

        }}

        title="Select invoice"

      >

        <div className="space-y-4">

          <p className="text-sm leading-relaxed text-slate-600">

            Multiple invoice actions are available.
            Select the invoice or support case you
            want to continue with.

          </p>

          <div className="space-y-2">

            {actions.map(action => {

              const key =
                getActionKey(action);

              return (

                <label

                  key={key}

                  className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm hover:bg-slate-50"

                >

                  <input

                    type="radio"

                    name="invoice-action"

                    value={key}

                    checked={
                      selectedAction === key
                    }

                    onChange={() =>
                      setSelectedAction(key)
                    }

                    className="mt-0.5"

                  />

                  <span className="break-all text-navy-900">

                    {action.label}

                  </span>

                </label>

              );

            })}

          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">

            <Button

              type="button"

              variant="outline"

              disabled={busy}

              onClick={() =>
                setActionModalOpen(false)
              }

            >

              Cancel

            </Button>

            <Button

              type="button"

              disabled={
                busy || !chosenAction
              }

              onClick={() => {

                if (chosenAction) {

                  void executeAction(
                    chosenAction
                  );

                }

              }}

            >

              Continue

            </Button>

          </div>

        </div>

      </Modal>

      {/* ==================== INVOICE INSPECTION ==================== */}

      <Modal

        open={Boolean(invoiceId)}

        onClose={() =>
          setInvoiceId('')
        }

        variant="fullscreen"

        title="Invoice details"

      >

        {invoiceId && (

          <div className="mx-auto max-w-5xl">

            <InvoiceInspection

              invoiceId={invoiceId}

            />

          </div>

        )}

      </Modal>

      {/* ==================== STANDALONE INVOICE BUILDER ==================== */}

      {generating && !caseId && (

        <div className="space-y-4 border-t border-slate-200 pt-4">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div>

              <p className="text-sm font-semibold text-navy-900">

                Invoice Builder

              </p>

              <p className="mt-1 text-xs text-slate-500">

                Create or publish a customer invoice.

              </p>

            </div>

            <Button

              type="button"

              variant="outline"

              size="sm"

              onClick={closeBuilder}

            >

              Close invoice builder

            </Button>

          </div>

          <InvoiceBuilder

            key={`${customer.id}:${draftInvoiceId ?? 'new'}`}

            customerId={customer.id}

            customerNumber={customerNumber}

            customerName={customer.fullName}

            draftInvoiceId={draftInvoiceId}

            billingOnly

            invoiceOnly

            draftsOnly

            onInvoiceGenerated={refresh}

          />

        </div>

      )}

      {/* ==================== SUPPORT SESSION INVOICE BUILDER ==================== */}

      {generating && selectedCase && (

        <div className="space-y-4 border-t border-slate-200 pt-4">

          <div className="flex flex-wrap items-end justify-between gap-3">

            <p className="text-sm font-semibold text-navy-900">

              {selectedCase.issue ||
                selectedCase.category}

            </p>

            <Button

              type="button"

              variant="outline"

              size="sm"

              onClick={closeBuilder}

            >

              Close invoice builder

            </Button>

          </div>

          <InvoiceBuilder

            key={`${selectedCase.id}:${draftInvoiceId ?? 'new'}`}

            sessionId={selectedCase.id}

            draftInvoiceId={draftInvoiceId}

            customerNumber={
              selectedCase.customer.customerNumber
            }

            customerName={customer.fullName}

            existingIssue={
              selectedCase.issue
            }

            existingDiagnosis={
              selectedCase.diagnosis
            }

            draftsOnly

            onInvoiceGenerated={refresh}

          />

        </div>

      )}

      {/* ==================== MISSING SUPPORT CASE ==================== */}

      {generating && caseId && !selectedCase && (

        <div className="space-y-3 rounded-lg border border-red-200 bg-red-50 p-4">

          <p className="text-xs text-red-700">

            The associated support session could not
            be loaded. Refresh the customer history
            before continuing.

          </p>

          <Button

            type="button"

            size="sm"

            variant="outline"

            onClick={closeBuilder}

          >

            Close invoice builder

          </Button>

        </div>

      )}

    </section>

  );

}