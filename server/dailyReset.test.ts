// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { NextFunction, Response } from 'express';

// In-memory mock store for Prisma to verify TEST 1-4 & TEST 7 end-to-end controller logic
const state = vi.hoisted(() => ({
  tasks: [] as Array<Record<string, unknown>>,
  histories: [] as Array<Record<string, unknown>>,
  dailySummaries: [] as Array<Record<string, unknown>>,
  habits: [] as Array<Record<string, unknown>>,
  habitLogs: [] as Array<Record<string, unknown>>,
  studySessions: [] as Array<Record<string, unknown>>,
  workouts: [] as Array<Record<string, unknown>>,
  events: [] as Array<Record<string, unknown>>,
}));

vi.mock('./config/prisma.js', () => ({
  prisma: {
    userProfile: {
      findUnique: vi.fn(async () => ({
        userId: 'user-1',
        timezone: 'Asia/Kolkata',
        studyGoalHours: 4,
        fitnessGoalMins: 45,
        waterGoalMl: 2500,
      })),
    },
    task: {
      findMany: vi.fn(async () =>
        state.tasks.map((t) => ({
          ...t,
          category: null,
          subtasks: [],
          histories: state.histories.filter((h) => h.taskId === t.id),
        })),
      ),
      findFirst: vi.fn(async ({ where }: { where: { id: string } }) =>
        state.tasks.find((t) => t.id === where.id) || null,
      ),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const idx = state.tasks.findIndex((t) => t.id === where.id);
        state.tasks[idx] = { ...state.tasks[idx], ...data };
        return { ...state.tasks[idx], category: null, subtasks: [], histories: [] };
      }),
    },
    taskHistory: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: `hist-${state.histories.length + 1}`, createdAt: new Date(), ...data };
        state.histories.push(row);
        return row;
      }),
    },
    habit: { findMany: vi.fn(async () => state.habits) },
    habitLog: { findMany: vi.fn(async () => state.habitLogs) },
    workout: { findMany: vi.fn(async () => state.workouts) },
    fitnessLog: { findUnique: vi.fn(async () => null) },
    studySession: { findMany: vi.fn(async () => state.studySessions) },
    goal: { findMany: vi.fn(async () => []) },
    event: { findMany: vi.fn(async () => state.events) },
    rewardProfile: { findUnique: vi.fn(async () => ({ points: 0, coins: 0, level: 1 })) },
    dailySummary: {
      findMany: vi.fn(async () => state.dailySummaries),
      upsert: vi.fn(async ({ where, create, update }: {
        where: { userId_dateKey: { userId: string; dateKey: string } };
        create: Record<string, unknown>;
        update: Record<string, unknown>;
      }) => {
        const idx = state.dailySummaries.findIndex(
          (s) => s.userId === where.userId_dateKey.userId && s.dateKey === where.userId_dateKey.dateKey,
        );
        if (idx >= 0) {
          state.dailySummaries[idx] = { ...state.dailySummaries[idx], ...update };
          return state.dailySummaries[idx];
        }
        const row = { id: `sum-${state.dailySummaries.length + 1}`, ...create };
        state.dailySummaries.push(row);
        return row;
      }),
    },
  },
}));

import { getDashboardOverview } from './controllers/dashboardController';
import { carryForwardTask } from './controllers/taskController';
import { getDayHistoryDetail } from './controllers/historyController';

function mockRes() {
  const res: Record<string, unknown> = { statusCode: 200, body: null };
  res.status = (code: number) => {
    res.statusCode = code;
    return res;
  };
  res.json = (payload: unknown) => {
    res.body = payload;
    return res;
  };
  return res as unknown as Response & { body: Record<string, unknown> };
}

