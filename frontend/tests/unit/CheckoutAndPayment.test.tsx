import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CheckoutPage } from '@/pages/checkout/CheckoutPage';
import { PaymentStatusPage } from '@/pages/payment/PaymentStatusPage';
import { resetMockDb } from '@/mocks/db.mock';

function renderCheckoutApp(initialEntry = '/checkout?serviceId=svc-lin-advisory-01') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/payment/status" element={<PaymentStatusPage />} />
          <Route path="/chat" element={<div>Onboarding Portal Destination</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Checkout and Payment Verification Flow', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMockDb();
  });

  it('requires terms acceptance and customer fields before order creation', async () => {
    const user = userEvent.setup();
    renderCheckoutApp();

    const submitBtn = await screen.findByRole('button', { name: /Proceed to Payment/i });
    await user.click(submitBtn);

    expect(await screen.findByText(/Full name is required/i)).toBeInTheDocument();
    expect(
      screen.getByText(/You must accept the provisional terms and policies/i)
    ).toBeInTheDocument();
  });

  it('displays backend-verified payment failure and retry action when payment fails', async () => {
    renderCheckoutApp('/payment/status?orderId=ord-5005');

    expect(await screen.findByText(/Payment Was Not Completed/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Retry Payment/i })).toBeInTheDocument();
  });

  it('displays verified success, formal receipt breakdown, and onboarding CTA for paid order', async () => {
    renderCheckoutApp('/payment/status?orderId=ord-5001');

    expect(await screen.findByText(/Payment Verified Successfully/i)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: /RECEIPT LSC-2026-5001/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Net Total/i)).toBeInTheDocument();
    expect(screen.getByText(/Payment Details/i)).toBeInTheDocument();
    expect(screen.getByText(/Company Registration Number/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Actions/i })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Continue to 5-Question Onboarding/i })
    ).toBeInTheDocument();
  });
});
