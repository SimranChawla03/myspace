import { prisma } from '../config/prisma.js';

const DEFAULT_ACHIEVEMENTS = [
  {
    code: 'FIRST_TASK',
    title: 'First Bloom',
    description: 'Completed your very first task in MySpace ୨୧',
    icon: 'check-circle',
    points: 30,
    coins: 15,
    category: 'PRODUCTIVITY',
  },
  {
    code: 'HABIT_STREAK_3',
    title: 'Sprouting Routine',
    description: 'Reached a 3-day streak on any habit',
    icon: 'flower',
    points: 50,
    coins: 25,
    category: 'HABITS',
  },
  {
    code: 'GOAL_ACHIEVED',
    title: 'Dream Catcher',
    description: 'Completed your first personal goal',
    icon: 'sparkles',
    points: 100,
    coins: 50,
    category: 'GOALS',
  },
  {
    code: 'STUDY_PRO',
    title: 'Cozy Scholar',
    description: 'Logged a focused study session in Study Room',
    icon: 'book-open',
    points: 40,
    coins: 20,
    category: 'STUDY',
  },
  {
    code: 'JOURNAL_HEART',
    title: 'Dear Diary',
    description: 'Wrote your first reflection in Journal',
    icon: 'heart',
    points: 35,
    coins: 15,
    category: 'WELLNESS',
  },
  {
    code: 'WORKOUT_GLOW',
    title: 'Pilates & Glow',
    description: 'Completed a workout session',
    icon: 'dumbbell',
    points: 45,
    coins: 20,
    category: 'FITNESS',
  },
];

export async function ensureDefaultAchievements() {
  for (const item of DEFAULT_ACHIEVEMENTS) {
    await prisma.achievement.upsert({
      where: { code: item.code },
      update: {},
      create: item,
    });
  }
}

/**
 * Awards points and coins for a unique activity key (e.g., `task:${taskId}`)
 * so duplicate completions cannot farm points.
 */
export async function awardActivityPoints(params: {
  userId: string;
  activityKey: string;
  points: number;
  coins: number;
  achievementCode?: string;
}) {
  const { userId, activityKey, points, coins, achievementCode } = params;

  const rewardProfile = await prisma.rewardProfile.upsert({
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
  });

  const existingKeys = Array.isArray(rewardProfile.awardedKeys)
    ? (rewardProfile.awardedKeys as string[])
    : [];

  if (existingKeys.includes(activityKey)) {
    return { awarded: false, rewardProfile };
  }

  const nextPoints = rewardProfile.points + points;
  const nextCoins = rewardProfile.coins + coins;
  const nextLevel = Math.max(1, Math.floor(nextPoints / 150) + 1);
  const nextKeys = [...existingKeys.slice(-400), activityKey];

  const updated = await prisma.rewardProfile.update({
    where: { userId },
    data: {
      points: nextPoints,
      coins: nextCoins,
      level: nextLevel,
      awardedKeys: nextKeys,
    },
  });

  if (achievementCode) {
    await ensureDefaultAchievements();
    const achievement = await prisma.achievement.findUnique({
      where: { code: achievementCode },
    });
    if (achievement) {
      const alreadyUnlocked = await prisma.userAchievement.findUnique({
        where: { userId_achievementId: { userId, achievementId: achievement.id } },
      });
      if (!alreadyUnlocked) {
        await prisma.userAchievement.create({
          data: { userId, achievementId: achievement.id },
        });
        await prisma.notification.create({
          data: {
            userId,
            type: 'REWARD',
            title: `Achievement Unlocked: ${achievement.title} ୨୧`,
            message: `${achievement.description} (+${achievement.points} pts)`,
            link: '/rewards',
          },
        });
      }
    }
  }

  return { awarded: true, rewardProfile: updated };
}
