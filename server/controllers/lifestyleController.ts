import type { Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { awardActivityPoints, ensureDefaultAchievements } from '../services/rewardService.js';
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

// ==========================================
// COMMUNICATION
// ==========================================
export async function getCommunicationOverview(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const [speakingLogs, vocabularies] = await Promise.all([
      prisma.speakingLog.findMany({ where: { userId }, orderBy: { practicedAt: 'desc' }, take: 30 }),
      prisma.vocabulary.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }),
    ]);
    res.json({ speakingLogs, vocabularies });
  } catch (err) {
    next(err);
  }
}

export async function createSpeakingLog(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        topic: z.string().min(1).max(200),
        practiceType: z.string().default('SPEAKING'),
        prepSeconds: z.number().int().min(0).default(60),
        speakingSeconds: z.number().int().min(5).default(120),
        confidenceRating: z.number().int().min(1).max(5).default(4),
        audioUrl: z.string().optional().nullable(),
        mistakes: z.string().optional().nullable(),
        notes: z.string().optional().nullable(),
      })
      .parse(req.body);

    const log = await prisma.speakingLog.create({
      data: { ...data, userId: req.userId! },
    });

    await awardActivityPoints({
      userId: req.userId!,
      activityKey: `speaking:${log.id}`,
      points: 15,
      coins: 6,
    });

    res.status(201).json({ log });
  } catch (err) {
    next(err);
  }
}

export async function createVocabulary(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        word: z.string().min(1).max(80),
        meaning: z.string().min(1).max(300),
        example: z.string().optional().nullable(),
        synonyms: z.string().optional().nullable(),
        isWordOfDay: z.boolean().optional(),
      })
      .parse(req.body);

    const vocab = await prisma.vocabulary.create({
      data: { ...data, userId: req.userId! },
    });
    res.status(201).json({ vocab });
  } catch (err) {
    next(err);
  }
}

export async function toggleVocabularyMastered(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.vocabulary.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Word not found', 404);
    const vocab = await prisma.vocabulary.update({
      where: { id },
      data: { isMastered: !existing.isMastered },
    });
    res.json({ vocab });
  } catch (err) {
    next(err);
  }
}

// ==========================================
// SELF-CARE
// ==========================================
export async function getSelfCareOverview(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const [routines, products, wellnessLogs] = await Promise.all([
      prisma.selfCareRoutine.findMany({ where: { userId }, orderBy: { position: 'asc' } }),
      prisma.skincareProduct.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } }),
      prisma.wellnessLog.findMany({ where: { userId }, orderBy: { logDate: 'desc' }, take: 30 }),
    ]);
    res.json({ routines, products, wellnessLogs });
  } catch (err) {
    next(err);
  }
}

export async function createSelfCareRoutine(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        period: z.enum(['MORNING', 'NIGHT', 'WEEKLY']).default('MORNING'),
        stepTitle: z.string().min(1).max(120),
        category: z.string().default('SKINCARE'),
      })
      .parse(req.body);
    const routine = await prisma.selfCareRoutine.create({
      data: { ...data, userId: req.userId! },
    });
    res.status(201).json({ routine });
  } catch (err) {
    next(err);
  }
}

export async function toggleSelfCareRoutine(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.selfCareRoutine.findFirst({
      where: { id, userId: req.userId! },
    });
    if (!existing) throw new AppError('Routine step not found', 404);
    const routine = await prisma.selfCareRoutine.update({
      where: { id },
      data: { isCompleted: !existing.isCompleted },
    });
    res.json({ routine });
  } catch (err) {
    next(err);
  }
}

export async function createSkincareProduct(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        name: z.string().min(1).max(120),
        brand: z.string().optional().nullable(),
        category: z.string().default('SKINCARE'),
        routineTime: z.string().default('BOTH'),
        inStock: z.boolean().default(true),
        onShoppingList: z.boolean().default(false),
        notes: z.string().optional().nullable(),
      })
      .parse(req.body);
    const product = await prisma.skincareProduct.create({
      data: { ...data, userId: req.userId! },
    });
    res.status(201).json({ product });
  } catch (err) {
    next(err);
  }
}

