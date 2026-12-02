import type { Response, NextFunction } from 'express';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  DEFAULT_TIMEZONE,
  getLocalDateKey,
  isValidDateKey,
} from '../utils/dateTime.js';
import { computeAndSaveDailySummary } from '../services/dailySummaryService.js';

export async function getMonthlyHistory(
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

    const todayKey = getLocalDateKey(new Date(), tz);
    const monthParam =
      typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month)
        ? req.query.month
        : todayKey.slice(0, 7);

    const [year, month] = monthParam.split('-').map(Number);
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

    const dateKeys: string[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${monthParam}-${String(d).padStart(2, '0')}`;
      if (key <= todayKey) {
        dateKeys.push(key);
      }
    }

    // Load stored summaries first, and compute missing/today summaries dynamically
    const existingSummaries = await prisma.dailySummary.findMany({
      where: {
        userId,
        dateKey: { startsWith: monthParam },
      },
    });
    const summaryMap = new Map(existingSummaries.map((s) => [s.dateKey, s]));

    const days = await Promise.all(
      dateKeys.map(async (key) => {
        // Always refresh today or compute if missing
        const stored = summaryMap.get(key);
        if (!stored || key === todayKey) {
          const fresh = await computeAndSaveDailySummary(userId, key, tz, true);
          return {
            dateKey: key,
            plannedCount: fresh.plannedCount,
            completedCount: fresh.completedCount,
            unfinishedCount: fresh.unfinishedCount,
            postponedCount: fresh.postponedCount,
            completionRate: fresh.completionRate,
            studyMinutes: fresh.studyMinutes,
            workoutCompleted: fresh.workoutCompleted,
            habitsCompleted: fresh.habitsCompleted,
            habitsTotal: fresh.habitsTotal,
            productivityPct: fresh.productivityPct,
          };
        }
        return {
          dateKey: stored.dateKey,
          plannedCount: stored.plannedCount,
          completedCount: stored.completedCount,
          unfinishedCount: stored.unfinishedCount,
          postponedCount: stored.postponedCount,
          completionRate: stored.completionRate,
          studyMinutes: stored.studyMinutes,
          workoutCompleted: stored.workoutCompleted,
          habitsCompleted: stored.habitsCompleted,
          habitsTotal: stored.habitsTotal,
          productivityPct: stored.productivityPct,
        };
      }),
    );

    res.json({
      month: monthParam,
      todayKey,
      timezone: tz,
      days: days.map((d) => {
        const hasAnyActivity =
          d.completedCount > 0 ||
          d.studyMinutes > 0 ||
          d.workoutCompleted ||
          d.habitsCompleted > 0;
        const indicator =
          d.productivityPct >= 70 || (d.plannedCount > 0 && d.completionRate >= 70)
            ? 'PRODUCTIVE'
            : hasAnyActivity
              ? 'PARTIAL'
              : 'NONE';
        return { ...d, indicator };
      }),
    });
  } catch (err) {
    next(err);
  }
}

export async function getDayHistoryDetail(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const dateKey = String(req.params.dateKey);
    if (!isValidDateKey(dateKey)) {
      throw new AppError('Invalid date format. Expected YYYY-MM-DD.', 400);
    }

    const userId = req.userId!;
    const profile = await prisma.userProfile.findUnique({ where: { userId } });
    const tz =
      typeof req.query.tz === 'string' && req.query.tz.trim()
        ? req.query.tz.trim()
        : profile?.timezone || DEFAULT_TIMEZONE;

    const summary = await computeAndSaveDailySummary(userId, dateKey, tz, true);
    res.json({ summary });
  } catch (err) {
    next(err);
  }
}
