import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ChatbotPage } from '@/pages/chatbot/ChatbotPage';
import { resetMockDb } from '@/mocks/db.mock';

function renderChat(initialEntry: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/chat" element={<ChatbotPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Customer Two-Stage Onboarding Chatbot', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMockDb();
  });

  it('blocks access when order payment is not verified', async () => {
    renderChat('/chat?orderId=ord-5005');
    expect(await screen.findByText(/Verified Payment Required/i)).toBeInTheDocument();
  });

  it('resumes saved onboarding progress and completes remaining questions', async () => {
    const user = userEvent.setup();
    renderChat('/chat?sessionId=onb-sess-5002');

    expect(
      await screen.findByText(/What are your primary service requirements\?/i, {}, { timeout: 5000 })
    ).toBeInTheDocument();

    const input = screen.getByLabelText(/What are your primary service requirements\?/i);
    await user.type(input, 'Standardize lab compliance.');
    await user.click(screen.getByRole('button', { name: /Submit Answer/i }));

    expect(
      await screen.findByText(/What is your expected outcome or business objective\?/i, {}, { timeout: 5000 })
    ).toBeInTheDocument();

    const q4 = screen.getByLabelText(/What is your expected outcome or business objective\?/i);
    await user.type(q4, 'Cut audit turnaround in half.');
    await user.click(screen.getByRole('button', { name: /Submit Answer/i }));

    expect(
      await screen.findByText(/What is your preferred timeline/i, {}, { timeout: 5000 })
    ).toBeInTheDocument();

    const q5 = screen.getByLabelText(/What is your preferred timeline/i);
    await user.type(q5, 'Launch within 3 weeks.');
    await user.click(screen.getByRole('button', { name: /Submit Answer/i }));

    expect(
      await screen.findByText(/Stage 1 Complete: Five-Question Intake Recorded/i, {}, { timeout: 5000 })
    ).toBeInTheDocument();
  }, 15000);
});
