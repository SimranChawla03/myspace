import { prisma } from '../config/prisma.js';
import {
  DEFAULT_TIMEZONE,
  dateKeyToUTCDate,
  getDayBoundsInTimezone,
  getLocalDateKey,
} from '../utils/dateTime.js';

export interface DailyTaskSummaryItem {
  id: string;
  title: string;
  priority: string;
  status: string;
  dayOutcome: 'COMPLETED' | 'UNFINISHED' | 'POSTPONED';
  scheduledDate: string | null;
  originalScheduledDate: string | null;
  wasCarriedForward: boolean;
  carriedForwardFrom: string | null;
  movedToDate: string | null;
  dueDate: string | null;
  completedAt: string | null;
}

export interface ComputedDaySummary {
  dateKey: string;
  timezone: string;
  plannedCount: number;
  completedCount: number;
  unfinishedCount: number;
  postponedCount: number;
  completionRate: number;
  studyMinutes: number;
  studyHours: number;
  workoutCompleted: boolean;
  workoutMinutes: number;
  workoutTitles: string[];
  habitsCompleted: number;
  habitsTotal: number;
  habitsMissed: number;
  habitDetails: Array<{ id: string; title: string; completed: boolean; flowerType: string }>;
  productivityPct: number;
  completedTasks: DailyTaskSummaryItem[];
  unfinishedTasks: DailyTaskSummaryItem[];
  postponedTasks: DailyTaskSummaryItem[];
  allTasks: DailyTaskSummaryItem[];
  events: Array<{
    id: string;
    title: string;
    category: string;
    startAt: string;
    endAt: string;
    isCompleted: boolean;
  }>;
}

/**
 * Resolves the effective 'YYYY-MM-DD' date key a task is currently scheduled for.
 */
export function resolveTaskScheduledKey(
  task: {
    scheduledDate: string | null;
    dueDate: Date | null;
    createdAt: Date;
    inBacklog?: boolean;
  },
  timeZone: string = DEFAULT_TIMEZONE,
): string | null {
  if (task.scheduledDate) return task.scheduledDate;
  if (task.dueDate) return getLocalDateKey(task.dueDate, timeZone);
  return getLocalDateKey(task.createdAt, timeZone);
}

/**
 * Computes and upserts a real DailySummary record for (userId, dateKey)
 * from actual Tasks, TaskHistory, HabitLogs, StudySessions, Workouts, and Events.
 */
