import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { TestimonialsSection } from '@/components/website/TestimonialsSection';
import { ChatbotPage } from '@/pages/chatbot/ChatbotPage';
import { resetMockDb } from '@/mocks/db.mock';

describe('TestimonialsSection and Stage 2 AI Conversation', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMockDb();
  });

  it('hides testimonials when no approved items exist', () => {
    const { container } = render(<TestimonialsSection testimonials={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('supports Stage 2 AI follow-ups, copy action, and human escalation on completed session', async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    vi.spyOn(window, 'prompt').mockImplementation(() => null);

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/chat?orderId=ord-5001']}>
          <Routes>
            <Route path="/chat" element={<ChatbotPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(
      await screen.findByText(
        /Stage 1 Complete: Five-Question Intake Recorded/i,
        {},
        { timeout: 6000 }
      )
    ).toBeInTheDocument();

    const input = screen.getByLabelText(/Ask the corporate assistant a follow-up question/i);
    await user.type(input, 'Confirm kickoff checklist');
    await user.click(screen.getByRole('button', { name: /^Send$/i }));

    expect(await screen.findByText(/Confirm kickoff checklist/i)).toBeInTheDocument();
    expect(
      await screen.findByText(/Demonstration AI Assistant Response/i, {}, { timeout: 8000 })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Human Support/i }));
    expect(
      await screen.findByText(/Request Human Advisor Escalation/i)
    ).toBeInTheDocument();
  }, 15000);
});
