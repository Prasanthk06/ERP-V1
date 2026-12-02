import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { HomePage } from '@/pages/public/HomePage';
import { resetMockDb } from '@/mocks/db.mock';

function renderHome() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Lin and S Corporation Public Landing Page', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMockDb();
  });

  it('renders brand identity, navigation, and corporate services catalog', async () => {
    renderHome();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Innovative Digital Solutions/i,
      })
    ).toBeInTheDocument();

    expect(
      await screen.findByRole(
        'heading',
        { name: 'Corporate Operations Advisory' },
        { timeout: 5000 }
      )
    ).toBeInTheDocument();
    expect(screen.queryByText('Verified Client Perspectives')).not.toBeInTheDocument();
  });

  it('opens service details drawer without navigating away', async () => {
    const user = userEvent.setup();
    renderHome();

    const detailButtons = await screen.findAllByRole(
      'button',
      { name: /View Details/i },
      { timeout: 10000 }
    );
    await user.click(detailButtons[0]);

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Key Service Capabilities/i)).toBeInTheDocument();
  }, 20000);

  it('navigates 3D service carousel cards and filters by category', async () => {
    const user = userEvent.setup();
    renderHome();

    await screen.findByRole(
      'heading',
      { name: 'Corporate Operations Advisory' },
      { timeout: 10000 }
    );

    const nextBtn = screen.getByRole('button', { name: 'Next service' });
    await user.click(nextBtn);

    expect(
      await screen.findByText(
        /Showing service 2 of 6: Client Intake & Compliance Readiness/i
      )
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Enterprise Programs' }));
    expect(
      await screen.findByText(
        /Showing service 1 of 1: Multi-Entity Transformation Program/i
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Request Quote/i })).toBeInTheDocument();
  }, 20000);

  it('validates contact enquiry form and submits successfully in mock mode', async () => {
    const user = userEvent.setup();
    renderHome();

    await screen.findByRole(
      'heading',
      { name: 'Corporate Operations Advisory' },
      { timeout: 10000 }
    );

    await user.click(screen.getByRole('button', { name: /Submit Enquiry/i }));
    expect(await screen.findByText(/Please enter your full name/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Full Name/i), 'Jordan Lin');
    await user.type(screen.getByLabelText(/Email Address/i), 'jordan@enterprise.com');
    await user.type(screen.getByLabelText(/Phone Number/i), '+1 312 555 0100');
    await user.type(screen.getByLabelText(/Company Name/i), 'Enterprise Partners LLC');
    await user.selectOptions(screen.getByLabelText(/Interested Service/i), 'general-enquiry');
    await user.type(
      screen.getByLabelText(/^Message/i),
      'Requesting advisory scope alignment for Q1 multi-branch operations.'
    );

    await user.click(screen.getByRole('button', { name: /Submit Enquiry/i }));

    await waitFor(
      () => {
        expect(screen.getByText(/Enquiry Recorded/i)).toBeInTheDocument();
      },
      { timeout: 10000 }
    );
  }, 35000);
});
