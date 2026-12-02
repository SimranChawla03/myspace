import type { Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { awardActivityPoints } from '../services/rewardService.js';

export async function getStudyOverview(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const [subjects, assignments, exams, sessions] = await Promise.all([
      prisma.subject.findMany({
        where: { userId },
        include: {
          topics: { orderBy: { createdAt: 'asc' } },
          studySessions: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.assignment.findMany({
        where: { userId },
        include: { subject: true },
        orderBy: { dueDate: 'asc' },
      }),
      prisma.exam.findMany({
        where: { userId },
        include: { subject: true },
        orderBy: { examDate: 'asc' },
      }),
      prisma.studySession.findMany({
        where: { userId },
        include: { subject: true },
        orderBy: { sessionDate: 'desc' },
        take: 40,
      }),
    ]);

    res.json({ subjects, assignments, exams, sessions });
  } catch (err) {
    next(err);
  }
}

export async function createSubject(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        name: z.string().min(1).max(120),
        code: z.string().max(30).optional().nullable(),
        semester: z.string().max(40).optional().nullable(),
        color: z.string().optional(),
        targetHours: z.number().min(1).max(200).optional(),
        notes: z.string().optional().nullable(),
      })
      .parse(req.body);

    const subject = await prisma.subject.create({
      data: { ...data, userId: req.userId! },
      include: { topics: true, studySessions: true },
    });
    res.status(201).json({ subject });
  } catch (err) {
    next(err);
  }
}

export async function deleteSubject(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.subject.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Subject not found', 404);
    await prisma.subject.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}

export async function createTopic(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const subjectId = String(req.params.subjectId);
    const subject = await prisma.subject.findFirst({
      where: { id: subjectId, userId: req.userId! },
    });
    if (!subject) throw new AppError('Subject not found', 404);

    const data = z
      .object({
        unitName: z.string().optional().nullable(),
        chapterName: z.string().optional().nullable(),
        title: z.string().min(1).max(180),
        importantQuestions: z.string().optional().nullable(),
        notes: z.string().optional().nullable(),
      })
      .parse(req.body);

    const topic = await prisma.topic.create({
      data: { ...data, subjectId },
    });
    res.status(201).json({ topic });
  } catch (err) {
    next(err);
  }
}

export async function toggleTopic(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const topicId = String(req.params.topicId);
    const topic = await prisma.topic.findUnique({
      where: { id: topicId },
      include: { subject: true },
    });
    if (!topic || topic.subject.userId !== req.userId) {
      throw new AppError('Topic not found', 404);
    }

    const { field } = z
      .object({ field: z.enum(['isCompleted', 'needsRevision']).default('isCompleted') })
      .parse(req.body || {});

    const updated = await prisma.topic.update({
      where: { id: topicId },
      data: { [field]: !topic[field] },
    });
    res.json({ topic: updated });
  } catch (err) {
    next(err);
  }
}

export async function createAssignment(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        subjectId: z.string().optional().nullable(),
        title: z.string().min(1).max(160),
        description: z.string().optional().nullable(),
        dueDate: z.string(),
        priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
      })
      .parse(req.body);

    const assignment = await prisma.assignment.create({
      data: {
        ...data,
        userId: req.userId!,
        dueDate: new Date(data.dueDate),
      },
      include: { subject: true },
    });
    res.status(201).json({ assignment });
  } catch (err) {
    next(err);
  }
}

export async function updateAssignmentStatus(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.assignment.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Assignment not found', 404);

    const { status } = z
      .object({ status: z.enum(['PENDING', 'IN_PROGRESS', 'SUBMITTED']) })
      .parse(req.body);

    const assignment = await prisma.assignment.update({
      where: { id },
      data: { status },
      include: { subject: true },
    });
    res.json({ assignment });
  } catch (err) {
    next(err);
  }
}

export async function deleteAssignment(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.assignment.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Assignment not found', 404);
    await prisma.assignment.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}

export async function createExam(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const data = z
      .object({
        subjectId: z.string().optional().nullable(),
        title: z.string().min(1).max(160),
        examDate: z.string(),
        room: z.string().optional().nullable(),
        syllabus: z.string().optional().nullable(),
        notes: z.string().optional().nullable(),
      })
      .parse(req.body);

    const exam = await prisma.exam.create({
      data: { ...data, userId: req.userId!, examDate: new Date(data.examDate) },
      include: { subject: true },
    });
    res.status(201).json({ exam });
  } catch (err) {
    next(err);
  }
}

export async function deleteExam(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.exam.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Exam not found', 404);
    await prisma.exam.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}

export async function logStudySession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        subjectId: z.string().optional().nullable(),
        mode: z.enum(['POMODORO', 'DEEP_WORK', 'REVISION']).default('POMODORO'),
        durationMins: z.number().int().min(1).max(600),
        notes: z.string().optional().nullable(),
      })
      .parse(req.body);

    const session = await prisma.studySession.create({
      data: { ...data, userId: req.userId! },
      include: { subject: true },
    });

    await awardActivityPoints({
      userId: req.userId!,
      activityKey: `study:${session.id}`,
      points: 20,
      coins: 8,
      achievementCode: 'STUDY_PRO',
    });

    res.status(201).json({ session });
  } catch (err) {
    next(err);
  }
}
