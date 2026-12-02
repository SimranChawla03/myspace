import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HabitsPage } from './HabitsPage';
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

function renderHabits() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <HabitsPage />
    </QueryClientProvider>,
  );
}

describe('HabitsPage Daily Tracking, Editing & History', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.get).mockResolvedValue({
      todayKey: '2026-12-02',
      timezone: 'Asia/Kolkata',
      summary: {
        todayCompleted: 0,
        todayPending: 1,
        todayScheduledTotal: 1,
        dailyCompletionPct: 0,
        weeklyCompletionPct: 43,
        monthlyCompletionPct: 20,
        totalCompletions: 3,
      },
      habits: [
        {
          id: 'h1',
          title: 'Evening Skincare',
          category: 'SKINCARE',
          color: '#D94F89',
          icon: 'flower',
          frequency: 'DAILY',
          scheduledDays: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'],
          targetPerWeek: 7,
          currentStreak: 3,
          longestStreak: 5,
          flowerType: 'peony',
          isActive: true,
          isArchived: false,
          isScheduledToday: true,
          completedToday: false,
          weeklyCompletionPct: 43,
          monthlyCompletionPct: 20,
          logs: [],
        },
      ],
    });
  });

  it('renders habit statistics and marks habit completed for today via API', async () => {
    vi.mocked(api.post).mockResolvedValue({ completed: true });

    renderHabits();
    expect((await screen.findAllByText('Evening Skincare')).length).toBeGreaterThan(0);

    const markBtn = screen.getByRole('button', { name: /Mark Completed/i });
    fireEvent.click(markBtn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/habits/h1/toggle',
        expect.objectContaining({ completed: true }),
      );
    });
  });

  it('switches to History & Calendar view', async () => {
    renderHabits();
    await screen.findAllByText('Evening Skincare');

    fireEvent.click(screen.getByRole('button', { name: /History & Calendar/i }));
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(expect.stringContaining('/habits/history'));
    });
  });
});
