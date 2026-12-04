import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AboutNavbar } from '@/components/about/AboutNavbar';
import { AdminLayout } from '@/components/dashboard/AdminLayout';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';

describe('Sidebar Navigation, Role Isolation & Real-Time Support Portals', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("navigates directly to /chat when pressing Let's Talk on website header", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/about']}>
        <Routes>
          <Route path="/about" element={<AboutNavbar />} />
          <Route path="/chat" element={<div>Technical Support Chat Route</div>} />
        </Routes>
      </MemoryRouter>
    );

    const letsTalkLink = screen.getByRole('link', { name: /Let's Talk/i });
    await user.click(letsTalkLink);
    expect(await screen.findByText(/Technical Support Chat Route/i)).toBeInTheDocument();
  });

  it('restricts Employee (AGENT) from full Admin modules and renders Employee dashboard', async () => {
    useAppStore.getState().setAdminUser({
      id: 'agent-1',
      name: 'Test Employee',
      email: 'agent@linandscorporation.com',
      role: 'support_analyst',
      backendRole: 'AGENT',
      permissions: {
        manageServices: false,
        issueRefunds: false,
        viewConversations: true,
      },
    });

    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/agent/queue') {
        return {
          data: {
            success: true,
            data: [
              {
                id: 'sess-q1',
                status: 'PENDING',
                category: 'PRINTER',
                issue: 'Spooler stalled across floor 2',
                mode: 'VOICE',
                diagnosis: null,
                createdAt: new Date().toISOString(),
                customer: { customerNumber: 1000001 },
              },
            ],
          },
        };
      }
      if (url === '/agent/sessions') {
        return {
          data: {
            success: true,
            data: [
              {
                id: 'sess-a1',
                status: 'ACTIVE',
                category: 'SERVER',
                issue: 'Connection pool limit exceeded',
                mode: 'SCREEN_SHARE',
                diagnosis: 'Adjusted pool limits',
                createdAt: new Date().toISOString(),
                customer: { customerNumber: 1000002, name: 'Morgan Chen' },
              },
            ],
          },
        };
      }
      return { data: { success: true, data: [] } };
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/employee/dashboard']}>
          <Routes>
            <Route element={<AdminLayout />}>
              <Route path="/employee/dashboard" element={<AdminDashboardPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByRole('link', { name: 'Support Dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Support Sessions' })).toBeInTheDocument();

    // Employees must NOT have access to full Admin modules
    expect(screen.queryByRole('link', { name: 'Customers' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Services' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Orders & Invoices' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Payments' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Onboarding Intake' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument();

    expect(await screen.findByText(/Session Status Breakdown/i)).toBeInTheDocument();
    expect(screen.getByText(/Support Categories/i)).toBeInTheDocument();
    expect(screen.getByText(/Assistance Modes/i)).toBeInTheDocument();
    expect(await screen.findByText(/Customer #1000001/i)).toBeInTheDocument();
    expect(screen.getByText(/Live Sync \(4s\)/i)).toBeInTheDocument();
  });

  it('grants Admin complete CRM sidebar links and dispatch roster', async () => {
    useAppStore.getState().setAdminUser({
      id: 'admin-1',
      name: 'System Admin',
      email: 'admin@linandscorporation.com',
      role: 'super_admin',
      backendRole: 'ADMIN',
      permissions: {
        manageServices: true,
        issueRefunds: true,
        viewConversations: true,
      },
    });

    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/admin/dashboard') {
        return {
          data: {
            success: true,
            data: {
              kpis: { pendingCount: 0, activeCount: 0, closedCount: 0 },
              queue: [],
              sessions: [],
              technicians: [
                {
                  id: 'tech-1',
                  name: 'Alex Mercer (Employee 1)',
                  email: 'agent@linandscorporation.com',
                  role: 'AGENT',
                  active: true,
                  maxConcurrentCalls: 2,
                  activeCallCount: 0,
                  lastAssignedAt: null,
                  availability: 'AVAILABLE',
                },
              ],
            },
          },
        };
      }
      return { data: { success: true, data: [] } };
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/admin/dashboard']}>
          <Routes>
            <Route element={<AdminLayout />}>
              <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByRole('link', { name: 'Customers' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Services' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Orders & Invoices' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Payments' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Onboarding Intake' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Support Sessions' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Settings' })).toBeInTheDocument();

    expect(await screen.findByText(/Live Employee & Escalation Roster/i)).toBeInTheDocument();
  });
});
