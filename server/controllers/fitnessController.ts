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
} from '../utils/dateTime.js';

function normalizeDay(dateStr?: string, tz: string = DEFAULT_TIMEZONE) {
  if (dateStr && isValidDateKey(dateStr)) {
    return dateKeyToUTCDate(dateStr);
  }
  const key = dateStr ? getLocalDateKey(new Date(dateStr), tz) : getLocalDateKey(new Date(), tz);
  return dateKeyToUTCDate(key);
}

export async function getFitnessOverview(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const [workouts, exercises, logs, meals] = await Promise.all([
      prisma.workout.findMany({
        where: { userId },
        include: { exercises: { include: { exercise: true }, orderBy: { position: 'asc' } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.exercise.findMany({
        where: { OR: [{ userId }, { userId: null }] },
        orderBy: { name: 'asc' },
      }),
      prisma.fitnessLog.findMany({
        where: { userId },
        orderBy: { logDate: 'desc' },
        take: 30,
      }),
      prisma.meal.findMany({
        where: { userId },
        orderBy: { logDate: 'desc' },
        take: 30,
      }),
    ]);

    res.json({ workouts, exercises, logs, meals });
  } catch (err) {
    next(err);
  }
}

export async function createExercise(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        name: z.string().min(1).max(120),
        muscleGroup: z.string().min(1),
        equipment: z.string().optional().nullable(),
        notes: z.string().optional().nullable(),
      })
      .parse(req.body);

    const exercise = await prisma.exercise.create({
      data: { ...data, userId: req.userId!, isCustom: true },
    });
    res.status(201).json({ exercise });
  } catch (err) {
    next(err);
  }
}

export async function createWorkout(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        title: z.string().min(1).max(160),
        dayOfWeek: z.string().optional().nullable(),
        category: z.string().optional(),
        durationMins: z.number().int().min(5).max(300).optional(),
        caloriesBurn: z.number().int().optional().nullable(),
        isTemplate: z.boolean().optional(),
        completed: z.boolean().optional(),
        notes: z.string().optional().nullable(),
        exercises: z
          .array(
            z.object({
              exerciseId: z.string(),
              sets: z.number().int().min(1).default(3),
              reps: z.number().int().min(1).default(12),
              weightKg: z.number().optional().nullable(),
              restSecs: z.number().int().default(60),
              isPR: z.boolean().optional(),
            }),
          )
          .optional(),
      })
      .parse(req.body);

    const { exercises, completed, ...rest } = data;
    const workout = await prisma.workout.create({
      data: {
        ...rest,
        userId: req.userId!,
        completedAt: completed ? new Date() : null,
        exercises: exercises?.length
          ? {
              create: exercises.map((ex, idx) => ({
                exerciseId: ex.exerciseId,
                sets: ex.sets,
                reps: ex.reps,
                weightKg: ex.weightKg ?? null,
                restSecs: ex.restSecs,
                isPR: Boolean(ex.isPR),
                position: idx,
              })),
            }
          : undefined,
      },
      include: { exercises: { include: { exercise: true } } },
    });

    if (workout.completedAt) {
      await awardActivityPoints({
        userId: req.userId!,
        activityKey: `workout:${workout.id}`,
        points: 25,
        coins: 10,
        achievementCode: 'WORKOUT_GLOW',
      });
    }

    res.status(201).json({ workout });
  } catch (err) {
    next(err);
  }
}

export async function completeWorkout(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.workout.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Workout not found', 404);

    const workout = await prisma.workout.update({
      where: { id },
      data: { completedAt: existing.completedAt ? null : new Date() },
      include: { exercises: { include: { exercise: true } } },
    });

    if (workout.completedAt) {
      await awardActivityPoints({
        userId: req.userId!,
        activityKey: `workout:${id}`,
        points: 25,
        coins: 10,
        achievementCode: 'WORKOUT_GLOW',
      });
    }

    res.json({ workout });
  } catch (err) {
    next(err);
  }
}

export async function deleteWorkout(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.workout.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Workout not found', 404);
    await prisma.workout.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}

export async function upsertFitnessLog(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        logDate: z.string().optional(),
        steps: z.number().int().min(0).optional(),
        cardioMins: z.number().int().min(0).optional(),
        weightKg: z.number().optional().nullable(),
        waistCm: z.number().optional().nullable(),
        hipsCm: z.number().optional().nullable(),
        waterMl: z.number().int().min(0).optional(),
        addWaterMl: z.number().int().optional(),
        sleepHours: z.number().min(0).max(24).optional().nullable(),
        isRestDay: z.boolean().optional(),
        mood: z.string().optional().nullable(),
        notes: z.string().optional().nullable(),
      })
      .parse(req.body);

    const profile = await prisma.userProfile.findUnique({
      where: { userId: req.userId! },
      select: { timezone: true },
    });
    const logDate = normalizeDay(data.logDate, profile?.timezone || DEFAULT_TIMEZONE);
    const { logDate: _ignored, addWaterMl, ...fields } = data;

    const existing = await prisma.fitnessLog.findUnique({
      where: { userId_logDate: { userId: req.userId!, logDate } },
    });

    const computedWater =
      addWaterMl !== undefined
        ? Math.max(0, (existing?.waterMl ?? 0) + addWaterMl)
        : fields.waterMl;

    const log = await prisma.fitnessLog.upsert({
      where: { userId_logDate: { userId: req.userId!, logDate } },
      update: {
        ...fields,
        ...(computedWater !== undefined ? { waterMl: computedWater } : {}),
      },
      create: {
        userId: req.userId!,
        logDate,
        ...fields,
        waterMl: computedWater ?? 0,
      },
    });

    res.json({ log });
  } catch (err) {
    next(err);
  }
}

export async function createMeal(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const data = z
      .object({
        logDate: z.string().optional(),
        mealType: z.enum(['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK']),
        name: z.string().min(1).max(160),
        calories: z.number().int().min(0).default(0),
        proteinG: z.number().min(0).default(0),
        carbsG: z.number().min(0).default(0),
        fatsG: z.number().min(0).default(0),
        notes: z.string().optional().nullable(),
      })
      .parse(req.body);

    const meal = await prisma.meal.create({
      data: {
        ...data,
        userId: req.userId!,
        logDate: data.logDate ? new Date(data.logDate) : new Date(),
      },
    });
    res.status(201).json({ meal });
  } catch (err) {
    next(err);
  }
}

export async function deleteMeal(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.meal.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Meal not found', 404);
    await prisma.meal.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}
