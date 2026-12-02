import type { Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { awardActivityPoints } from '../services/rewardService.js';
import {
  DEFAULT_TIMEZONE,
  dateKeyToDueDate,
  getLocalDateKey,
  isValidDateKey,
} from '../utils/dateTime.js';
import {
  computeAndSaveDailySummary,
  resolveTaskScheduledKey,
} from '../services/dailySummaryService.js';

const taskInputSchema = z.object({
  title: z.string().min(1, 'Task title is required').max(200),
  description: z.string().max(2000).optional().nullable(),
  categoryId: z.string().optional().nullable(),
  goalId: z.string().optional().nullable(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'COMPLETED', 'OVERDUE']).optional(),
  dueDate: z.string().optional().nullable(),
  scheduledDate: z.string().optional().nullable(),
  inBacklog: z.boolean().optional(),
  startTime: z.string().optional().nullable(),
  endTime: z.string().optional().nullable(),
  reminderAt: z.string().optional().nullable(),
  isRecurring: z.boolean().optional(),
  recurrenceRule: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  isArchived: z.boolean().optional(),
  subtasks: z
    .array(z.object({ title: z.string().min(1), isCompleted: z.boolean().optional() }))
    .optional(),
});

async function getUserTimezone(userId: string, queryTz?: unknown): Promise<string> {
  if (typeof queryTz === 'string' && queryTz.trim()) return queryTz.trim();
  const profile = await prisma.userProfile.findUnique({
    where: { userId },
    select: { timezone: true },
  });
  return profile?.timezone || DEFAULT_TIMEZONE;
}

