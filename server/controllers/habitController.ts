import type { Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { awardActivityPoints } from '../services/rewardService.js';
import {
  DEFAULT_TIMEZONE,
  dateKeyToUTCDate,
  getLocalDateKey,
  isValidDateKey,
  shiftDateKey,
} from '../utils/dateTime.js';

const WEEKDAY_CODES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;
const WORKWEEK_CODES = ['MON', 'TUE', 'WED', 'THU', 'FRI'];
const ALL_WEEK_CODES = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

const habitSchema = z.object({
  title: z.string().min(1, 'Habit title is required').max(120),
  description: z.string().max(400).optional().nullable(),
  category: z.string().optional(),
  color: z.string().optional(),
  icon: z.string().optional(),
  frequency: z.enum(['DAILY', 'WEEKDAYS', 'CUSTOM']).optional(),
  scheduledDays: z.array(z.enum(WEEKDAY_CODES)).optional(),
  startDateKey: z.string().optional().nullable(),
  dailyTarget: z.number().int().min(1).max(20).optional(),
  targetPerWeek: z.number().int().min(1).max(7).optional(),
  reminderTime: z.string().optional().nullable(),
  flowerType: z.string().optional(),
});

function normalizeDate(dateStr?: string, tz: string = DEFAULT_TIMEZONE) {
  if (dateStr && isValidDateKey(dateStr)) {
    return dateKeyToUTCDate(dateStr);
  }
  const key = dateStr ? getLocalDateKey(new Date(dateStr), tz) : getLocalDateKey(new Date(), tz);
  return dateKeyToUTCDate(key);
}

export function resolveScheduledDays(frequency: string, scheduledDays?: unknown): string[] {
  if (frequency === 'WEEKDAYS') return WORKWEEK_CODES;
  if (frequency === 'CUSTOM' && Array.isArray(scheduledDays) && scheduledDays.length > 0) {
    return scheduledDays.map(String);
  }
  return ALL_WEEK_CODES;
}

export function isHabitScheduledOnDate(
  dateKey: string,
  frequency: string,
  scheduledDays: string[],
  startDateKey?: string | null,
): boolean {
  if (startDateKey && dateKey < startDateKey) return false;
  if (frequency === 'DAILY') return true;
  const [y, m, d] = dateKey.split('-').map(Number);
  const weekday = WEEKDAY_CODES[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return scheduledDays.includes(weekday);
}

export function computeHabitMetrics(
  habit: {
    id: string;
    frequency: string;
    scheduledDays?: unknown;
    startDateKey?: string | null;
    longestStreak: number;
    createdAt: Date;
  },
  logs: Array<{ logDate: Date; completed: boolean }>,
  todayKey: string,
  tz: string = DEFAULT_TIMEZONE,
) {
  const scheduledDays = resolveScheduledDays(habit.frequency, habit.scheduledDays);
  const effectiveStartKey = habit.startDateKey || getLocalDateKey(habit.createdAt, tz);
  const completedDates = new Set(
    logs.filter((l) => l.completed).map((l) => l.logDate.toISOString().slice(0, 10)),
  );

  // Current streak: walk backwards along scheduled days only; unscheduled days do not break streak
  let currentStreak = 0;
  for (let i = 0; i < 365; i++) {
    const checkKey = shiftDateKey(todayKey, -i);
    if (checkKey < effectiveStartKey && !completedDates.has(checkKey)) break;
    const scheduled = isHabitScheduledOnDate(checkKey, habit.frequency, scheduledDays, effectiveStartKey);
    if (!scheduled && !completedDates.has(checkKey)) {
      continue;
    }
    if (completedDates.has(checkKey)) {
      currentStreak += 1;
    } else if (i === 0) {
      // Today not checked yet doesn't erase yesterday's active streak
      continue;
    } else {
      break;
    }
  }

  // Historical longest streak across scheduled days
  let computedLongest = 0;
  let running = 0;
  const earliestLog = logs.length
    ? logs
        .map((l) => l.logDate.toISOString().slice(0, 10))
        .sort()[0]
    : effectiveStartKey;
  const scanStart = earliestLog < effectiveStartKey ? earliestLog : effectiveStartKey;

  // Walk up to 365 days forward from max(scanStart, todayKey - 364)
  const floorKey = shiftDateKey(todayKey, -364);
  const startFrom = scanStart > floorKey ? scanStart : floorKey;
  let cursor = startFrom;
  while (cursor <= todayKey) {
    const scheduled = isHabitScheduledOnDate(cursor, habit.frequency, scheduledDays, startFrom);
    if (completedDates.has(cursor)) {
      running += 1;
      computedLongest = Math.max(computedLongest, running);
    } else if (scheduled && cursor < todayKey) {
      running = 0;
    }
    cursor = shiftDateKey(cursor, 1);
  }
  const longestStreak = Math.max(habit.longestStreak, currentStreak, computedLongest);

  const calcWindowPct = (daysBack: number) => {
    let scheduledCount = 0;
    let doneCount = 0;
    for (let i = 0; i < daysBack; i++) {
      const k = shiftDateKey(todayKey, -i);
      if (k < effectiveStartKey) break;
      if (isHabitScheduledOnDate(k, habit.frequency, scheduledDays, effectiveStartKey)) {
        scheduledCount += 1;
        if (completedDates.has(k)) doneCount += 1;
      }
    }
    return scheduledCount > 0 ? Math.round((doneCount / scheduledCount) * 100) : 0;
  };

  return {
    scheduledDays,
    startDateKey: effectiveStartKey,
    isScheduledToday: isHabitScheduledOnDate(todayKey, habit.frequency, scheduledDays, effectiveStartKey),
    completedToday: completedDates.has(todayKey),
    currentStreak,
    longestStreak,
    totalCompletions: completedDates.size,
    weeklyCompletionPct: calcWindowPct(7),
    monthlyCompletionPct: calcWindowPct(30),
  };
}

async function syncHabitReminder(userId: string, habitTitle: string, habitId: string, reminderTime?: string | null, tz: string = DEFAULT_TIMEZONE) {
  await prisma.reminder.deleteMany({ where: { userId, entityId: habitId, type: 'HABIT' } });
  if (!reminderTime || !/^\d{2}:\d{2}$/.test(reminderTime)) return;
  const todayKey = getLocalDateKey(new Date(), tz);
  const remindAt = new Date(`${todayKey}T${reminderTime}:00+05:30`);
  await prisma.reminder.create({
    data: {
      userId,
      title: `Habit Reminder: ${habitTitle} (${reminderTime})`,
      type: 'HABIT',
      remindAt: Number.isNaN(remindAt.getTime()) ? new Date() : remindAt,
      entityId: habitId,
    },
  });
}

export async function listHabits(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const userId = req.userId!;
    const includeArchived = req.query.includeArchived === 'true';
    const profile = await prisma.userProfile.findUnique({
      where: { userId },
      select: { timezone: true },
    });
    const tz = profile?.timezone || DEFAULT_TIMEZONE;
    const todayKey = getLocalDateKey(new Date(), tz);

    const rawHabits = await prisma.habit.findMany({
      where: {
        userId,
        ...(includeArchived ? {} : { isArchived: false, isActive: true }),
      },
      include: {
        logs: { orderBy: { logDate: 'desc' }, take: 365 },
      },
      orderBy: { createdAt: 'asc' },
    });

    const habits = rawHabits.map((h) => {
      const metrics = computeHabitMetrics(h, h.logs, todayKey, tz);
      return {
        ...h,
        ...metrics,
      };
    });

    const activeHabits = habits.filter((h) => !h.isArchived && h.isActive);
    const scheduledToday = activeHabits.filter((h) => h.isScheduledToday);
    const completedTodayCount = scheduledToday.filter((h) => h.completedToday).length;
    const pendingTodayCount = Math.max(0, scheduledToday.length - completedTodayCount);
    const dailyCompletionPct =
      scheduledToday.length > 0
        ? Math.round((completedTodayCount / scheduledToday.length) * 100)
        : 0;
    const weeklyCompletionPct =
      activeHabits.length > 0
        ? Math.round(
            activeHabits.reduce((s, h) => s + h.weeklyCompletionPct, 0) / activeHabits.length,
          )
        : 0;
    const monthlyCompletionPct =
      activeHabits.length > 0
        ? Math.round(
            activeHabits.reduce((s, h) => s + h.monthlyCompletionPct, 0) / activeHabits.length,
          )
        : 0;
    const totalCompletions = habits.reduce((s, h) => s + h.totalCompletions, 0);

    res.json({
      todayKey,
      timezone: tz,
      habits,
      summary: {
        todayCompleted: completedTodayCount,
        todayPending: pendingTodayCount,
        todayScheduledTotal: scheduledToday.length,
        dailyCompletionPct,
        weeklyCompletionPct,
        monthlyCompletionPct,
        totalCompletions,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createHabit(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const data = habitSchema.parse(req.body);
    const profile = await prisma.userProfile.findUnique({
      where: { userId: req.userId! },
      select: { timezone: true },
    });
    const tz = profile?.timezone || DEFAULT_TIMEZONE;
    const todayKey = getLocalDateKey(new Date(), tz);
    const frequency = data.frequency ?? 'DAILY';
    const scheduledDays = resolveScheduledDays(frequency, data.scheduledDays);
    const startDateKey =
      data.startDateKey && isValidDateKey(data.startDateKey) ? data.startDateKey : todayKey;

    const habit = await prisma.habit.create({
      data: {
        ...data,
        frequency,
        scheduledDays,
        startDateKey,
        targetPerWeek: data.targetPerWeek ?? scheduledDays.length,
        userId: req.userId!,
      },
      include: { logs: true },
    });

    if (data.reminderTime) {
      await syncHabitReminder(req.userId!, habit.title, habit.id, data.reminderTime, tz);
    }

    const metrics = computeHabitMetrics(habit, habit.logs, todayKey, tz);
    res.status(201).json({ habit: { ...habit, ...metrics } });
  } catch (err) {
    next(err);
  }
}

export async function updateHabit(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.habit.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Habit not found', 404);

    const data = habitSchema.partial().parse(req.body);
    const profile = await prisma.userProfile.findUnique({
      where: { userId: req.userId! },
      select: { timezone: true },
    });
    const tz = profile?.timezone || DEFAULT_TIMEZONE;
    const todayKey = getLocalDateKey(new Date(), tz);

    const nextFreq = data.frequency ?? existing.frequency;
    const nextDays =
      data.frequency !== undefined || data.scheduledDays !== undefined
        ? resolveScheduledDays(nextFreq, data.scheduledDays ?? existing.scheduledDays)
        : undefined;

    const updated = await prisma.habit.update({
      where: { id },
      data: {
        ...data,
        ...(nextDays ? { scheduledDays: nextDays, targetPerWeek: data.targetPerWeek ?? nextDays.length } : {}),
      },
      include: { logs: { orderBy: { logDate: 'desc' }, take: 365 } },
    });

    const metrics = computeHabitMetrics(updated, updated.logs, todayKey, tz);
    const finalHabit = await prisma.habit.update({
      where: { id },
      data: { currentStreak: metrics.currentStreak, longestStreak: metrics.longestStreak },
      include: { logs: { orderBy: { logDate: 'desc' }, take: 365 } },
    });

    if (data.reminderTime !== undefined) {
      await syncHabitReminder(req.userId!, finalHabit.title, finalHabit.id, data.reminderTime, tz);
    }

    res.json({ habit: { ...finalHabit, ...metrics } });
  } catch (err) {
    next(err);
  }
}

export async function archiveHabit(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.habit.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Habit not found', 404);

    const nextArchived = !existing.isArchived;
    const habit = await prisma.habit.update({
      where: { id },
      data: { isArchived: nextArchived, isActive: !nextArchived },
      include: { logs: { orderBy: { logDate: 'desc' }, take: 365 } },
    });
    res.json({ habit });
  } catch (err) {
    next(err);
  }
}

export async function toggleHabitLog(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const habit = await prisma.habit.findFirst({ where: { id, userId: req.userId! } });
    if (!habit) throw new AppError('Habit not found', 404);

    const { date, note, completed: explicitCompleted } = z
      .object({
        date: z.string().optional(),
        note: z.string().optional(),
        completed: z.boolean().optional(),
      })
      .parse(req.body || {});

    const profile = await prisma.userProfile.findUnique({
      where: { userId: req.userId! },
      select: { timezone: true },
    });
    const tz = profile?.timezone || DEFAULT_TIMEZONE;
    const logDate = normalizeDate(date, tz);
    const todayKey = getLocalDateKey(new Date(), tz);

    const existingLog = await prisma.habitLog.findUnique({
      where: { habitId_logDate: { habitId: id, logDate } },
    });

    const targetCompleted = explicitCompleted !== undefined ? explicitCompleted : !existingLog;
    let completed = targetCompleted;

    if (!targetCompleted && existingLog) {
      await prisma.habitLog.delete({ where: { id: existingLog.id } });
      completed = false;
    } else if (targetCompleted && !existingLog) {
      await prisma.habitLog.create({
        data: {
          habitId: id,
          userId: req.userId!,
          logDate,
          completed: true,
          note,
        },
      });
      completed = true;
    }

    const allLogs = await prisma.habitLog.findMany({
      where: { habitId: id, completed: true },
      orderBy: { logDate: 'desc' },
    });

    const metrics = computeHabitMetrics(habit, allLogs, todayKey, tz);
    const updatedHabit = await prisma.habit.update({
      where: { id },
      data: {
        currentStreak: metrics.currentStreak,
        longestStreak: metrics.longestStreak,
      },
      include: { logs: { orderBy: { logDate: 'desc' }, take: 365 } },
    });

    if (completed) {
      const key = `habit:${id}:${logDate.toISOString().slice(0, 10)}`;
      await awardActivityPoints({
        userId: req.userId!,
        activityKey: key,
        points: 10,
        coins: 4,
        achievementCode: metrics.currentStreak >= 3 ? 'HABIT_STREAK_3' : undefined,
      });
    }

    res.json({ habit: { ...updatedHabit, ...metrics }, completed });
  } catch (err) {
    next(err);
  }
}

export async function getHabitHistory(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const profile = await prisma.userProfile.findUnique({
      where: { userId },
      select: { timezone: true },
    });
    const tz = profile?.timezone || DEFAULT_TIMEZONE;
    const todayKey = getLocalDateKey(new Date(), tz);

    const monthParam =
      typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month)
        ? req.query.month
        : todayKey.slice(0, 7);
    const selectedDate =
      typeof req.query.date === 'string' && isValidDateKey(req.query.date)
        ? req.query.date
        : todayKey;

    const habits = await prisma.habit.findMany({
      where: { userId },
      include: { logs: true },
      orderBy: { createdAt: 'asc' },
    });

    const [year, month] = monthParam.split('-').map(Number);
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

    const buildDay = (dateKey: string) => {
      const completed: Array<{ id: string; title: string; flowerType: string }> = [];
      const missed: Array<{ id: string; title: string; flowerType: string }> = [];
      const unscheduled: Array<{ id: string; title: string; flowerType: string }> = [];

      for (const h of habits) {
        if (h.isArchived) continue;
        const startKey = h.startDateKey || getLocalDateKey(h.createdAt, tz);
        const days = resolveScheduledDays(h.frequency, h.scheduledDays);
        const isDone = h.logs.some(
          (l) => l.completed && l.logDate.toISOString().slice(0, 10) === dateKey,
        );
        const scheduled = isHabitScheduledOnDate(dateKey, h.frequency, days, startKey);

        if (isDone) {
          completed.push({ id: h.id, title: h.title, flowerType: h.flowerType });
        } else if (scheduled) {
          missed.push({ id: h.id, title: h.title, flowerType: h.flowerType });
        } else {
          unscheduled.push({ id: h.id, title: h.title, flowerType: h.flowerType });
        }
      }

      const scheduledTotal = completed.length + missed.length;
      const completionPct =
        scheduledTotal > 0 ? Math.round((completed.length / scheduledTotal) * 100) : 0;
      const indicator =
        scheduledTotal === 0
          ? 'UNSCHEDULED'
          : completed.length === scheduledTotal
            ? 'COMPLETED'
            : completed.length > 0
              ? 'PARTIAL'
              : 'MISSED';

      return {
        dateKey,
        completedCount: completed.length,
        missedCount: missed.length,
        scheduledTotal,
        completionPct,
        indicator,
        completed,
        missed,
        unscheduled,
      };
    };

    const calendarDays = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${monthParam}-${String(d).padStart(2, '0')}`;
      if (key <= todayKey) {
        calendarDays.push(buildDay(key));
      }
    }

    res.json({
      month: monthParam,
      todayKey,
      selectedDay: buildDay(selectedDate),
      calendarDays,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteHabit(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.habit.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Habit not found', 404);

    await prisma.habit.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}
