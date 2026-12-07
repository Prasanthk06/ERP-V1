import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ChatbotPage } from '@/pages/chatbot/ChatbotPage';
import { guestOnboardingService } from '@/services/onboarding.service';

describe('Guest Onboarding & Support Concierge (/chat)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it('completes five mandatory intake steps, registers customer, and dispatches support mode', async () => {
    const user = userEvent.setup();

    const submitSpy = vi.spyOn(guestOnboardingService, 'submit').mockResolvedValue({
      sessionId: 'sess-guest-1',
      customerNumber: 1000421,
      customerName: 'Jordan Patel',
      category: 'SERVER',
      status: 'PENDING',
      guestToken: 'guest-token-421',
      guestTokenExpiresAt: new Date(Date.now() + 3600_000).toISOString(),
    });

    const modeSpy = vi.spyOn(guestOnboardingService, 'selectMode').mockResolvedValue({
      sessionId: 'sess-guest-1',
      mode: 'SCREEN_SHARE',
      status: 'PENDING',
    });

    vi.spyOn(guestOnboardingService, 'getSession').mockResolvedValue({
      id: 'sess-guest-1',
      status: 'PENDING',
      category: 'SERVER',
      issue: 'Primary database replica out of sync',
      mode: 'SCREEN_SHARE',
      assignedAt: null,
      closedAt: null,
      customer: {
        customerNumber: 1000421,
        name: 'Jordan Patel',
      },
      agent: null,
    });

    render(
      <MemoryRouter initialEntries={['/chat']}>
        <Routes>
          <Route path="/chat" element={<ChatbotPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText(/Technical Support Desk/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Question 1 of 5/i })).toBeInTheDocument();

    // 1. Name
    await user.type(screen.getByLabelText(/What is your full name\?/i), 'Jordan Patel');
    await user.click(screen.getByRole('button', { name: /Submit Answer/i }));

    // 2. Email
    await user.type(screen.getByLabelText(/What is your email address\?/i), 'jordan@example.com');
    await user.click(screen.getByRole('button', { name: /Submit Answer/i }));

    // 3. Phone (10-digit +1 US/Canada number matching pulled validator)
    await user.type(screen.getByLabelText(/What is your contact number\?/i), '2025550123');
    await user.click(screen.getByRole('button', { name: /Submit Answer/i }));

    // 4. Category via interactive card or select
    await user.click(screen.getByRole('button', { name: /Server Support/i }));
    await user.click(screen.getByRole('button', { name: /Submit Answer/i }));

    // 5. Issue summary
    await user.type(
      screen.getByLabelText(/Please describe the technical issue you are experiencing\./i),
      'Primary database replica out of sync'
    );
    await user.click(screen.getByRole('button', { name: /Complete Registration/i }));

    expect(submitSpy).toHaveBeenCalledWith({
      name: 'Jordan Patel',
      email: 'jordan@example.com',
      phone: '+12025550123',
      category: 'SERVER',
      issue: 'Primary database replica out of sync',
    });

    expect(await screen.findByText(/Registration Successful/i)).toBeInTheDocument();
    expect(screen.getByText('1000421')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Screen Sharing/i }));
    expect(modeSpy).toHaveBeenCalledWith('guest-token-421', 'SCREEN_SHARE');

    expect(await screen.findByText(/Waiting for a Support Employee/i)).toBeInTheDocument();
    expect(screen.getByText(/00:5[89]/)).toBeInTheDocument();
  });
});
