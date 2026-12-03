
import React, { useEffect, useState } from 'react';

import { useParams } from 'react-router-dom';

import {
  Receipt,
  CreditCard,
  Printer,
} from 'lucide-react';

import { BrandLogo } from '@/components/common/BrandLogo';

import {
  invoiceService,
} from '@/services/invoice.service';

import type {
  PublicInvoice,
} from '@/services/invoice.service';

export const InvoicePage: React.FC = () => {

  const { token } = useParams<{ token: string }>();

  const [invoice, setInvoice] =
    useState<PublicInvoice | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] =
    useState<string | null>(null);

  // ==================== FETCH INVOICE ====================

  useEffect(() => {

    let cancelled = false;

    setLoading(true);

    setInvoice(null);

    setError(null);

    async function loadInvoice() {

      try {

        if (!token) {
          throw new Error('Invalid invoice link.');
        }

        const result =
          await invoiceService.getPublic(token);

        if (!cancelled) {
          setInvoice(result);
        }

      } catch {

        if (!cancelled) {

          setError(
            'This invoice is unavailable or the link is invalid.'
          );

        }

      } finally {

        if (!cancelled) {
          setLoading(false);
        }

      }

    }

    void loadInvoice();

    return () => {
      cancelled = true;
    };

  }, [token]);

  // ==================== LOADING ====================

  if (loading) {

    return (

      <div className="flex min-h-screen items-center justify-center bg-slate-50">

        Loading your invoice...

      </div>

    );

  }

  // ==================== ERROR ====================

  if (error || !invoice) {

    return (

      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">

        <div className="border border-red-200 bg-white p-8 text-red-700">

          {error ?? 'Invoice not found.'}

        </div>

      </div>

    );

  }

  function money(amount: string | number) {

    return new Intl.NumberFormat('en-US', {

      style: 'currency',

      currency: invoice!.currency,

    }).format(Number(amount));

  }

  // ==================== PAYMENT URL VALIDATION ====================

  let safePaymentUrl: string | null = null;

  if (
    invoice.status === 'SENT' &&
    invoice.paymentAvailable &&
    invoice.paymentUrl
  ) {

    try {

      const url = new URL(invoice.paymentUrl);

      const trustedHost = [
        'paypal.com',
        'www.paypal.com',
        'sandbox.paypal.com',
        'www.sandbox.paypal.com',
      ].includes(url.hostname);

      if (
        url.protocol === 'https:' &&
        trustedHost &&
        !url.username &&
        !url.password
      ) {

        safePaymentUrl = url.toString();

      }

    } catch {

      safePaymentUrl = null;

    }

  }

  // ==================== INTERFACE ====================

  return (

    <div className="min-h-screen bg-slate-100 px-4 py-10 print:bg-white print:p-0">

      <main className="mx-auto max-w-3xl border border-slate-200 bg-white p-6 shadow-card sm:p-10 print:border-0 print:shadow-none">

        {/* HEADER */}

        <div className="flex flex-wrap items-start justify-between gap-5">

          <div>

            <BrandLogo />

            <p className="mt-3 text-xs text-slate-500">

              Printer · Server · Wi-Fi Support

            </p>

          </div>

          <div className="text-right">

            <h1 className="font-display text-3xl font-bold text-navy-900">

              INVOICE

            </h1>

            <p className="mt-2 max-w-xs break-all text-xs text-slate-500">

              {invoice.invoiceNumber}

            </p>

            <p className="mt-2 text-sm font-semibold text-navy-900">

              {invoice.status === 'SENT'
                ? 'Awaiting Payment'
                : invoice.status}

            </p>

          </div>

        </div>

        {/* CUSTOMER DETAILS */}

        <div className="mt-8 grid grid-cols-1 gap-5 border-y border-slate-200 py-6 sm:grid-cols-2">

          <div>

            <p className="text-xs font-semibold uppercase text-slate-500">

              Billed To

            </p>

            <h2 className="mt-2 font-bold text-navy-900">

              {invoice.supportSession.customer.name}

            </h2>

            <p className="mt-1 text-sm text-slate-600">

              Customer ID:{' '}

              {invoice.supportSession.customer.customerNumber}

            </p>

          </div>

          <div className="sm:text-right">

            <p className="text-xs font-semibold uppercase text-slate-500">

              Invoice Date

            </p>

            <p className="mt-2 font-semibold">

              {new Date(
                invoice.createdAt
              ).toLocaleDateString('en-GB')}

            </p>

            <p className="mt-1 text-sm text-slate-500">

              Currency: {invoice.currency}

            </p>

          </div>

        </div>

        {/* DIAGNOSIS */}

        <section className="mt-6 bg-slate-50 p-4">

          <p className="text-xs font-semibold uppercase text-slate-500">

            Technical Diagnosis

          </p>

          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">

            {invoice.supportSession.diagnosis}

          </p>

        </section>

        {/* INVOICE ITEMS */}

        <div className="mt-8 overflow-x-auto">

          <table className="w-full text-left text-sm">

            <thead className="bg-navy-900 text-white">

              <tr>

                <th className="p-3">Description</th>

                <th className="p-3 text-right">Qty</th>

                <th className="p-3 text-right">Rate</th>

                <th className="p-3 text-right">Amount</th>

              </tr>

            </thead>

            <tbody>

              {invoice.items.map((item, index) => (

                <tr
                  key={index}
                  className="border-b border-slate-200"
                >

                  <td className="p-3">

                    {item.description}

                  </td>

                  <td className="p-3 text-right">

                    {item.quantity}

                  </td>

                  <td className="p-3 text-right">

                    {money(item.unitPrice)}

                  </td>

                  <td className="p-3 text-right font-medium">

                    {money(item.amount)}

                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

        {/* TOTALS */}

        <div className="ml-auto mt-6 max-w-sm space-y-3 text-sm">

          <div className="flex justify-between">

            <span>Subtotal</span>

            <span>{money(invoice.subtotal)}</span>

          </div>

          <div className="flex justify-between">

            <span>Tax</span>

            <span>{money(invoice.taxAmount)}</span>

          </div>

          <div className="flex justify-between">

            <span>Discount</span>

            <span>−{money(invoice.discount)}</span>

          </div>

          <div className="flex items-center justify-between border-t-2 border-navy-900 pt-4 text-xl font-bold text-navy-900">

            <span>Total</span>

            <span>{money(invoice.totalAmount)}</span>

          </div>

        </div>

        {/* NOTES */}

        {invoice.notes && (

          <section className="mt-8 border-t border-slate-200 pt-4">

            <p className="text-xs font-semibold uppercase text-slate-500">

              Additional Notes

            </p>

            <p className="mt-2 whitespace-pre-wrap text-sm">

              {invoice.notes}

            </p>

          </section>

        )}

        {/* PAYMENT */}

        <div className="mt-8 space-y-3 print:hidden">

          {invoice.status === 'PAID' ? (

            <div className="bg-emerald-50 p-4 text-center font-semibold text-emerald-700">

              Payment Completed

            </div>

          ) : safePaymentUrl ? (

            <a

              href={safePaymentUrl}

              rel="noreferrer"

              className="flex w-full items-center justify-center gap-2 bg-navy-900 p-4 font-semibold text-white"

            >

              <CreditCard className="h-5 w-5" />

              Pay {money(invoice.totalAmount)} Securely

            </a>

          ) : (

            <button

              type="button"

              disabled

              className="flex w-full cursor-not-allowed items-center justify-center gap-2 bg-slate-300 p-4 font-semibold text-slate-600"

            >

              <CreditCard className="h-5 w-5" />

              Online Payment Unavailable

            </button>

          )}

          <button

            type="button"

            onClick={() => window.print()}

            className="flex w-full items-center justify-center gap-2 border border-slate-300 p-3 text-sm"

          >

            <Printer className="h-4 w-4" />

            Print / Save as PDF

          </button>

        </div>

        {/* FOOTER */}

        <footer className="mt-8 border-t border-slate-200 pt-5 text-center">

          <Receipt className="mx-auto mb-2 h-5 w-5 text-slate-400" />

          <p className="text-sm text-slate-500">

            Thank you for choosing Lin &amp; S Corporation.

          </p>

        </footer>

      </main>

    </div>

  );

};
