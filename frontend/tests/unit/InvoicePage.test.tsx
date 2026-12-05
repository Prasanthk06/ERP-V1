import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { InvoicePage } from '@/pages/invoice/InvoicePage';
import { invoiceService, type PublicInvoice } from '@/services/invoice.service';

const BASE_INVOICE: PublicInvoice = {
  invoiceNumber: 'INV-2026-0042',
  status: 'SENT',
  billingCountry: 'US',
  currency: 'USD',
  subtotal: '240.00',
  taxAmount: '24.00',
  discount: '0.00',
  totalAmount: '264.00',
  paymentUrl: null,
  paymentAvailable: false,
  notes: 'Diagnosis verified with client IT lead.',
  createdAt: '2026-12-03T10:00:00.000Z',
  items: [
    {
      description: 'Server Diagnostic & Recovery Session',
      quantity: 2,
      unitPrice: '120.00',
      amount: '240.00',
    },
  ],
  supportSession: {
    category: 'SERVER',
    diagnosis: 'PostgreSQL pool exhaustion diagnosed and remediated.',
    customer: {
      customerNumber: 1000001,
      name: 'Jordan Lin',
    },
  },
};

describe('Public InvoicePage (/invoice/:token)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders formal invoice layout with API-derived totals and disabled payment when PayPal URL is absent', async () => {
    vi.spyOn(invoiceService, 'getPublic').mockResolvedValueOnce(BASE_INVOICE);

    render(
      <MemoryRouter initialEntries={['/invoice/sample-token']}>
        <Routes>
          <Route path="/invoice/:token" element={<InvoicePage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: /INVOICE\s+INV-2026-0042/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: /Jordan Lin/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Customer ID:\s*1000001/i)).toBeInTheDocument();
    expect(screen.getByText(/Server Diagnostic & Recovery Session/i)).toBeInTheDocument();
    expect(screen.getByText(/PayPal payment status/i)).toBeInTheDocument();

    const payBtn = screen.getByRole('button', { name: /Online Payment Unavailable/i });
    expect(payBtn).toBeDisabled();
  });

  it('renders trusted PayPal payment link only when paymentAvailable is true with https paypal.com URL', async () => {
    vi.spyOn(invoiceService, 'getPublic').mockResolvedValueOnce({
      ...BASE_INVOICE,
      paymentAvailable: true,
      paymentUrl: 'https://www.sandbox.paypal.com/invoice/p/#INV-2026-0042',
    });

    render(
      <MemoryRouter initialEntries={['/invoice/sample-token']}>
        <Routes>
          <Route path="/invoice/:token" element={<InvoicePage />} />
        </Routes>
      </MemoryRouter>
    );

    const payLink = await screen.findByRole('link', { name: /Pay \$264\.00 Securely/i });
    expect(payLink).toHaveAttribute(
      'href',
      'https://www.sandbox.paypal.com/invoice/p/#INV-2026-0042'
    );
  });
});
