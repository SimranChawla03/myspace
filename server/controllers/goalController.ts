import type { Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { awardActivityPoints } from '../services/rewardService.js';

const goalSchema = z.object({
  title: z.string().min(1, 'Goal title is required').max(180),
  description: z.string().max(1000).optional().nullable(),
  timeframe: z.enum(['WEEKLY', 'MONTHLY', 'YEARLY', 'SHORT_TERM', 'LONG_TERM']).optional(),
  category: z.string().optional(),
  trackingMode: z.enum(['MANUAL', 'MILESTONE']).optional(),
  startDate: z.string().optional().nullable(),
  deadline: z.string().optional().nullable(),
  progress: z.number().int().min(0).max(100).optional(),
  status: z.enum(['ACTIVE', 'COMPLETED', 'PAUSED']).optional(),
  notes: z.string().max(2000).optional().nullable(),
  milestones: z
    .array(z.object({ title: z.string().min(1), isCompleted: z.boolean().optional() }))
    .optional(),
});

function parseOptionalDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T12:00:00.000Z`);
  }
  return new Date(value);
}

export async function listGoals(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const goals = await prisma.goal.findMany({
      where: { userId: req.userId! },
      include: {
        milestones: { orderBy: { position: 'asc' } },
        tasks: { select: { id: true, title: true, status: true } },
      },
      orderBy: [{ status: 'asc' }, { deadline: 'asc' }, { createdAt: 'desc' }],
    });
    res.json({ goals });
  } catch (err) {
    next(err);
  }
}

export async function createGoal(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const data = goalSchema.parse(req.body);
    const { milestones, deadline, startDate, ...rest } = data;
    const hasMilestones = Boolean(milestones && milestones.length > 0);
    const trackingMode = data.trackingMode ?? (hasMilestones ? 'MILESTONE' : 'MANUAL');

    let computedProgress = data.progress ?? 0;
    if (trackingMode === 'MILESTONE' && hasMilestones) {
      const completedCount = milestones!.filter((m) => m.isCompleted).length;
      computedProgress = Math.round((completedCount / milestones!.length) * 100);
    }

    const isCompleted = computedProgress >= 100 || data.status === 'COMPLETED';
    const finalProgress = isCompleted ? 100 : Math.max(0, Math.min(100, computedProgress));
    const finalStatus = isCompleted ? 'COMPLETED' : data.status ?? 'ACTIVE';

    const goal = await prisma.goal.create({
      data: {
        ...rest,
        trackingMode,
        userId: req.userId!,
        startDate: parseOptionalDate(startDate),
        deadline: parseOptionalDate(deadline),
        progress: finalProgress,
        status: finalStatus,
        completedAt: isCompleted ? new Date() : null,
        milestones: hasMilestones
          ? {
              create: milestones!.map((m, idx) => ({
                title: m.title,
                isCompleted: Boolean(m.isCompleted),
                position: idx,
              })),
            }
          : undefined,
      },
      include: { milestones: { orderBy: { position: 'asc' } }, tasks: true },
    });

    if (goal.status === 'COMPLETED') {
      await awardActivityPoints({
        userId: req.userId!,
        activityKey: `goal:${goal.id}`,
        points: 50,
        coins: 25,
        achievementCode: 'GOAL_ACHIEVED',
      });
    }

    res.status(201).json({ goal });
  } catch (err) {
    next(err);
  }
}

export async function updateGoal(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.goal.findFirst({
      where: { id, userId: req.userId! },
      include: { milestones: true },
    });
    if (!existing) throw new AppError('Goal not found', 404);

    const data = goalSchema.partial().parse(req.body);
    const { milestones, deadline, startDate, ...rest } = data;

    if (milestones) {
      await prisma.milestone.deleteMany({ where: { goalId: id } });
      if (milestones.length > 0) {
        await prisma.milestone.createMany({
          data: milestones.map((m, idx) => ({
            goalId: id,
            title: m.title,
            isCompleted: Boolean(m.isCompleted),
            position: idx,
          })),
        });
      }
    }

    const currentMilestones = await prisma.milestone.findMany({
      where: { goalId: id },
      orderBy: { position: 'asc' },
    });

    const effectiveTrackingMode = data.trackingMode ?? existing.trackingMode;
    let finalProgress = data.progress ?? existing.progress;

    if (effectiveTrackingMode === 'MILESTONE' && currentMilestones.length > 0) {
      const done = currentMilestones.filter((m) => m.isCompleted).length;
      finalProgress = Math.round((done / currentMilestones.length) * 100);
    } else if (data.status === 'COMPLETED' && data.progress === undefined) {
      finalProgress = 100;
    }

    finalProgress = Math.max(0, Math.min(100, finalProgress));
    const isNowCompleted = finalProgress >= 100 || data.status === 'COMPLETED';
    if (isNowCompleted) finalProgress = 100;

    const finalStatus = isNowCompleted
      ? 'COMPLETED'
      : data.status === 'PAUSED'
        ? 'PAUSED'
        : 'ACTIVE';

    const goal = await prisma.goal.update({
      where: { id },
      data: {
        ...rest,
        trackingMode: effectiveTrackingMode,
        ...(startDate !== undefined ? { startDate: parseOptionalDate(startDate) } : {}),
        ...(deadline !== undefined ? { deadline: parseOptionalDate(deadline) } : {}),
        progress: finalProgress,
        status: finalStatus,
        completedAt: isNowCompleted ? existing.completedAt || new Date() : null,
      },
      include: { milestones: { orderBy: { position: 'asc' } }, tasks: true },
    });

    if (existing.status !== 'COMPLETED' && goal.status === 'COMPLETED') {
      await awardActivityPoints({
        userId: req.userId!,
        activityKey: `goal:${id}`,
        points: 50,
        coins: 25,
        achievementCode: 'GOAL_ACHIEVED',
      });
    }

    res.json({ goal });
  } catch (err) {
    next(err);
  }
}

export async function addMilestone(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const goalId = String(req.params.id);
    const goal = await prisma.goal.findFirst({
      where: { id: goalId, userId: req.userId! },
      include: { milestones: true },
    });
    if (!goal) throw new AppError('Goal not found', 404);

    const { title } = z.object({ title: z.string().min(1).max(180) }).parse(req.body);
    await prisma.milestone.create({
      data: {
        goalId,
        title,
        isCompleted: false,
        position: goal.milestones.length,
      },
    });

    const siblings = await prisma.milestone.findMany({ where: { goalId } });
    const done = siblings.filter((m) => m.isCompleted).length;
    const progress =
      goal.trackingMode === 'MILESTONE' && siblings.length > 0
        ? Math.round((done / siblings.length) * 100)
        : goal.progress;
    const status = progress >= 100 ? 'COMPLETED' : 'ACTIVE';

    const updatedGoal = await prisma.goal.update({
      where: { id: goalId },
      data: {
        progress,
        status,
        completedAt: status === 'COMPLETED' ? goal.completedAt || new Date() : null,
      },
      include: { milestones: { orderBy: { position: 'asc' } }, tasks: true },
    });

    res.status(201).json({ goal: updatedGoal });
  } catch (err) {
    next(err);
  }
}

export async function deleteMilestone(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const milestoneId = String(req.params.milestoneId);
    const milestone = await prisma.milestone.findUnique({
      where: { id: milestoneId },
      include: { goal: true },
    });
    if (!milestone || milestone.goal.userId !== req.userId) {
      throw new AppError('Milestone not found', 404);
    }

    await prisma.milestone.delete({ where: { id: milestoneId } });

    const siblings = await prisma.milestone.findMany({ where: { goalId: milestone.goalId } });
    let progress = milestone.goal.progress;
    if (milestone.goal.trackingMode === 'MILESTONE') {
      const done = siblings.filter((m) => m.isCompleted).length;
      progress = siblings.length > 0 ? Math.round((done / siblings.length) * 100) : 0;
    }
    const status = progress >= 100 ? 'COMPLETED' : 'ACTIVE';

    const updatedGoal = await prisma.goal.update({
      where: { id: milestone.goalId },
      data: {
        progress,
        status,
        completedAt: status === 'COMPLETED' ? milestone.goal.completedAt || new Date() : null,
      },
      include: { milestones: { orderBy: { position: 'asc' } }, tasks: true },
    });

    res.json({ goal: updatedGoal });
  } catch (err) {
    next(err);
  }
}

export async function toggleMilestone(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const milestoneId = String(req.params.milestoneId);
    const milestone = await prisma.milestone.findUnique({
      where: { id: milestoneId },
      include: { goal: true },
    });
    if (!milestone || milestone.goal.userId !== req.userId) {
      throw new AppError('Milestone not found', 404);
    }

    await prisma.milestone.update({
      where: { id: milestoneId },
      data: { isCompleted: !milestone.isCompleted },
    });

    const siblings = await prisma.milestone.findMany({ where: { goalId: milestone.goalId } });
    const done = siblings.filter((m) => m.isCompleted).length;
    const progress = siblings.length > 0 ? Math.round((done / siblings.length) * 100) : 0;
    const status = progress === 100 ? 'COMPLETED' : 'ACTIVE';

    const updatedGoal = await prisma.goal.update({
      where: { id: milestone.goalId },
      data: {
        trackingMode: 'MILESTONE',
        progress,
        status,
        completedAt: status === 'COMPLETED' ? milestone.goal.completedAt || new Date() : null,
      },
      include: { milestones: { orderBy: { position: 'asc' } }, tasks: true },
    });

    if (milestone.goal.status !== 'COMPLETED' && status === 'COMPLETED') {
      await awardActivityPoints({
        userId: req.userId!,
        activityKey: `goal:${milestone.goalId}`,
        points: 50,
        coins: 25,
        achievementCode: 'GOAL_ACHIEVED',
      });
    }

    res.json({ goal: updatedGoal });
  } catch (err) {
    next(err);
  }
}

export async function deleteGoal(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.goal.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Goal not found', 404);

    await prisma.goal.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}
