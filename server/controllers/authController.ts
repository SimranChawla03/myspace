import type { Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';

const registerSchema = z.object({
  fullName: z.string().min(2, 'Please enter your full name').max(100),
  email: z.string().email('Please enter a valid email address').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

function signToken(userId: string) {
  return jwt.sign({ userId }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

function sanitizeUser(user: {
  id: string;
  email: string;
  fullName: string;
  profile?: unknown;
  settings?: unknown;
}) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    profile: user.profile ?? null,
    settings: user.settings ?? null,
  };
}

export async function register(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      throw new AppError('An account with this email already exists.', 409);
    }

    const passwordHash = await bcrypt.hash(data.password, 12);

    const user = await prisma.user.create({
      data: {
        email: data.email,
        fullName: data.fullName,
        passwordHash,
        profile: {
          create: {
            displayName: data.fullName.split(' ')[0],
          },
        },
        settings: {
          create: {
            dashboardWidgetOrder: [
              'stats',
              'daily-progress',
              'todays-tasks',
              'carry-forward',
              'daily-schedule',
              'habit-garden',
              'wellness-water',
              'yesterday-recap',
              'productivity-chart',
              'goal-progress',
            ],
          },
        },
        rewardProfile: {
          create: {
            points: 20,
            coins: 10,
            level: 1,
            unlockedThemes: ['baby-pink'],
            gardenDecorations: ['pink-bow'],
            awardedKeys: ['welcome-bonus'],
          },
        },
        taskCategories: {
          create: [
            { name: 'Personal', color: '#D94F89', icon: 'heart' },
            { name: 'Study', color: '#E98BB1', icon: 'book-open' },
            { name: 'Fitness', color: '#F06292', icon: 'sparkles' },
            { name: 'Career', color: '#BA68C8', icon: 'briefcase' },
          ],
        },
        notifications: {
          create: {
            type: 'SYSTEM',
            title: 'Welcome to MySpace ୨୧',
            message: 'Your little world is ready. Start by adding a task, habit, or dream goal!',
            link: '/dashboard',
          },
        },
      },
      include: {
        profile: true,
        settings: true,
      },
    });

    const token = signToken(user.id);
    res.status(201).json({
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const data = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { email: data.email },
      include: { profile: true, settings: true },
    });

    if (!user) {
      throw new AppError('Invalid email or password.', 401);
    }

    const valid = await bcrypt.compare(data.password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password.', 401);
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = signToken(user.id);
    res.json({
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      include: { profile: true, settings: true },
    });
    if (!user) throw new AppError('User not found', 404);
    res.json({ user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const { email } = z.object({ email: z.string().email().toLowerCase() }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });

    let devResetToken: string | undefined;
    if (user) {
      const token = crypto.randomBytes(24).toString('hex');
      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          token,
          expiresAt: new Date(Date.now() + 1000 * 60 * 30),
        },
      });
      if (env.nodeEnv !== 'production') {
        devResetToken = token;
      }
    }

    res.json({
      message: 'If an account exists with this email, a reset link has been generated.',
      ...(devResetToken ? { devResetToken } : {}),
    });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const { token, newPassword } = z
      .object({
        token: z.string().min(10),
        newPassword: z.string().min(8),
      })
      .parse(req.body);

    const record = await prisma.passwordResetToken.findUnique({ where: { token } });
    if (!record || record.used || record.expiresAt < new Date()) {
      throw new AppError('Reset token is invalid or expired.', 400);
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await prisma.$transaction([
      prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
      prisma.passwordResetToken.update({ where: { id: record.id }, data: { used: true } }),
    ]);

    res.json({ message: 'Password updated successfully. You can now sign in.' });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const schema = z.object({
      fullName: z.string().min(2).max(100).optional(),
      displayName: z.string().max(60).optional().nullable(),
      avatarUrl: z.string().optional().nullable(),
      bio: z.string().max(400).optional().nullable(),
      dailyQuote: z.string().max(240).optional().nullable(),
      dailyAffirmation: z.string().max(240).optional().nullable(),
      university: z.string().max(120).optional().nullable(),
      major: z.string().max(120).optional().nullable(),
      targetRole: z.string().max(120).optional().nullable(),
      waterGoalMl: z.number().int().min(500).max(6000).optional(),
      studyGoalHours: z.number().min(0.5).max(16).optional(),
      fitnessGoalMins: z.number().int().min(10).max(240).optional(),
    });
    const data = schema.parse(req.body);
    const { fullName, ...profileFields } = data;

    if (fullName) {
      await prisma.user.update({ where: { id: req.userId }, data: { fullName } });
    }

    const profile = await prisma.userProfile.upsert({
      where: { userId: req.userId! },
      update: profileFields,
      create: { userId: req.userId!, ...profileFields },
    });

    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      include: { profile: true, settings: true },
    });

    res.json({ user: sanitizeUser(user!), profile });
  } catch (err) {
    next(err);
  }
}

export async function updateSettings(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const schema = z.object({
      theme: z.string().optional(),
      accentColor: z.string().optional(),
      fontFamily: z.string().optional(),
      cardLayout: z.string().optional(),
      reducedMotion: z.boolean().optional(),
      animationsEnabled: z.boolean().optional(),
      pushNotifications: z.boolean().optional(),
      emailReminders: z.boolean().optional(),
      quietHoursStart: z.string().optional().nullable(),
      quietHoursEnd: z.string().optional().nullable(),
      dateFormat: z.string().optional(),
      timeFormat: z.string().optional(),
      measurementUnit: z.string().optional(),
      weekStartsOn: z.number().int().min(0).max(6).optional(),
      dashboardWidgetOrder: z.array(z.string()).optional(),
      hiddenDashboardWidgets: z.array(z.string()).optional(),
    });
    const data = schema.parse(req.body);

    const settings = await prisma.userSettings.upsert({
      where: { userId: req.userId! },
      update: data,
      create: { userId: req.userId!, ...data },
    });

    res.json({ settings });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const { currentPassword, newPassword } = z
      .object({
        currentPassword: z.string().min(1),
        newPassword: z.string().min(8),
      })
      .parse(req.body);

    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) throw new AppError('User not found', 404);

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) throw new AppError('Current password is incorrect.', 400);

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });

    res.json({ message: 'Password changed successfully.' });
  } catch (err) {
    next(err);
  }
}

export async function exportUserData(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const userId = req.userId!;
    const [tasks, events, habits, goals, journalEntries, expenses, trips] = await Promise.all([
      prisma.task.findMany({ where: { userId }, include: { subtasks: true } }),
      prisma.event.findMany({ where: { userId } }),
      prisma.habit.findMany({ where: { userId }, include: { logs: true } }),
      prisma.goal.findMany({ where: { userId }, include: { milestones: true } }),
      prisma.journalEntry.findMany({ where: { userId } }),
      prisma.expense.findMany({ where: { userId } }),
      prisma.trip.findMany({ where: { userId } }),
    ]);

    res.json({
      exportedAt: new Date().toISOString(),
      tasks,
      events,
      habits,
      goals,
      journalEntries,
      expenses,
      trips,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteAccount(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    await prisma.user.delete({ where: { id: req.userId! } });
    res.json({ message: 'Your MySpace account and all associated data have been deleted.' });
  } catch (err) {
    next(err);
  }
}
