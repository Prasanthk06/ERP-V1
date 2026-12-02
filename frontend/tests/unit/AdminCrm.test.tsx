import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AppRouter } from '@/routes/AppRouter';
import { resetMockDb } from '@/mocks/db.mock';
import { useAppStore } from '@/store/useAppStore';
import '@/pages/admin/AdminLoginPage';
import '@/pages/admin/AdminDashboardPage';
import '@/pages/admin/AdminCustomersPage';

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
    resetMockDb();
  });

  it('redirects unauthenticated users from /admin/dashboard to /admin/login', async () => {
    renderWithRouter('/admin/dashboard');
    expect(await screen.findByText(/Corporate CRM Administration/i)).toBeInTheDocument();
  });

  it('authenticates admin user and searches CRM customers', async () => {
    const user = userEvent.setup();
    renderWithRouter('/admin/login');

    const fillBtn = await screen.findByRole('button', { name: /Fill Demo Credentials/i });
    await user.click(fillBtn);
    await user.click(screen.getByRole('button', { name: /Sign In to CRM/i }));

    expect(
      await screen.findByText(/CRM Executive Overview/i, {}, { timeout: 10000 })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Customers/i }));
    expect(await screen.findByText('Marcus Vance', {}, { timeout: 8000 })).toBeInTheDocument();

    const searchInput = screen.getByLabelText(/Search customers/i);
    await user.type(searchInput, 'Veridian');

    expect(await screen.findByText('Claire Takahashi', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByText('Marcus Vance')).not.toBeInTheDocument();
  }, 25000);
});
