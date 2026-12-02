import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AboutPage } from '@/pages/public/AboutPage';

describe('Lin and S Corporation About Us Page', () => {
  it('renders imageless corporate dossier, mandate metrics, and sequential operating story', async () => {
    const user = userEvent.setup();

    const { container } = render(
      <MemoryRouter initialEntries={['/about']}>
        <AboutPage />
      </MemoryRouter>
    );

    expect(container.querySelectorAll('img')).toHaveLength(0);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Institutional Clarity\.\s*Built for Reliable Execution\./i,
      })
    ).toBeInTheDocument();

    expect(screen.getByText(/SPEC-01/i)).toBeInTheDocument();
    expect(screen.getByText(/Deterministic Client Intake/i)).toBeInTheDocument();
    expect(screen.getByText(/Phase 01/i)).toBeInTheDocument();
    expect(screen.getByText(/Managing Principal, Corporate Strategy/i)).toBeInTheDocument();

    const chapterThreeTab = screen.getByRole('tab', { name: '03' });
    await user.click(chapterThreeTab);
    expect(chapterThreeTab).toHaveAttribute('aria-selected', 'true');
  });
});
