import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DashboardPage } from './DashboardPage';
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

function renderDashboard() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('DashboardPage Smart Daily Reset & Rollover (TEST 2, 6, 7)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // 2026-12-02 23:59:50 IST = 2026-12-02T18:29:50.000Z
    vi.setSystemTime(new Date('2026-12-02T18:29:50.000Z'));

    vi.mocked(api.get).mockImplementation(async (path: string) => {
      const dateMatch = path.match(/date=([^&]+)/);
      const dateKey = dateMatch ? decodeURIComponent(dateMatch[1]) : '2026-12-02';
      return {
        dateKey,
        yesterdayKey: '2026-12-01',
        timezone: 'Asia/Kolkata',
        stats: {
          tasksCompleted: 0,
          tasksPendingToday: 0,
          totalTasks: 0,
          taskCompletionPct: 0,
          lifetimeTasksCompleted: 3,
          habitStreak: 5,
          habitsCompletedToday: 0,
          totalHabits: 1,
          habitCompletionPct: 0,
          workoutsCountToday: 0,
          workoutCompletedToday: false,
          todayWorkoutMins: 0,
          workoutsCountWeek: 1,
          workoutMinsWeek: 45,
          fitnessTargetPct: 0,
          studyHoursWeek: 2,
          studyHoursToday: 0,
          studyTargetPct: 0,
          waterMlToday: 0,
          waterGoalMl: 2500,
        },
        todaysTasks: [],
        carryForwardTasks: [
          {
            id: 't4',
            title: 'Revise DBMS',
            priority: 'HIGH',
            status: 'TODO',
            scheduledKey: '2026-12-01',
            isFromYesterday: true,
            isRecurring: false,
            isArchived: false,
            subtasks: [],
            createdAt: '2026-12-01T04:00:00.000Z',
            updatedAt: '2026-12-01T04:00:00.000Z',
          },
        ],
        yesterdayRecap: {
          dateKey: '2026-12-01',
          timezone: 'Asia/Kolkata',
          plannedCount: 5,
          completedCount: 3,
          unfinishedCount: 2,
          postponedCount: 0,
          completionRate: 60,
          studyMinutes: 120,
          studyHours: 2,
          workoutCompleted: true,
          workoutMinutes: 45,
          workoutTitles: ['Pilates'],
          habitsCompleted: 4,
          habitsTotal: 5,
          habitsMissed: 1,
          habitDetails: [],
          productivityPct: 75,
          completedTasks: [
            {
              id: 't1',
              title: 'Complete assignment',
              priority: 'HIGH',
              status: 'COMPLETED',
              dayOutcome: 'COMPLETED',
              scheduledDate: '2026-12-01',
              originalScheduledDate: '2026-12-01',
              wasCarriedForward: false,
              carriedForwardFrom: null,
              movedToDate: null,
              dueDate: null,
              completedAt: null,
            },
          ],
          unfinishedTasks: [
            {
              id: 't4',
              title: 'Revise DBMS',
              priority: 'HIGH',
              status: 'TODO',
              dayOutcome: 'UNFINISHED',
              scheduledDate: '2026-12-01',
              originalScheduledDate: '2026-12-01',
              wasCarriedForward: false,
              carriedForwardFrom: null,
              movedToDate: null,
              dueDate: null,
              completedAt: null,
            },
          ],
          postponedTasks: [],
          allTasks: [],
          events: [],
        },
        todayEvents: [],
        upcomingDeadlines: [],
        habits: [],
        goals: [],
        weeklyChart: [],
      };
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('shows fresh empty state for Today, Carry Forward actions, Yesterday Recap, and rolls over at midnight IST', async () => {
    renderDashboard();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });

    // TEST 7 empty state
    expect(screen.getByText(/Your day is looking fresh!/i)).toBeInTheDocument();
    expect(screen.getByText(/Add a little task and make today count\./i)).toBeInTheDocument();

    // TEST 2 Carry Forward & Yesterday Recap
    expect(screen.getByText(/Carry Forward/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Move to Today/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Schedule for Another Date/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Keep in Backlog/i })).toBeInTheDocument();
    expect(screen.getByText(/Yesterday's Recap — December 1/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /View Full Day/i })).toBeInTheDocument();

    // TEST 6: Advance past midnight Asia/Kolkata (00:00:05 IST on Dec 3) while app remains open
    await act(async () => {
      await vi.advanceTimersByTimeAsync(16000);
    });

    expect(screen.getByText(/December 3, 2026/i)).toBeInTheDocument();
  });
});
