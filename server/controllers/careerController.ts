import type { Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { awardActivityPoints } from '../services/rewardService.js';

export async function getCareerOverview(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const [dsaProblems, skills, projects, applications, interviewQuestions] = await Promise.all([
      prisma.dSAProblem.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }),
      prisma.skill.findMany({ where: { userId }, orderBy: { proficiency: 'desc' } }),
      prisma.project.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }),
      prisma.jobApplication.findMany({ where: { userId }, orderBy: { appliedAt: 'desc' } }),
      prisma.interviewQuestion.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }),
    ]);
    res.json({ dsaProblems, skills, projects, applications, interviewQuestions });
  } catch (err) {
    next(err);
  }
}

export async function createDSAProblem(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        title: z.string().min(1).max(160),
        topic: z.string().min(1),
        difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).default('MEDIUM'),
        platform: z.string().optional().nullable(),
        problemUrl: z.string().optional().nullable(),
        status: z.enum(['TODO', 'ATTEMPTED', 'SOLVED', 'REVISE']).default('TODO'),
        notes: z.string().optional().nullable(),
      })
      .parse(req.body);

    const problem = await prisma.dSAProblem.create({
      data: {
        ...data,
        userId: req.userId!,
        solvedAt: data.status === 'SOLVED' ? new Date() : null,
      },
    });
    res.status(201).json({ problem });
  } catch (err) {
    next(err);
  }
}

export async function updateDSAProblem(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.dSAProblem.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('DSA problem not found', 404);

    const data = z
      .object({
        status: z.enum(['TODO', 'ATTEMPTED', 'SOLVED', 'REVISE']).optional(),
        notes: z.string().optional().nullable(),
      })
      .parse(req.body);

    const problem = await prisma.dSAProblem.update({
      where: { id },
      data: {
        ...data,
        ...(data.status === 'SOLVED' && !existing.solvedAt ? { solvedAt: new Date() } : {}),
      },
    });

    if (existing.status !== 'SOLVED' && problem.status === 'SOLVED') {
      await awardActivityPoints({
        userId: req.userId!,
        activityKey: `dsa:${id}`,
        points: 15,
        coins: 6,
      });
    }

    res.json({ problem });
  } catch (err) {
    next(err);
  }
}

export async function deleteDSAProblem(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.dSAProblem.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('DSA problem not found', 404);
    await prisma.dSAProblem.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}

export async function createSkill(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const data = z
      .object({
        name: z.string().min(1).max(100),
        category: z.string().default('FRONTEND'),
        proficiency: z.number().int().min(0).max(100).default(50),
        targetLevel: z.number().int().min(0).max(100).default(90),
        status: z.string().default('LEARNING'),
        resourceUrl: z.string().optional().nullable(),
      })
      .parse(req.body);

    const skill = await prisma.skill.create({ data: { ...data, userId: req.userId! } });
    res.status(201).json({ skill });
  } catch (err) {
    next(err);
  }
}

export async function updateSkill(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.skill.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Skill not found', 404);

    const data = z
      .object({
        proficiency: z.number().int().min(0).max(100).optional(),
        status: z.string().optional(),
      })
      .parse(req.body);

    const skill = await prisma.skill.update({ where: { id }, data });
    res.json({ skill });
  } catch (err) {
    next(err);
  }
}

export async function deleteSkill(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.skill.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Skill not found', 404);
    await prisma.skill.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}

export async function createProject(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const data = z
      .object({
        title: z.string().min(1).max(140),
        description: z.string().optional().nullable(),
        techStack: z.string().optional().nullable(),
        githubUrl: z.string().optional().nullable(),
        liveUrl: z.string().optional().nullable(),
        status: z.enum(['IDEA', 'IN_PROGRESS', 'COMPLETED']).default('IN_PROGRESS'),
      })
      .parse(req.body);

    const project = await prisma.project.create({ data: { ...data, userId: req.userId! } });
    res.status(201).json({ project });
  } catch (err) {
    next(err);
  }
}

export async function deleteProject(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.project.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Project not found', 404);
    await prisma.project.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}

export async function createJobApplication(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        company: z.string().min(1).max(120),
        position: z.string().min(1).max(120),
        location: z.string().optional().nullable(),
        salary: z.string().optional().nullable(),
        deadline: z.string().optional().nullable(),
        status: z
          .enum(['APPLIED', 'ASSESSMENT', 'INTERVIEW', 'SELECTED', 'REJECTED'])
          .default('APPLIED'),
        interviewDate: z.string().optional().nullable(),
        jobUrl: z.string().optional().nullable(),
        notes: z.string().optional().nullable(),
      })
      .parse(req.body);

    const application = await prisma.jobApplication.create({
      data: {
        ...data,
        userId: req.userId!,
        deadline: data.deadline ? new Date(data.deadline) : null,
        interviewDate: data.interviewDate ? new Date(data.interviewDate) : null,
      },
    });
    res.status(201).json({ application });
  } catch (err) {
    next(err);
  }
}

export async function updateJobApplication(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.jobApplication.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Application not found', 404);

    const data = z
      .object({
        status: z.enum(['APPLIED', 'ASSESSMENT', 'INTERVIEW', 'SELECTED', 'REJECTED']).optional(),
        interviewDate: z.string().optional().nullable(),
        notes: z.string().optional().nullable(),
      })
      .parse(req.body);

    const application = await prisma.jobApplication.update({
      where: { id },
      data: {
        ...data,
        ...(data.interviewDate !== undefined
          ? { interviewDate: data.interviewDate ? new Date(data.interviewDate) : null }
          : {}),
      },
    });
    res.json({ application });
  } catch (err) {
    next(err);
  }
}

export async function deleteJobApplication(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.jobApplication.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Application not found', 404);
    await prisma.jobApplication.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}

export async function createInterviewQuestion(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        type: z.enum(['TECHNICAL', 'HR', 'SYSTEM_DESIGN', 'MOCK']).default('TECHNICAL'),
        question: z.string().min(1).max(400),
        answer: z.string().optional().nullable(),
        feedback: z.string().optional().nullable(),
      })
      .parse(req.body);

    const item = await prisma.interviewQuestion.create({
      data: { ...data, userId: req.userId! },
    });
    res.status(201).json({ question: item });
  } catch (err) {
    next(err);
  }
}

export async function toggleInterviewQuestion(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.interviewQuestion.findFirst({
      where: { id, userId: req.userId! },
    });
    if (!existing) throw new AppError('Question not found', 404);

    const updated = await prisma.interviewQuestion.update({
      where: { id },
      data: { isMastered: !existing.isMastered },
    });
    res.json({ question: updated });
  } catch (err) {
    next(err);
  }
}