export async function listTasks(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const { status, priority, categoryId, archived, search, backlog } = req.query;
    const tasks = await prisma.task.findMany({
      where: {
        userId: req.userId!,
        isArchived: archived === 'true',
        ...(backlog === 'true' ? { inBacklog: true } : {}),
        ...(status && status !== 'ALL' ? { status: String(status) } : {}),
        ...(priority && priority !== 'ALL' ? { priority: String(priority) } : {}),
        ...(categoryId && categoryId !== 'ALL' ? { categoryId: String(categoryId) } : {}),
        ...(search
          ? {
              OR: [
                { title: { contains: String(search), mode: 'insensitive' } },
                { description: { contains: String(search), mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        category: true,
        subtasks: { orderBy: { position: 'asc' } },
        histories: { orderBy: { createdAt: 'desc' }, take: 10 },
      },
      orderBy: [{ status: 'asc' }, { dueDate: 'asc' }, { createdAt: 'desc' }],
    });

    const categories = await prisma.taskCategory.findMany({
      where: { userId: req.userId! },
      orderBy: { name: 'asc' },
    });

    res.json({ tasks, categories });
  } catch (err) {
    next(err);
  }
}

export async function createTask(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const data = taskInputSchema.parse(req.body);
    const { subtasks, dueDate, scheduledDate, reminderAt, ...rest } = data;
    const tz = await getUserTimezone(req.userId!, req.query.tz);
    const todayKey = getLocalDateKey(new Date(), tz);

    let resolvedKey: string | null = null;
    if (scheduledDate && isValidDateKey(scheduledDate)) {
      resolvedKey = scheduledDate;
    } else if (dueDate) {
      resolvedKey = isValidDateKey(dueDate)
        ? dueDate
        : getLocalDateKey(new Date(dueDate), tz);
    } else if (!data.inBacklog) {
      resolvedKey = todayKey;
    }

    const resolvedDueDate = dueDate
      ? isValidDateKey(dueDate)
        ? dateKeyToDueDate(dueDate, tz)
        : new Date(dueDate)
      : resolvedKey
        ? dateKeyToDueDate(resolvedKey, tz)
        : null;

    const task = await prisma.task.create({
      data: {
        ...rest,
        userId: req.userId!,
        dueDate: resolvedDueDate,
        scheduledDate: resolvedKey,
        originalDueDate: resolvedDueDate,
        originalScheduledDate: resolvedKey,
        reminderAt: reminderAt ? new Date(reminderAt) : null,
        completedAt: data.status === 'COMPLETED' ? new Date() : null,
        subtasks: subtasks?.length
          ? {
              create: subtasks.map((s, idx) => ({
                title: s.title,
                isCompleted: Boolean(s.isCompleted),
                position: idx,
              })),
            }
          : undefined,
        histories: {
          create: {
            userId: req.userId!,
            action: 'CREATED',
            toDate: resolvedKey,
            note: data.inBacklog ? 'Created in backlog' : `Planned for ${resolvedKey}`,
          },
        },
      },
      include: { category: true, subtasks: true, histories: { orderBy: { createdAt: 'desc' } } },
    });

    if (task.reminderAt) {
      await prisma.reminder.create({
        data: {
          userId: req.userId!,
          title: `Task Reminder: ${task.title}`,
          type: 'TASK',
          remindAt: task.reminderAt,
          entityId: task.id,
        },
      });
    }

    if (resolvedKey) {
      await computeAndSaveDailySummary(req.userId!, resolvedKey, tz, true);
    }

    res.status(201).json({ task });
  } catch (err) {
    next(err);
  }
}

export async function updateTask(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.task.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Task not found', 404);

    const data = taskInputSchema.partial().parse(req.body);
    const { subtasks, dueDate, scheduledDate, reminderAt, ...rest } = data;
    const tz = await getUserTimezone(req.userId!, req.query.tz);

    const prevKey = resolveTaskScheduledKey(existing, tz);
    let nextKey = existing.scheduledDate;
    let nextDueDate = existing.dueDate;

    if (scheduledDate !== undefined) {
      nextKey = scheduledDate && isValidDateKey(scheduledDate) ? scheduledDate : null;
      nextDueDate = nextKey ? dateKeyToDueDate(nextKey, tz) : null;
    } else if (dueDate !== undefined) {
      if (dueDate === null || dueDate === '') {
        nextKey = null;
        nextDueDate = null;
      } else if (isValidDateKey(dueDate)) {
        nextKey = dueDate;
        nextDueDate = dateKeyToDueDate(dueDate, tz);
      } else {
        nextDueDate = new Date(dueDate);
        nextKey = getLocalDateKey(nextDueDate, tz);
      }
    }

    const dateChanged = Boolean(nextKey && prevKey && nextKey !== prevKey);
    const nextStatus = data.status ?? existing.status;
    const wasCompleted = existing.status === 'COMPLETED';
    const isNowCompleted = nextStatus === 'COMPLETED';

    await prisma.task.update({
      where: { id },
      data: {
        ...rest,
        scheduledDate: nextKey,
        dueDate: nextDueDate,
        // Preserve original dates forever once recorded
        originalScheduledDate: existing.originalScheduledDate ?? prevKey,
        originalDueDate: existing.originalDueDate ?? existing.dueDate,
        ...(dateChanged ? { postponedCount: existing.postponedCount + 1 } : {}),
        ...(reminderAt !== undefined
          ? { reminderAt: reminderAt ? new Date(reminderAt) : null }
          : {}),
        completedAt: isNowCompleted ? existing.completedAt || new Date() : null,
      },
    });

    if (subtasks) {
      await prisma.subtask.deleteMany({ where: { taskId: id } });
      if (subtasks.length > 0) {
        await prisma.subtask.createMany({
          data: subtasks.map((s, idx) => ({
            taskId: id,
            title: s.title,
            isCompleted: Boolean(s.isCompleted),
            position: idx,
          })),
        });
      }
    }

    if (dateChanged) {
      await prisma.taskHistory.create({
        data: {
          taskId: id,
          userId: req.userId!,
          action: 'POSTPONED',
          fromDate: prevKey,
          toDate: nextKey,
          note: `Rescheduled from ${prevKey} to ${nextKey}`,
        },
      });
    } else if (!wasCompleted && isNowCompleted) {
      await prisma.taskHistory.create({
        data: {
          taskId: id,
          userId: req.userId!,
          action: 'COMPLETED',
          toDate: getLocalDateKey(new Date(), tz),
          note: 'Marked completed',
        },
      });
    } else if (wasCompleted && !isNowCompleted) {
      await prisma.taskHistory.create({
        data: {
          taskId: id,
          userId: req.userId!,
          action: 'UNCOMPLETED',
          note: 'Reopened task',
        },
      });
    }

    let rewardResult = null;
    if (!wasCompleted && isNowCompleted) {
      rewardResult = await awardActivityPoints({
        userId: req.userId!,
        activityKey: `task:${id}`,
        points: 15,
        coins: 5,
        achievementCode: 'FIRST_TASK',
      });
    }

    if (prevKey) await computeAndSaveDailySummary(req.userId!, prevKey, tz, true);
    if (nextKey && nextKey !== prevKey) {
      await computeAndSaveDailySummary(req.userId!, nextKey, tz, true);
    }

    const refreshed = await prisma.task.findUnique({
      where: { id },
      include: {
        category: true,
        subtasks: { orderBy: { position: 'asc' } },
        histories: { orderBy: { createdAt: 'desc' }, take: 10 },
      },
    });

    res.json({ task: refreshed, rewardAwarded: rewardResult?.awarded ?? false });
  } catch (err) {
    next(err);
  }
}

export async function carryForwardTask(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.task.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Task not found', 404);

    const { action, targetDate } = z
      .object({
        action: z.enum(['MOVE_TO_TODAY', 'SCHEDULE_DATE', 'KEEP_IN_BACKLOG']),
        targetDate: z.string().optional(),
      })
      .parse(req.body);

    const tz = await getUserTimezone(req.userId!, req.query.tz);
    const todayKey = getLocalDateKey(new Date(), tz);
    const fromKey = resolveTaskScheduledKey(existing, tz);

    if (action === 'KEEP_IN_BACKLOG') {
      const task = await prisma.task.update({
        where: { id },
        data: {
          inBacklog: true,
          originalScheduledDate: existing.originalScheduledDate ?? fromKey,
          originalDueDate: existing.originalDueDate ?? existing.dueDate,
        },
        include: { category: true, subtasks: true, histories: { orderBy: { createdAt: 'desc' } } },
      });

      await prisma.taskHistory.create({
        data: {
          taskId: id,
          userId: req.userId!,
          action: 'BACKLOGGED',
          fromDate: fromKey,
          note: 'Kept in backlog',
        },
      });

      if (fromKey) await computeAndSaveDailySummary(req.userId!, fromKey, tz, true);
      res.json({ task });
      return;
    }

    const destKey = action === 'MOVE_TO_TODAY' ? todayKey : targetDate;
    if (!destKey || !isValidDateKey(destKey)) {
      throw new AppError('Please provide a valid YYYY-MM-DD targetDate.', 400);
    }

    const nextDueDate = dateKeyToDueDate(destKey, tz);
    const isMoveToToday = action === 'MOVE_TO_TODAY';

    const task = await prisma.task.update({
      where: { id },
      data: {
        scheduledDate: destKey,
        dueDate: nextDueDate,
        inBacklog: false,
        originalScheduledDate: existing.originalScheduledDate ?? fromKey,
        originalDueDate: existing.originalDueDate ?? existing.dueDate,
        postponedCount: existing.postponedCount + 1,
        wasCarriedForward: isMoveToToday ? true : existing.wasCarriedForward,
        carriedForwardFrom: isMoveToToday ? fromKey : existing.carriedForwardFrom,
        carriedForwardAt: isMoveToToday ? new Date() : existing.carriedForwardAt,
      },
      include: { category: true, subtasks: true, histories: { orderBy: { createdAt: 'desc' } } },
    });

    await prisma.taskHistory.create({
      data: {
        taskId: id,
        userId: req.userId!,
        action: isMoveToToday ? 'CARRIED_FORWARD' : 'POSTPONED',
        fromDate: fromKey,
        toDate: destKey,
        note: isMoveToToday
          ? `Carried forward from ${fromKey} to ${destKey}`
          : `Scheduled for ${destKey}`,
      },
    });

    if (fromKey) await computeAndSaveDailySummary(req.userId!, fromKey, tz, true);
    await computeAndSaveDailySummary(req.userId!, destKey, tz, true);

    res.json({ task });
  } catch (err) {
    next(err);
  }
}

export async function duplicateTask(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.task.findFirst({
      where: { id, userId: req.userId! },
      include: { subtasks: true },
    });
    if (!existing) throw new AppError('Task not found', 404);

    const tz = await getUserTimezone(req.userId!, req.query.tz);
    const todayKey = getLocalDateKey(new Date(), tz);
    const targetKey = existing.scheduledDate || todayKey;

    const copy = await prisma.task.create({
      data: {
        userId: req.userId!,
        categoryId: existing.categoryId,
        goalId: existing.goalId,
        title: `${existing.title} (Copy)`,
        description: existing.description,
        priority: existing.priority,
        status: 'TODO',
        dueDate: existing.dueDate || dateKeyToDueDate(targetKey, tz),
        scheduledDate: targetKey,
        originalDueDate: existing.dueDate || dateKeyToDueDate(targetKey, tz),
        originalScheduledDate: targetKey,
        startTime: existing.startTime,
        endTime: existing.endTime,
        notes: existing.notes,
        subtasks: existing.subtasks.length
          ? {
              create: existing.subtasks.map((s, idx) => ({
                title: s.title,
                isCompleted: false,
                position: idx,
              })),
            }
          : undefined,
      },
      include: { category: true, subtasks: true },
    });

    res.status(201).json({ task: copy });
  } catch (err) {
    next(err);
  }
}

export async function deleteTask(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.task.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Task not found', 404);

    const tz = await getUserTimezone(req.userId!, req.query.tz);
    const key = resolveTaskScheduledKey(existing, tz);

    await prisma.task.delete({ where: { id } });
    if (key) await computeAndSaveDailySummary(req.userId!, key, tz, true);

    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}

export async function toggleSubtask(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const subtaskId = String(req.params.subtaskId);
    const subtask = await prisma.subtask.findUnique({
      where: { id: subtaskId },
      include: { task: true },
    });
    if (!subtask || subtask.task.userId !== req.userId) {
      throw new AppError('Subtask not found', 404);
    }

    const updated = await prisma.subtask.update({
      where: { id: subtaskId },
      data: { isCompleted: !subtask.isCompleted },
    });
    res.json({ subtask: updated });
  } catch (err) {
    next(err);
  }
}

export async function createTaskCategory(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        name: z.string().min(1).max(40),
        color: z.string().default('#E98BB1'),
        icon: z.string().optional(),
      })
      .parse(req.body);

    const category = await prisma.taskCategory.create({
      data: { ...data, userId: req.userId! },
    });
    res.status(201).json({ category });
  } catch (err) {
    next(err);
  }
}