export async function toggleSkincareProductStock(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.skincareProduct.findFirst({
      where: { id, userId: req.userId! },
    });
    if (!existing) throw new AppError('Product not found', 404);
    const product = await prisma.skincareProduct.update({
      where: { id },
      data: { inStock: !existing.inStock, onShoppingList: existing.inStock },
    });
    res.json({ product });
  } catch (err) {
    next(err);
  }
}

export async function upsertWellnessLog(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        logDate: z.string().optional(),
        mood: z.string().default('HAPPY'),
        energy: z.number().int().min(1).max(5).default(4),
        sleepTime: z.string().optional().nullable(),
        wakeTime: z.string().optional().nullable(),
        affirmation: z.string().optional().nullable(),
        cycleDay: z.number().int().optional().nullable(),
        cycleNote: z.string().optional().nullable(),
      })
      .parse(req.body);
    const profile = await prisma.userProfile.findUnique({
      where: { userId: req.userId! },
      select: { timezone: true },
    });
    const logDate = normalizeDay(data.logDate, profile?.timezone || DEFAULT_TIMEZONE);
    const { logDate: _ignored, ...rest } = data;
    const log = await prisma.wellnessLog.upsert({
      where: { userId_logDate: { userId: req.userId!, logDate } },
      update: rest,
      create: { ...rest, userId: req.userId!, logDate },
    });
    res.json({ log });
  } catch (err) {
    next(err);
  }
}

// ==========================================
// VISION BOARD
// ==========================================
export async function listVisionBoard(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const items = await prisma.visionBoardItem.findMany({
      where: { userId: req.userId! },
      orderBy: [{ position: 'asc' }, { createdAt: 'desc' }],
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
}

export async function createVisionBoardItem(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        type: z.enum(['IMAGE', 'TEXT_CARD', 'STICKER']).default('IMAGE'),
        category: z.string().default('LIFESTYLE'),
        title: z.string().optional().nullable(),
        caption: z.string().optional().nullable(),
        imageUrl: z.string().optional().nullable(),
        bgColor: z.string().default('#FCE4ED'),
        sticker: z.string().optional().nullable(),
        width: z.number().int().min(1).max(2).default(1),
        height: z.number().int().min(1).max(2).default(1),
      })
      .parse(req.body);

    const item = await prisma.visionBoardItem.create({
      data: { ...data, userId: req.userId! },
    });
    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
}

export async function updateVisionBoardItem(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.visionBoardItem.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Vision board item not found', 404);
    const data = z
      .object({
        title: z.string().optional().nullable(),
        caption: z.string().optional().nullable(),
        bgColor: z.string().optional(),
        width: z.number().int().min(1).max(2).optional(),
        height: z.number().int().min(1).max(2).optional(),
        position: z.number().int().optional(),
      })
      .parse(req.body);
    const item = await prisma.visionBoardItem.update({ where: { id }, data });
    res.json({ item });
  } catch (err) {
    next(err);
  }
}

export async function deleteVisionBoardItem(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.visionBoardItem.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Item not found', 404);
    await prisma.visionBoardItem.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}

// ==========================================
// JOURNAL
// ==========================================
export async function listJournalEntries(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const entries = await prisma.journalEntry.findMany({
      where: { userId: req.userId! },
      orderBy: { entryDate: 'desc' },
    });
    res.json({ entries });
  } catch (err) {
    next(err);
  }
}

export async function createJournalEntry(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        title: z.string().min(1).max(180),
        content: z.string().min(1),
        entryType: z.string().default('DAILY'),
        mood: z.string().default('PEACEFUL'),
        tags: z.array(z.string()).optional(),
        imageUrl: z.string().optional().nullable(),
        isFavorite: z.boolean().optional(),
        isPrivate: z.boolean().optional(),
        entryDate: z.string().optional(),
      })
      .parse(req.body);

    const entry = await prisma.journalEntry.create({
      data: {
        ...data,
        userId: req.userId!,
        tags: data.tags ?? [],
        entryDate: data.entryDate ? new Date(data.entryDate) : new Date(),
      },
    });

    await awardActivityPoints({
      userId: req.userId!,
      activityKey: `journal:${entry.id}`,
      points: 15,
      coins: 5,
      achievementCode: 'JOURNAL_HEART',
    });

    res.status(201).json({ entry });
  } catch (err) {
    next(err);
  }
}

