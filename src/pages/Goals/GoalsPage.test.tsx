import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GoalsPage } from './GoalsPage';
import { api } from '@/services/api';

vi.mock('@/services/api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

function renderGoals() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <GoalsPage />
    </QueryClientProvider>,
  );
}

describe('GoalsPage Progress & Milestone Tracking', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.get).mockResolvedValue({
      goals: [
        {
          id: 'g-manual',
          title: 'Read 12 Books',
          timeframe: 'YEARLY',
          category: 'PERSONAL',
          trackingMode: 'MANUAL',
          progress: 25,
          status: 'ACTIVE',
          milestones: [],
          createdAt: '2026-12-01T00:00:00.000Z',
        },
        {
          id: 'g-ms',
          title: 'Java DSA Prep',
          timeframe: 'MONTHLY',
          category: 'CAREER',
          trackingMode: 'MILESTONE',
          progress: 40,
          status: 'ACTIVE',
          milestones: [
            { id: 'm1', goalId: 'g-ms', title: 'Arrays', isCompleted: true, position: 0 },
            { id: 'm2', goalId: 'g-ms', title: 'Strings', isCompleted: true, position: 1 },
            { id: 'm3', goalId: 'g-ms', title: 'Linked Lists', isCompleted: false, position: 2 },
            { id: 'm4', goalId: 'g-ms', title: 'Trees', isCompleted: false, position: 3 },
            { id: 'm5', goalId: 'g-ms', title: 'Graphs', isCompleted: false, position: 4 },
          ],
          createdAt: '2026-12-01T00:00:00.000Z',
        },
      ],
    });
  });

  it('renders manual progress controls and submits Update Progress to API', async () => {
    vi.mocked(api.put).mockResolvedValue({
      goal: { id: 'g-manual', title: 'Read 12 Books', progress: 60, status: 'ACTIVE', milestones: [] },
    });

    renderGoals();
    expect(await screen.findByText('Read 12 Books')).toBeInTheDocument();

    const numInput = screen.getByLabelText(/Progress percentage for Read 12 Books/i);
    fireEvent.change(numInput, { target: { value: '60' } });

    const btn = screen.getByRole('button', { name: /Update Progress/i });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/goals/g-manual', {
        trackingMode: 'MANUAL',
        progress: 60,
      });
    });
  });

  it('renders milestone checkboxes and toggles milestone completion via API', async () => {
    vi.mocked(api.patch).mockResolvedValue({
      goal: { id: 'g-ms', title: 'Java DSA Prep', progress: 60, status: 'ACTIVE', milestones: [] },
    });

    renderGoals();
    expect(await screen.findByText('Java DSA Prep')).toBeInTheDocument();
    expect(screen.getByText('40%')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Linked Lists'));
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/milestones/m3/toggle');
    });
  });
});
