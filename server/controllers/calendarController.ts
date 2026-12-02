import type { Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';

const eventSchema = z.object({
  title: z.string().min(1, 'Event title is required').max(180),
  description: z.string().max(1000).optional().nullable(),
  category: z.enum(['PERSONAL', 'COLLEGE', 'GYM', 'APPOINTMENT', 'DEADLINE', 'STUDY']).optional(),
  color: z.string().optional(),
  startAt: z.string(),
  endAt: z.string(),
  allDay: z.boolean().optional(),
  location: z.string().max(200).optional().nullable(),
  isRecurring: z.boolean().optional(),
  recurrenceRule: z.string().optional().nullable(),
  reminderMins: z.number().int().min(0).max(10080).optional().nullable(),
  isCompleted: z.boolean().optional(),
});

export async function listEvents(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const { category } = req.query;
    const events = await prisma.event.findMany({
      where: {
        userId: req.userId!,
        ...(category && category !== 'ALL' ? { category: String(category) } : {}),
      },
      orderBy: { startAt: 'asc' },
    });
    res.json({ events });
  } catch (err) {
    next(err);
  }
}

export async function createEvent(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const data = eventSchema.parse(req.body);
    const event = await prisma.event.create({
      data: {
        ...data,
        userId: req.userId!,
        startAt: new Date(data.startAt),
        endAt: new Date(data.endAt),
      },
    });
    res.status(201).json({ event });
  } catch (err) {
    next(err);
  }
}

export async function updateEvent(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.event.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Event not found', 404);

    const data = eventSchema.partial().parse(req.body);
    const event = await prisma.event.update({
      where: { id },
      data: {
        ...data,
        ...(data.startAt ? { startAt: new Date(data.startAt) } : {}),
        ...(data.endAt ? { endAt: new Date(data.endAt) } : {}),
      },
    });
    res.json({ event });
  } catch (err) {
    next(err);
  }
}

export async function deleteEvent(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.event.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Event not found', 404);

    await prisma.event.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}