export async function toggleJournalFavorite(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.journalEntry.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Journal entry not found', 404);
    const entry = await prisma.journalEntry.update({
      where: { id },
      data: { isFavorite: !existing.isFavorite },
    });
    res.json({ entry });
  } catch (err) {
    next(err);
  }
}

export async function deleteJournalEntry(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.journalEntry.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Journal entry not found', 404);
    await prisma.journalEntry.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}

// ==========================================
// FINANCE
// ==========================================
export async function getFinanceOverview(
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
    const localKey = getLocalDateKey(new Date(), profile?.timezone || DEFAULT_TIMEZONE);
    const currentYear = Number(localKey.slice(0, 4));
    const currentMonth = Number(localKey.slice(5, 7));
    const [transactions, budgets, savingsGoals] = await Promise.all([
      prisma.expense.findMany({ where: { userId }, orderBy: { txDate: 'desc' } }),
      prisma.budget.findMany({
        where: { userId, month: currentMonth, year: currentYear },
      }),
      prisma.savingsGoal.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
    ]);

    res.json({ transactions, budgets, savingsGoals });
  } catch (err) {
    next(err);
  }
}

export async function createExpense(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const data = z
      .object({
        type: z.enum(['EXPENSE', 'INCOME']).default('EXPENSE'),
        title: z.string().min(1).max(140),
        amount: z.number().positive('Amount must be positive'),
        category: z.string().default('LIFESTYLE'),
        txDate: z.string().optional(),
        paymentMode: z.string().optional().nullable(),
        notes: z.string().optional().nullable(),
      })
      .parse(req.body);

    const tx = await prisma.expense.create({
      data: {
        ...data,
        userId: req.userId!,
        txDate: data.txDate ? new Date(data.txDate) : new Date(),
      },
    });
    res.status(201).json({ transaction: tx });
  } catch (err) {
    next(err);
  }
}

export async function deleteExpense(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.expense.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Transaction not found', 404);
    await prisma.expense.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}

export async function upsertBudget(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const now = new Date();
    const data = z
      .object({
        category: z.string().min(1),
        monthlyLimit: z.number().positive(),
        month: z.number().int().min(1).max(12).default(now.getMonth() + 1),
        year: z.number().int().default(now.getFullYear()),
      })
      .parse(req.body);

    const budget = await prisma.budget.upsert({
      where: {
        userId_category_month_year: {
          userId: req.userId!,
          category: data.category,
          month: data.month,
          year: data.year,
        },
      },
      update: { monthlyLimit: data.monthlyLimit },
      create: { ...data, userId: req.userId! },
    });
    res.json({ budget });
  } catch (err) {
    next(err);
  }
}

export async function createSavingsGoal(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        title: z.string().min(1).max(120),
        targetAmount: z.number().positive(),
        currentAmount: z.number().min(0).default(0),
        deadline: z.string().optional().nullable(),
      })
      .parse(req.body);

    const goal = await prisma.savingsGoal.create({
      data: {
        ...data,
        userId: req.userId!,
        deadline: data.deadline ? new Date(data.deadline) : null,
      },
    });
    res.status(201).json({ savingsGoal: goal });
  } catch (err) {
    next(err);
  }
}

export async function contributeSavingsGoal(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.savingsGoal.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Savings goal not found', 404);
    const { amount } = z.object({ amount: z.number().positive() }).parse(req.body);

    const savingsGoal = await prisma.savingsGoal.update({
      where: { id },
      data: { currentAmount: existing.currentAmount + amount },
    });
    res.json({ savingsGoal });
  } catch (err) {
    next(err);
  }
}

export async function exportFinanceCsv(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const transactions = await prisma.expense.findMany({
      where: { userId: req.userId! },
      orderBy: { txDate: 'desc' },
    });

    const header = 'Date,Type,Title,Category,Amount,PaymentMode\n';
    const rows = transactions
      .map((t) =>
        [
          t.txDate.toISOString().slice(0, 10),
          t.type,
          `"${t.title.replace(/"/g, '""')}"`,
          t.category,
          t.amount,
          t.paymentMode || '',
        ].join(','),
      )
      .join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="myspace-finance.csv"');
    res.send(header + rows);
  } catch (err) {
    next(err);
  }
}