describe('Smart Daily Reset, Carry Forward & Daily History (TEST 1-7)', () => {
  beforeEach(() => {
    state.histories = [];
    state.dailySummaries = [];
    const dec1Created = new Date('2026-12-01T04:00:00.000Z'); // 09:30 IST
    const dec1DoneAt = new Date('2026-12-01T10:00:00.000Z'); // 15:30 IST
    state.tasks = [
      {
        id: 't1',
        userId: 'user-1',
        title: 'Complete assignment',
        priority: 'HIGH',
        status: 'COMPLETED',
        scheduledDate: '2026-12-01',
        originalScheduledDate: '2026-12-01',
        dueDate: dec1Created,
        originalDueDate: dec1Created,
        completedAt: dec1DoneAt,
        createdAt: dec1Created,
        postponedCount: 0,
        wasCarriedForward: false,
        carriedForwardFrom: null,
        inBacklog: false,
        isArchived: false,
      },
      {
        id: 't2',
        userId: 'user-1',
        title: 'Practice Java DSA',
        priority: 'HIGH',
        status: 'COMPLETED',
        scheduledDate: '2026-12-01',
        originalScheduledDate: '2026-12-01',
        dueDate: dec1Created,
        originalDueDate: dec1Created,
        completedAt: dec1DoneAt,
        createdAt: dec1Created,
        postponedCount: 0,
        wasCarriedForward: false,
        carriedForwardFrom: null,
        inBacklog: false,
        isArchived: false,
      },
      {
        id: 't3',
        userId: 'user-1',
        title: 'Read one chapter',
        priority: 'MEDIUM',
        status: 'COMPLETED',
        scheduledDate: '2026-12-01',
        originalScheduledDate: '2026-12-01',
        dueDate: dec1Created,
        originalDueDate: dec1Created,
        completedAt: dec1DoneAt,
        createdAt: dec1Created,
        postponedCount: 0,
        wasCarriedForward: false,
        carriedForwardFrom: null,
        inBacklog: false,
        isArchived: false,
      },
      {
        id: 't4',
        userId: 'user-1',
        title: 'Revise DBMS',
        priority: 'HIGH',
        status: 'TODO',
        scheduledDate: '2026-12-01',
        originalScheduledDate: '2026-12-01',
        dueDate: dec1Created,
        originalDueDate: dec1Created,
        completedAt: null,
        createdAt: dec1Created,
        postponedCount: 0,
        wasCarriedForward: false,
        carriedForwardFrom: null,
        inBacklog: false,
        isArchived: false,
      },
      {
        id: 't5',
        userId: 'user-1',
        title: 'Complete project documentation',
        priority: 'MEDIUM',
        status: 'TODO',
        scheduledDate: '2026-12-01',
        originalScheduledDate: '2026-12-01',
        dueDate: dec1Created,
        originalDueDate: dec1Created,
        completedAt: null,
        createdAt: dec1Created,
        postponedCount: 0,
        wasCarriedForward: false,
        carriedForwardFrom: null,
        inBacklog: false,
        isArchived: false,
      },
    ];
  });

  it('TEST 1, 2 & 7: Dec 2 resets today tasks to 0, surfaces Yesterday Recap (3/5) and 2 Carry Forward tasks', async () => {
    const req = {
      userId: 'user-1',
      query: { date: '2026-12-02', tz: 'Asia/Kolkata' },
    } as never;
    const res = mockRes();
    const next = vi.fn() as NextFunction;

    await getDashboardOverview(req, res, next);

    expect(res.body.dateKey).toBe('2026-12-02');
    expect(res.body.todaysTasks).toHaveLength(0);
    expect((res.body.stats as { taskCompletionPct: number; lifetimeTasksCompleted: number }).taskCompletionPct).toBe(0);
    expect((res.body.stats as { lifetimeTasksCompleted: number }).lifetimeTasksCompleted).toBe(3);

    const carryForward = res.body.carryForwardTasks as Array<{ id: string }>;
    expect(carryForward).toHaveLength(2);
    expect(carryForward.map((t) => t.id)).toEqual(expect.arrayContaining(['t4', 't5']));

    const recap = res.body.yesterdayRecap as {
      dateKey: string;
      plannedCount: number;
      completedCount: number;
      unfinishedCount: number;
      completionRate: number;
    };
    expect(recap.dateKey).toBe('2026-12-01');
    expect(recap.plannedCount).toBe(5);
    expect(recap.completedCount).toBe(3);
    expect(recap.unfinishedCount).toBe(2);
    expect(recap.completionRate).toBe(60);
  });

  it('TEST 3 & 4: Move to Today preserves original creation/scheduled date, records history, and keeps Dec 1 history intact', async () => {
    const origCreatedAt = state.tasks.find((t) => t.id === 't4')!.createdAt;

    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-02T04:30:00.000Z')); // 10:00 IST on Dec 2

    const cfReq = {
      userId: 'user-1',
      params: { id: 't4' },
      query: { tz: 'Asia/Kolkata' },
      body: { action: 'MOVE_TO_TODAY' },
    } as never;
    const cfRes = mockRes();
    await carryForwardTask(cfReq, cfRes, vi.fn() as NextFunction);

    const movedTask = state.tasks.find((t) => t.id === 't4')!;
    expect(movedTask.scheduledDate).toBe('2026-12-02');
    expect(movedTask.originalScheduledDate).toBe('2026-12-01');
    expect(movedTask.createdAt).toBe(origCreatedAt);
    expect(movedTask.wasCarriedForward).toBe(true);
    expect(movedTask.carriedForwardFrom).toBe('2026-12-01');
    expect(state.histories.some((h) => h.taskId === 't4' && h.action === 'CARRIED_FORWARD')).toBe(true);

    // Dashboard on Dec 2 now shows t4 under Today's Tasks and only t5 under Carry Forward
    const dashRes = mockRes();
    await getDashboardOverview(
      { userId: 'user-1', query: { date: '2026-12-02', tz: 'Asia/Kolkata' } } as never,
      dashRes,
      vi.fn() as NextFunction,
    );
    expect((dashRes.body.todaysTasks as Array<{ id: string }>).map((t) => t.id)).toEqual(['t4']);
    expect((dashRes.body.carryForwardTasks as Array<{ id: string }>).map((t) => t.id)).toEqual(['t5']);

    // TEST 4: Daily History for Dec 1 retains all 5 planned tasks (3 completed, 1 unfinished, 1 postponed)
    const histRes = mockRes();
    await getDayHistoryDetail(
      { userId: 'user-1', params: { dateKey: '2026-12-01' }, query: { tz: 'Asia/Kolkata' } } as never,
      histRes,
      vi.fn() as NextFunction,
    );
    const histSummary = histRes.body.summary as {
      plannedCount: number;
      completedCount: number;
      unfinishedCount: number;
      postponedCount: number;
    };
    expect(histSummary.plannedCount).toBe(5);
    expect(histSummary.completedCount).toBe(3);
    expect(histSummary.unfinishedCount).toBe(1);
    expect(histSummary.postponedCount).toBe(1);

    vi.useRealTimers();
  });
});
