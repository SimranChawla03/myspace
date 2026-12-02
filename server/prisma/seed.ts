import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma.js';
import { ensureDefaultAchievements } from '../services/rewardService.js';
import {
  DEFAULT_TIMEZONE,
  dateKeyToDueDate,
  dateKeyToUTCDate,
  getDayBoundsInTimezone,
  getLocalDateKey,
  shiftDateKey,
} from '../utils/dateTime.js';
import { computeAndSaveDailySummary } from '../services/dailySummaryService.js';

async function seed() {
  console.log('✿ Seeding MySpace ୨୧ demo workspace...');
  await ensureDefaultAchievements();

  const demoEmail = 'aria@myspace.app';
  const existing = await prisma.user.findUnique({ where: { email: demoEmail } });
  if (existing) {
    console.log('୨୧ Demo user already exists:', demoEmail);
    return;
  }

  const passwordHash = await bcrypt.hash('MySpace2026!', 12);
  const now = new Date();
  const todayKey = getLocalDateKey(now, DEFAULT_TIMEZONE);
  const yesterdayKey = shiftDateKey(todayKey, -1);
  const { start: yStart } = getDayBoundsInTimezone(yesterdayKey, DEFAULT_TIMEZONE);
  const todayDue = dateKeyToDueDate(todayKey, DEFAULT_TIMEZONE);
  const yesterdayDue = dateKeyToDueDate(yesterdayKey, DEFAULT_TIMEZONE);
  const yesterdayLogUTC = dateKeyToUTCDate(yesterdayKey);

  const user = await prisma.user.create({
    data: {
      email: demoEmail,
      fullName: 'Aria Kapoor',
      passwordHash,
      profile: {
        create: {
          displayName: 'Aria',
          bio: 'CS undergrad, pilates enthusiast, building soft disciplined habits every day ୨୧',
          dailyQuote: 'She designed a life she didn’t need a vacation from.',
          dailyAffirmation: 'I move forward with grace, clarity, and gentle discipline.',
          university: 'National Institute of Design & Tech',
          major: 'Computer Science',
          targetRole: 'Full-Stack Software Engineer',
          timezone: DEFAULT_TIMEZONE,
        },
      },
      settings: { create: {} },
      rewardProfile: {
        create: {
          points: 210,
          coins: 85,
          level: 2,
          unlockedThemes: ['baby-pink', 'strawberry-milk'],
          gardenDecorations: ['pink-bow', 'butterfly'],
          awardedKeys: ['seed-init'],
        },
      },
    },
  });

  const catPersonal = await prisma.taskCategory.create({
    data: { userId: user.id, name: 'Personal', color: '#D94F89', icon: 'heart' },
  });
  const catStudy = await prisma.taskCategory.create({
    data: { userId: user.id, name: 'Study', color: '#E98BB1', icon: 'book-open' },
  });
  const catCareer = await prisma.taskCategory.create({
    data: { userId: user.id, name: 'Career', color: '#BA68C8', icon: 'briefcase' },
  });

  // Yesterday's 5 tasks: 3 completed, 2 unfinished (demonstrates Yesterday's Recap + Carry Forward)
  await prisma.task.createMany({
    data: [
      {
        userId: user.id,
        categoryId: catStudy.id,
        title: 'Complete assignment',
        priority: 'HIGH',
        status: 'COMPLETED',
        dueDate: yesterdayDue,
        scheduledDate: yesterdayKey,
        originalDueDate: yesterdayDue,
        originalScheduledDate: yesterdayKey,
        completedAt: new Date(yStart.getTime() + 11 * 3600000),
      },
      {
        userId: user.id,
        categoryId: catCareer.id,
        title: 'Practice Java DSA',
        priority: 'HIGH',
        status: 'COMPLETED',
        dueDate: yesterdayDue,
        scheduledDate: yesterdayKey,
        originalDueDate: yesterdayDue,
        originalScheduledDate: yesterdayKey,
        completedAt: new Date(yStart.getTime() + 15 * 3600000),
      },
      {
        userId: user.id,
        categoryId: catStudy.id,
        title: 'Read one chapter',
        priority: 'MEDIUM',
        status: 'COMPLETED',
        dueDate: yesterdayDue,
        scheduledDate: yesterdayKey,
        originalDueDate: yesterdayDue,
        originalScheduledDate: yesterdayKey,
        completedAt: new Date(yStart.getTime() + 19 * 3600000),
      },
      {
        userId: user.id,
        categoryId: catStudy.id,
        title: 'Revise DBMS',
        priority: 'HIGH',
        status: 'TODO',
        dueDate: yesterdayDue,
        scheduledDate: yesterdayKey,
        originalDueDate: yesterdayDue,
        originalScheduledDate: yesterdayKey,
      },
      {
        userId: user.id,
        categoryId: catCareer.id,
        title: 'Complete project documentation',
        priority: 'MEDIUM',
        status: 'TODO',
        dueDate: yesterdayDue,
        scheduledDate: yesterdayKey,
        originalDueDate: yesterdayDue,
        originalScheduledDate: yesterdayKey,
      },
      // Today's task
      {
        userId: user.id,
        categoryId: catPersonal.id,
        title: 'Evening 30-min Mat Pilates & stretch',
        priority: 'MEDIUM',
        status: 'TODO',
        dueDate: todayDue,
        scheduledDate: todayKey,
        originalDueDate: todayDue,
        originalScheduledDate: todayKey,
        startTime: '18:00',
        endTime: '18:45',
      },
    ],
  });

  await prisma.event.createMany({
    data: [
      {
        userId: user.id,
        title: 'Algorithms Lecture',
        category: 'COLLEGE',
        color: '#E98BB1',
        startAt: new Date(todayDue.getTime() - 3 * 3600000),
        endAt: new Date(todayDue.getTime() - 1.5 * 3600000),
        location: 'Room 304',
      },
      {
        userId: user.id,
        title: 'Pilates Studio Session',
        category: 'GYM',
        color: '#D94F89',
        startAt: new Date(todayDue.getTime() + 6 * 3600000),
        endAt: new Date(todayDue.getTime() + 7 * 3600000),
        location: 'Blush Wellness Studio',
      },
    ],
  });

  const habit1 = await prisma.habit.create({
    data: {
      userId: user.id,
      title: '2.5L Water & Matcha Morning',
      category: 'WELLNESS',
      flowerType: 'rose',
      currentStreak: 5,
      longestStreak: 12,
      createdAt: yStart,
    },
  });
  const habit2 = await prisma.habit.create({
    data: {
      userId: user.id,
      title: 'PM Skincare & Silk Bonnet',
      category: 'SKINCARE',
      flowerType: 'peony',
      currentStreak: 4,
      longestStreak: 9,
      createdAt: yStart,
    },
  });

  await prisma.habitLog.createMany({
    data: [{ habitId: habit1.id, userId: user.id, logDate: yesterdayLogUTC, completed: true }],
  });

  await prisma.studySession.create({
    data: {
      userId: user.id,
      mode: 'DEEP_WORK',
      durationMins: 120,
      sessionDate: new Date(yStart.getTime() + 14 * 3600000),
    },
  });

  await prisma.workout.create({
    data: {
      userId: user.id,
      title: 'Mat Pilates Sculpt',
      category: 'PILATES',
      durationMins: 45,
      completedAt: new Date(yStart.getTime() + 18 * 3600000),
    },
  });

  await prisma.goal.create({
    data: {
      userId: user.id,
      title: 'Land a Summer Software Engineering Internship',
      timeframe: 'YEARLY',
      category: 'CAREER',
      progress: 50,
      milestones: {
        create: [
          { title: 'Complete 75 Blind LeetCode problems', isCompleted: true, position: 0 },
          { title: 'Build 2 full-stack portfolio projects', isCompleted: true, position: 1 },
          { title: 'Apply to 25 target companies', isCompleted: false, position: 2 },
          { title: 'Complete 5 mock interviews', isCompleted: false, position: 3 },
        ],
      },
    },
  });

  await computeAndSaveDailySummary(user.id, yesterdayKey, DEFAULT_TIMEZONE, true);
  await computeAndSaveDailySummary(user.id, todayKey, DEFAULT_TIMEZONE, true);

  console.log('୨୧ Seed complete! Demo credentials: aria@myspace.app / MySpace2026!');
}

seed()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