// ==========================================
// TRAVEL, ENTERTAINMENT, WISHLIST
// ==========================================
export async function listTrips(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const trips = await prisma.trip.findMany({
      where: { userId: req.userId! },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ trips });
  } catch (err) {
    next(err);
  }
}

export async function createTrip(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const data = z
      .object({
        destination: z.string().min(1).max(140),
        country: z.string().min(1).max(100),
        city: z.string().optional().nullable(),
        status: z.enum(['BUCKET_LIST', 'UPCOMING', 'VISITED']).default('BUCKET_LIST'),
        startDate: z.string().optional().nullable(),
        endDate: z.string().optional().nullable(),
        flightInfo: z.string().optional().nullable(),
        hotelInfo: z.string().optional().nullable(),
        budget: z.number().optional().nullable(),
        packingList: z.array(z.object({ item: z.string(), packed: z.boolean() })).optional(),
        itinerary: z.array(z.object({ day: z.string(), activities: z.string() })).optional(),
        notes: z.string().optional().nullable(),
      })
      .parse(req.body);

    const trip = await prisma.trip.create({
      data: {
        ...data,
        userId: req.userId!,
        startDate: data.startDate ? new Date(data.startDate) : null,
        endDate: data.endDate ? new Date(data.endDate) : null,
      },
    });
    res.status(201).json({ trip });
  } catch (err) {
    next(err);
  }
}

export async function updateTrip(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.trip.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Trip not found', 404);
    const data = z
      .object({
        status: z.enum(['BUCKET_LIST', 'UPCOMING', 'VISITED']).optional(),
        packingList: z.array(z.object({ item: z.string(), packed: z.boolean() })).optional(),
        spent: z.number().optional(),
        notes: z.string().optional().nullable(),
      })
      .parse(req.body);
    const trip = await prisma.trip.update({ where: { id }, data });
    res.json({ trip });
  } catch (err) {
    next(err);
  }
}

export async function deleteTrip(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.trip.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Trip not found', 404);
    await prisma.trip.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}

export async function listEntertainment(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const items = await prisma.entertainmentItem.findMany({
      where: { userId: req.userId! },
      orderBy: { updatedAt: 'desc' },
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
}

export async function createEntertainment(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        mediaType: z.enum(['MOVIE', 'SERIES', 'BOOK', 'PLAYLIST']).default('MOVIE'),
        title: z.string().min(1).max(160),
        creator: z.string().optional().nullable(),
        status: z
          .enum(['WANT_TO_WATCH', 'WATCHING', 'COMPLETED', 'DROPPED'])
          .default('WANT_TO_WATCH'),
        progress: z.number().int().min(0).default(0),
        totalUnits: z.number().int().optional().nullable(),
        rating: z.number().int().min(1).max(5).optional().nullable(),
        isFavorite: z.boolean().optional(),
        externalLink: z.string().optional().nullable(),
        notes: z.string().optional().nullable(),
      })
      .parse(req.body);

    const item = await prisma.entertainmentItem.create({
      data: { ...data, userId: req.userId! },
    });
    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
}

export async function updateEntertainment(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.entertainmentItem.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Media item not found', 404);
    const data = z
      .object({
        status: z.enum(['WANT_TO_WATCH', 'WATCHING', 'COMPLETED', 'DROPPED']).optional(),
        progress: z.number().int().min(0).optional(),
        rating: z.number().int().min(1).max(5).optional().nullable(),
        isFavorite: z.boolean().optional(),
      })
      .parse(req.body);
    const item = await prisma.entertainmentItem.update({ where: { id }, data });
    res.json({ item });
  } catch (err) {
    next(err);
  }
}

export async function deleteEntertainment(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.entertainmentItem.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Media item not found', 404);
    await prisma.entertainmentItem.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}

export async function listWishlist(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const items = await prisma.wishlistItem.findMany({
      where: { userId: req.userId! },
      orderBy: [{ isPurchased: 'asc' }, { createdAt: 'desc' }],
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
}

export async function createWishlistItem(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        title: z.string().min(1).max(160),
        category: z.string().default('CLOTHES'),
        price: z.number().optional().nullable(),
        priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('MEDIUM'),
        productUrl: z.string().optional().nullable(),
        imageUrl: z.string().optional().nullable(),
        notes: z.string().optional().nullable(),
      })
      .parse(req.body);

    const item = await prisma.wishlistItem.create({
      data: { ...data, userId: req.userId! },
    });
    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
}