export async function computeAndSaveDailySummary(
  userId: string,
  dateKey: string,
  timeZone: string = DEFAULT_TIMEZONE,
  persist: boolean = true,
): Promise<ComputedDaySummary> {
  const { start, end } = getDayBoundsInTimezone(dateKey, timeZone);
  const logDateUTC = dateKeyToUTCDate(dateKey);

  const [profile, tasks, habits, habitLogs, studySessions, workouts, events] = await Promise.all([
    prisma.userProfile.findUnique({ where: { userId } }),
    prisma.task.findMany({
      where: { userId, isArchived: false },
      include: {
        histories: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: [{ createdAt: 'asc' }],
    }),
    prisma.habit.findMany({
      where: { userId, isActive: true, createdAt: { lt: end } },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.habitLog.findMany({
      where: { userId, logDate: logDateUTC, completed: true },
    }),
    prisma.studySession.findMany({
      where: { userId, sessionDate: { gte: start, lt: end } },
    }),
    prisma.workout.findMany({
      where: { userId, completedAt: { gte: start, lt: end } },
    }),
    prisma.event.findMany({
      where: { userId, startAt: { gte: start, lt: end } },
      orderBy: { startAt: 'asc' },
    }),
  ]);

  const completedTasks: DailyTaskSummaryItem[] = [];
  const unfinishedTasks: DailyTaskSummaryItem[] = [];
  const postponedTasks: DailyTaskSummaryItem[] = [];

  for (const task of tasks) {
    const currentKey = resolveTaskScheduledKey(task, timeZone);
    const origKey = task.originalScheduledDate || currentKey;

    const movedAwayHistory = task.histories.find(
      (h) =>
        (h.action === 'CARRIED_FORWARD' || h.action === 'POSTPONED') && h.fromDate === dateKey,
    );
    const completedOnThisDay =
      task.status === 'COMPLETED' &&
      ((task.completedAt && task.completedAt >= start && task.completedAt < end) ||
        (!task.completedAt && currentKey === dateKey));

    const belongsToDay =
      currentKey === dateKey ||
      origKey === dateKey ||
      Boolean(movedAwayHistory) ||
      completedOnThisDay;

    if (!belongsToDay) continue;

    // Determine outcome specifically for `dateKey`
    const wasPostponedAway =
      Boolean(movedAwayHistory) ||
      (origKey === dateKey && currentKey !== null && currentKey !== dateKey && !completedOnThisDay);

    const dayOutcome: DailyTaskSummaryItem['dayOutcome'] = completedOnThisDay
      ? 'COMPLETED'
      : wasPostponedAway
        ? 'POSTPONED'
        : 'UNFINISHED';

    const item: DailyTaskSummaryItem = {
      id: task.id,
      title: task.title,
      priority: task.priority,
      status: task.status,
      dayOutcome,
      scheduledDate: currentKey,
      originalScheduledDate: origKey,
      wasCarriedForward: task.wasCarriedForward,
      carriedForwardFrom: task.carriedForwardFrom,
      movedToDate: movedAwayHistory?.toDate || (wasPostponedAway ? currentKey : null),
      dueDate: task.dueDate ? task.dueDate.toISOString() : null,
      completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    };

    if (dayOutcome === 'COMPLETED') completedTasks.push(item);
    else if (dayOutcome === 'POSTPONED') postponedTasks.push(item);
    else unfinishedTasks.push(item);
  }

  const allTasks = [...completedTasks, ...unfinishedTasks, ...postponedTasks];
  const plannedCount = allTasks.length;
  const completedCount = completedTasks.length;
  const unfinishedCount = unfinishedTasks.length;
  const postponedCount = postponedTasks.length;
  const completionRate =
    plannedCount > 0 ? Number(((completedCount / plannedCount) * 100).toFixed(1)) : 0;

  const studyMinutes = studySessions.reduce((s, x) => s + x.durationMins, 0);
  const studyHours = Number((studyMinutes / 60).toFixed(2));
  const studyTargetMins = (profile?.studyGoalHours ?? 4) * 60;
  const studyPct = Math.min(100, Math.round((studyMinutes / Math.max(1, studyTargetMins)) * 100));

  const workoutMinutes = workouts.reduce((s, w) => s + w.durationMins, 0);
  const workoutCompleted = workouts.length > 0;
  const fitnessGoalMins = profile?.fitnessGoalMins ?? 45;
  const fitnessPct = Math.min(100, Math.round((workoutMinutes / Math.max(1, fitnessGoalMins)) * 100));

  const completedHabitIds = new Set(habitLogs.map((l) => l.habitId));
  const habitDetails = habits.map((h) => ({
    id: h.id,
    title: h.title,
    completed: completedHabitIds.has(h.id),
    flowerType: h.flowerType,
  }));
  const habitsTotal = habits.length;
  const habitsCompleted = habitDetails.filter((h) => h.completed).length;
  const habitsMissed = Math.max(0, habitsTotal - habitsCompleted);
  const habitPct = habitsTotal > 0 ? Math.round((habitsCompleted / habitsTotal) * 100) : 0;

  const activeDimensions: number[] = [];
  if (plannedCount > 0) activeDimensions.push(completionRate);
  if (habitsTotal > 0) activeDimensions.push(habitPct);
  if (studyMinutes > 0) activeDimensions.push(studyPct);
  if (workoutCompleted) activeDimensions.push(fitnessPct);

  const productivityPct =
    activeDimensions.length > 0
      ? Number(
          (activeDimensions.reduce((a, b) => a + b, 0) / activeDimensions.length).toFixed(1),
        )
      : 0;

  const summary: ComputedDaySummary = {
    dateKey,
    timezone: timeZone,
    plannedCount,
    completedCount,
    unfinishedCount,
    postponedCount,
    completionRate,
    studyMinutes,
    studyHours,
    workoutCompleted,
    workoutMinutes,
    workoutTitles: workouts.map((w) => w.title),
    habitsCompleted,
    habitsTotal,
    habitsMissed,
    habitDetails,
    productivityPct,
    completedTasks,
    unfinishedTasks,
    postponedTasks,
    allTasks,
    events: events.map((e) => ({
      id: e.id,
      title: e.title,
      category: e.category,
      startAt: e.startAt.toISOString(),
      endAt: e.endAt.toISOString(),
      isCompleted: e.isCompleted,
    })),
  };

  if (persist) {
    await prisma.dailySummary.upsert({
      where: { userId_dateKey: { userId, dateKey } },
      update: {
        timezone: timeZone,
        plannedCount,
        completedCount,
        unfinishedCount,
        postponedCount,
        completionRate,
        studyMinutes,
        workoutCompleted,
        workoutMinutes,
        habitsCompleted,
        habitsTotal,
        productivityPct,
        snapshot: {
          completedTasks: completedTasks.map((t) => ({ id: t.id, title: t.title, priority: t.priority })),
          unfinishedTasks: unfinishedTasks.map((t) => ({ id: t.id, title: t.title, priority: t.priority })),
          postponedTasks: postponedTasks.map((t) => ({
            id: t.id,
            title: t.title,
            movedToDate: t.movedToDate,
          })),
        },
      },
      create: {
        userId,
        dateKey,
        timezone: timeZone,
        plannedCount,
        completedCount,
        unfinishedCount,
        postponedCount,
        completionRate,
        studyMinutes,
        workoutCompleted,
        workoutMinutes,
        habitsCompleted,
        habitsTotal,
        productivityPct,
        snapshot: {
          completedTasks: completedTasks.map((t) => ({ id: t.id, title: t.title, priority: t.priority })),
          unfinishedTasks: unfinishedTasks.map((t) => ({ id: t.id, title: t.title, priority: t.priority })),
          postponedTasks: postponedTasks.map((t) => ({
            id: t.id,
            title: t.title,
            movedToDate: t.movedToDate,
          })),
        },
      },
    });
  }

  return summary;
}
