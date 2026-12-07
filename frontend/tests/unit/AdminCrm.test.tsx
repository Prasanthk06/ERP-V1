import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AppRouter } from '@/routes/AppRouter';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';
import '@/pages/admin/AdminLoginPage';
import '@/pages/admin/AdminDashboardPage';
import '@/pages/admin/AdminCustomersPage';

vi.mock('@/config/env', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/env')>();
  return { env: { ...actual.env, useMockApi: false } };
});

function renderWithRouter(initialEntry: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppRouter />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Admin CRM Protection and Customer Filtering', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useAppStore.setState({ adminUser: null, adminSessionExpired: false });
  });

  afterEach(() => {
    vi.mocked(apiClient.get).mockRestore?.();
    vi.mocked(apiClient.post).mockRestore?.();
  });

  it('redirects unauthenticated users from /admin/dashboard to /admin/login', async () => {
    renderWithRouter('/admin/dashboard');
    expect(await screen.findByRole('heading', { name: /^Login$/i })).toBeInTheDocument();
  });

  it('authenticates admin user and searches CRM customers', async () => {
    const user = userEvent.setup();
    renderWithRouter('/admin/login');

    const token = 'test.' + btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 600 })) + '.test';
    vi.spyOn(apiClient, 'post').mockResolvedValue({ data: { data: {
      token, user: { id: 'admin-1', name: 'Test Admin', email: 'admin@example.com', role: 'ADMIN' },
    } } });
    const invoice = { id: 'invoice-1', invoiceNumber: 'INV-TEST-001', status: 'SENT', currency: 'USD',
      totalAmount: '42.00', createdAt: '2026-12-01T12:00:00Z', dueDate: null };
    const supportSessions = [{ id: 'case-1', status: 'CLOSED', category: 'PRINTER', issue: 'Printer stalled',
      customer: { customerNumber: 1000001 }, invoices: [invoice] }];
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/admin/customers') return { data: { data: [
        { id: 'marcus', name: 'Marcus Vance', company: 'Acme', supportSessions: [] },
        { id: 'claire', name: 'Claire Takahashi', company: 'Veridian', supportSessions },
      ] } };
      if (url === '/admin/customers/marcus') return { data: { data: { supportSessions: [] } } };
      if (url === '/admin/customers/claire') return { data: { data: { supportSessions } } };
      if (url === '/admin/dashboard') return { data: { data: { queue: [], sessions: [], technicians: [] } } };
      return { data: { data: [] } };
    });
    await user.type(await screen.findByLabelText(/Corporate Email/i), 'admin@example.com');
    await user.type(screen.getByLabelText(/^Password/i), 'TestPassword473!');
    await user.click(screen.getByRole('button', { name: /^Login$/i }));

    expect(
      await screen.findByText(/Admin Dispatch & Operations Dashboard/i, {}, { timeout: 10000 })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Customers' }));
    expect(await screen.findByText('Marcus Vance', {}, { timeout: 8000 })).toBeInTheDocument();

    const searchInput = screen.getByLabelText(/Search customers/i);
    await user.type(searchInput, 'Veridian');

    expect(await screen.findByText('Claire Takahashi', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByText('Marcus Vance')).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Total Spent' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Inspect' }));
    expect(await screen.findByText('INV-TEST-001')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generate New Invoice' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Back to Customers' }));
    await user.clear(screen.getByLabelText(/Search customers/i));
    const customer = await screen.findByText('Marcus Vance');
    const row = customer.closest('tr');
    await user.click(within(row!).getByRole('button', { name: 'Inspect' }));
    await screen.findByText('No invoices recorded.');
    await user.click(screen.getByRole('button', { name: 'Generate New Invoice' }));
    expect(screen.getByRole('button', { name: /^Generate Invoice$/i })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Save Resolution' })).not.toBeInTheDocument();
  }, 25000);

  it('opens the employee customer directory and starts an invoice for an assigned case', async () => {
    useAppStore.getState().setAdminUser({
      id: 'employee-1', name: 'Test Employee', email: 'employee@example.com',
      role: 'support_analyst', backendRole: 'AGENT',
      permissions: { manageServices: false, issueRefunds: false, viewConversations: true },
    });
    const invoices = [{ id: 'old-invoice', invoiceNumber: 'INV-EMPLOYEE-001', status: 'SENT', currency: 'USD', totalAmount: '50.00', createdAt: '2026-12-01T12:00:00Z' }];
    const supportSessions = [{
      id: 'case-1', status: 'ACTIVE', category: 'PRINTER', issue: 'Printer stalled',
      diagnosis: 'Restarted the spooler', customer: { customerNumber: 1000001 }, invoices,
    }];
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/agent/customers') return { data: { data: [{
        id: 'claire', name: 'Claire Takahashi', company: 'Veridian', supportSessions,
      }] } };
      if (url === '/agent/customers/claire') return { data: { data: { supportSessions } } };
      if (url === '/agent/sessions/case-1') return { data: { data: { diagnosis: 'Restarted the spooler', invoices } } };
      return { data: { data: [] } };
    });

    const user = userEvent.setup();
    renderWithRouter('/employee/dashboard');
    await user.click(await screen.findByRole('link', { name: 'Customer Management' }));
    expect(await screen.findByText('Claire Takahashi')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Inspect' }));
    const generate = await screen.findByRole('button', { name: 'Generate New Invoice' });
    await screen.findByText('INV-EMPLOYEE-001');
    await user.click(generate);
    expect(screen.getByRole('button', { name: 'Close invoice builder' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /^Generate Invoice$/i })).toBeInTheDocument();
    expect(apiClient.get).not.toHaveBeenCalledWith('/invoices/old-invoice');
  });
});