export async function toggleWishlistPurchased(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.wishlistItem.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Wishlist item not found', 404);
    const nextPurchased = !existing.isPurchased;
    const item = await prisma.wishlistItem.update({
      where: { id },
      data: {
        isPurchased: nextPurchased,
        purchasedAt: nextPurchased ? new Date() : null,
      },
    });
    res.json({ item });
  } catch (err) {
    next(err);
  }
}

export async function deleteWishlistItem(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.wishlistItem.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Wishlist item not found', 404);
    await prisma.wishlistItem.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}

// ==========================================
// REWARDS & NOTIFICATIONS
// ==========================================
export async function getRewardsOverview(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    await ensureDefaultAchievements();
    const userId = req.userId!;
    const [rewardProfile, allAchievements, userAchievements] = await Promise.all([
      prisma.rewardProfile.upsert({
        where: { userId },
        update: {},
        create: {
          userId,
          points: 0,
          coins: 0,
          level: 1,
          unlockedThemes: ['baby-pink'],
          gardenDecorations: ['pink-bow'],
          awardedKeys: [],
        },
      }),
      prisma.achievement.findMany({ orderBy: { points: 'asc' } }),
      prisma.userAchievement.findMany({
        where: { userId },
        include: { achievement: true },
      }),
    ]);

    res.json({ rewardProfile, allAchievements, userAchievements });
  } catch (err) {
    next(err);
  }
}

export async function unlockRewardItem(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const { itemType, itemId, cost } = z
      .object({
        itemType: z.enum(['theme', 'decoration']),
        itemId: z.string().min(1),
        cost: z.number().int().min(1),
      })
      .parse(req.body);

    const profile = await prisma.rewardProfile.findUnique({ where: { userId: req.userId! } });
    if (!profile) throw new AppError('Reward profile not found', 404);
    if (profile.coins < cost) {
      throw new AppError('Not enough virtual coins yet! Keep completing habits and tasks.', 400);
    }

    const currentThemes = Array.isArray(profile.unlockedThemes)
      ? (profile.unlockedThemes as string[])
      : ['baby-pink'];
    const currentDecor = Array.isArray(profile.gardenDecorations)
      ? (profile.gardenDecorations as string[])
      : ['pink-bow'];

    if (itemType === 'theme' && currentThemes.includes(itemId)) {
      throw new AppError('Theme already unlocked', 400);
    }
    if (itemType === 'decoration' && currentDecor.includes(itemId)) {
      throw new AppError('Decoration already unlocked', 400);
    }

    const updated = await prisma.rewardProfile.update({
      where: { userId: req.userId! },
      data: {
        coins: profile.coins - cost,
        unlockedThemes: itemType === 'theme' ? [...currentThemes, itemId] : currentThemes,
        gardenDecorations: itemType === 'decoration' ? [...currentDecor, itemId] : currentDecor,
      },
    });

    res.json({ rewardProfile: updated });
  } catch (err) {
    next(err);
  }
}

export async function listNotifications(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const [notifications, reminders] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: req.userId! },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      prisma.reminder.findMany({
        where: { userId: req.userId! },
        orderBy: { remindAt: 'asc' },
      }),
    ]);
    res.json({ notifications, reminders });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    if (id === 'all') {
      await prisma.notification.updateMany({
        where: { userId: req.userId!, isRead: false },
        data: { isRead: true },
      });
      res.json({ updated: true });
      return;
    }

    const existing = await prisma.notification.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Notification not found', 404);
    const notification = await prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
    res.json({ notification });
  } catch (err) {
    next(err);
  }
}

export async function deleteNotification(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = String(req.params.id);
    const existing = await prisma.notification.findFirst({ where: { id, userId: req.userId! } });
    if (!existing) throw new AppError('Notification not found', 404);
    await prisma.notification.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}

export async function createReminder(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = z
      .object({
        title: z.string().min(1).max(160),
        type: z.string().default('TASK'),
        remindAt: z.string(),
      })
      .parse(req.body);
    const reminder = await prisma.reminder.create({
      data: {
        ...data,
        userId: req.userId!,
        remindAt: new Date(data.remindAt),
      },
    });
    res.status(201).json({ reminder });
  } catch (err) {
    next(err);
  }
}
