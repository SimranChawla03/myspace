import type { Response, NextFunction } from 'express';
import { prisma } from '../config/prisma.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  DEFAULT_TIMEZONE,
  dateKeyToUTCDate,
  getDayBoundsInTimezone,
  getLocalDateKey,
  isValidDateKey,
  shiftDateKey,
} from '../utils/dateTime.js';
import {
  computeAndSaveDailySummary,
  resolveTaskScheduledKey,
} from '../services/dailySummaryService.js';

export async function getDashboardOverview(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const profile = await prisma.userProfile.findUnique({ where: { userId } });
    const tz =
      typeof req.query.tz === 'string' && req.query.tz.trim()
        ? req.query.tz.trim()
        : profile?.timezone || DEFAULT_TIMEZONE;

    const requestedDate =
      typeof req.query.date === 'string' && isValidDateKey(req.query.date)
        ? req.query.date
        : getLocalDateKey(new Date(), tz);

    const todayKey = requestedDate;
    const yesterdayKey = shiftDateKey(todayKey, -1);
    const weekStartKey = shiftDateKey(todayKey, -6);

    const { start: todayStart, end: todayEnd } = getDayBoundsInTimezone(todayKey, tz);
    const { start: weekStart } = getDayBoundsInTimezone(weekStartKey, tz);
    const todayLogUTC = dateKeyToUTCDate(todayKey);
    const weekStartUTC = dateKeyToUTCDate(weekStartKey);

    const [
      allTasks,
      habits,
      habitLogsToday,
      workoutsWeek,
      todayFitnessLog,
      studySessionsWeek,
      goals,
      todayEvents,
      rewardProfile,
      yesterdayRecap,
    ] = await Promise.all([
      prisma.task.findMany({
        where: { userId, isArchived: false },
        include: {
          category: true,
          subtasks: { orderBy: { position: 'asc' } },
          histories: { orderBy: { createdAt: 'desc' }, take: 5 },
        },
        orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
      }),
      prisma.habit.findMany({
        where: { userId, isActive: true, isArchived: false },
        include: {
          logs: { where: { logDate: { gte: weekStartUTC } } },
        },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.habitLog.findMany({
        where: { userId, logDate: todayLogUTC, completed: true },
      }),
      prisma.workout.findMany({
        where: { userId, completedAt: { gte: weekStart, lt: todayEnd } },
      }),
      prisma.fitnessLog.findUnique({
        where: { userId_logDate: { userId, logDate: todayLogUTC } },
      }),
      prisma.studySession.findMany({
        where: { userId, sessionDate: { gte: weekStart, lt: todayEnd } },
        include: { subject: true },
      }),
      prisma.goal.findMany({
        where: { userId, status: 'ACTIVE' },
        include: { milestones: true },
        take: 4,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.event.findMany({
        where: {
          userId,
          startAt: { gte: todayStart, lt: todayEnd },
        },
        orderBy: { startAt: 'asc' },
      }),
      prisma.rewardProfile.findUnique({ where: { userId } }),
      computeAndSaveDailySummary(userId, yesterdayKey, tz, true),
    ]);

    // 1. Date-specific Today's Tasks (strictly todayKey, never unmoved yesterday tasks or future tasks)
    const todaysTasks = allTasks.filter((t) => {
      if (t.inBacklog) return false;
      const key = resolveTaskScheduledKey(t, tz);
      return key === todayKey;
    });

    // 2. Carry Forward: unfinished tasks from earlier calendar days (not in backlog, not completed)
    const carryForwardTasks = allTasks
      .filter((t) => {
        if (t.inBacklog || t.status === 'COMPLETED') return false;
        const key = resolveTaskScheduledKey(t, tz);
        return key !== null && key < todayKey;
      })
      .sort((a, b) => {
        const ka = resolveTaskScheduledKey(a, tz) || '';
        const kb = resolveTaskScheduledKey(b, tz) || '';
        return kb.localeCompare(ka); // Most recent (yesterday) first
      })
      .map((t) => ({
        ...t,
        scheduledKey: resolveTaskScheduledKey(t, tz),
        isFromYesterday: resolveTaskScheduledKey(t, tz) === yesterdayKey,
      }));

    // 3. Upcoming deadlines (strictly future dates > todayKey)
    const upcomingDeadlines = allTasks
      .filter((t) => {
        if (t.status === 'COMPLETED' || t.inBacklog) return false;
        const key = resolveTaskScheduledKey(t, tz);
        return key !== null && key > todayKey;
      })
      .slice(0, 5);

    // 4. Today-only statistics (reset automatically on each new day)
    const totalTasksToday = todaysTasks.length;
    const tasksCompletedToday = todaysTasks.filter((t) => t.status === 'COMPLETED').length;
    const tasksPendingToday = totalTasksToday - tasksCompletedToday;
    const taskCompletionPct =
      totalTasksToday > 0 ? Math.round((tasksCompletedToday / totalTasksToday) * 100) : 0;

    const lifetimeTasksCompleted = allTasks.filter((t) => t.status === 'COMPLETED').length;

    const totalHabits = habits.length;
    const habitCompletionPct =
      totalHabits > 0 ? Math.round((habitLogsToday.length / totalHabits) * 100) : 0;
    const topHabitStreak = habits.reduce((max, h) => Math.max(max, h.currentStreak), 0);

    const studyMinutesWeek = studySessionsWeek.reduce((sum, s) => sum + s.durationMins, 0);
    const studyHoursWeek = Number((studyMinutesWeek / 60).toFixed(1));
    const studyMinsToday = studySessionsWeek
      .filter((s) => s.sessionDate >= todayStart && s.sessionDate < todayEnd)
      .reduce((sum, s) => sum + s.durationMins, 0);
    const studyHoursToday = Number((studyMinsToday / 60).toFixed(1));
    const studyTargetHours = profile?.studyGoalHours ?? 4;
    const studyTargetPct = Math.min(100, Math.round((studyHoursToday / studyTargetHours) * 100));

    const workoutsToday = workoutsWeek.filter(
      (w) => w.completedAt && w.completedAt >= todayStart && w.completedAt < todayEnd,
    );
    const todayWorkoutMins = workoutsToday.reduce((sum, w) => sum + w.durationMins, 0);
    const workoutMinsWeek = workoutsWeek.reduce((sum, w) => sum + w.durationMins, 0);
    const fitnessGoalMins = profile?.fitnessGoalMins ?? 45;
    const fitnessTargetPct = Math.min(100, Math.round((todayWorkoutMins / fitnessGoalMins) * 100));

    // Persist today's live summary snapshot as well
    await computeAndSaveDailySummary(userId, todayKey, tz, true);

    // 5. Weekly historical chart across local calendar days (retains past data!)
    const weeklyChart = Array.from({ length: 7 }).map((_, idx) => {
      const dayKey = shiftDateKey(weekStartKey, idx);
      const { start: dStart, end: dEnd } = getDayBoundsInTimezone(dayKey, tz);
      const dLogUTC = dateKeyToUTCDate(dayKey);
      const label = new Date(`${dayKey}T12:00:00Z`).toLocaleDateString('en-US', {
        weekday: 'short',
      });

      const tasksDoneOnDay = allTasks.filter(
        (t) =>
          t.status === 'COMPLETED' &&
          t.completedAt &&
          t.completedAt >= dStart &&
          t.completedAt < dEnd,
      ).length;
      const studyMinsOnDay = studySessionsWeek
        .filter((s) => s.sessionDate >= dStart && s.sessionDate < dEnd)
        .reduce((sum, s) => sum + s.durationMins, 0);
      const habitsDoneOnDay = habits.reduce(
        (sum, h) =>
          sum +
          h.logs.filter((l) => l.logDate.getTime() === dLogUTC.getTime() && l.completed).length,
        0,
      );

      return {
        dateKey: dayKey,
        day: label,
        tasks: tasksDoneOnDay,
        habits: habitsDoneOnDay,
        studyHours: Number((studyMinsOnDay / 60).toFixed(1)),
      };
    });

    res.json({
      dateKey: todayKey,
      yesterdayKey,
      timezone: tz,
      stats: {
        tasksCompleted: tasksCompletedToday,
        tasksPendingToday,
        totalTasks: totalTasksToday,
        taskCompletionPct,
        lifetimeTasksCompleted,
        habitStreak: topHabitStreak,
        habitsCompletedToday: habitLogsToday.length,
        totalHabits,
        habitCompletionPct,
        workoutsCountToday: workoutsToday.length,
        workoutCompletedToday: workoutsToday.length > 0,
        todayWorkoutMins,
        workoutsCountWeek: workoutsWeek.length,
        workoutMinsWeek,
        fitnessTargetPct,
        studyHoursWeek,
        studyHoursToday,
        studyTargetPct,
        waterMlToday: todayFitnessLog?.waterMl ?? 0,
        waterGoalMl: profile?.waterGoalMl ?? 2500,
      },
      todaysTasks,
      carryForwardTasks,
      yesterdayRecap,
      todayEvents,
      upcomingDeadlines,
      habits: habits.map((h) => ({
        ...h,
        completedToday: habitLogsToday.some((l) => l.habitId === h.id),
      })),
      goals,
      weeklyChart,
      rewardProfile,
    });
  } catch (err) {
    next(err);
  }
}
