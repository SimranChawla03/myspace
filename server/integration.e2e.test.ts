// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from './app';
import { prisma } from './config/prisma';
import { DEFAULT_TIMEZONE, getLocalDateKey, shiftDateKey } from './utils/dateTime';

describe('MySpace Real PostgreSQL Integration Suite (Goals, Habits, Daily Reset, AuthZ & All Modules)', () => {
  const runId = Date.now();
  const emailA = `test_a_${runId}@myspace.local`;
  const emailB = `test_b_${runId}@myspace.local`;
  let tokenA = '';
  let tokenB = '';
  let userAId = '';
  let userBId = '';

  beforeAll(async () => {
    const resA = await request(app).post('/api/auth/register').send({
      fullName: 'Test Aria',
      email: emailA,
      password: 'Password123!',
    });
    expect(resA.status).toBe(201);
    tokenA = resA.body.token;
    userAId = resA.body.user.id;

    const resB = await request(app).post('/api/auth/register').send({
      fullName: 'Test Bella',
      email: emailB,
      password: 'Password123!',
    });
    expect(resB.status).toBe(201);
    tokenB = resB.body.token;
    userBId = resB.body.user.id;
  });

  afterAll(async () => {
    // Clean up ONLY the test users created in this test run
    await prisma.user.deleteMany({
      where: { id: { in: [userAId, userBId].filter(Boolean) } },
    });
    await prisma.$disconnect();
  });

  it('PHASE 4B: Goals manual %, milestone %, completion status, persistence across re-login & authorization', async () => {
    // 1. Create a new goal
    const createRes = await request(app)
      .post('/api/goals')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Complete Java DSA Preparation',
        category: 'CAREER',
        timeframe: 'MONTHLY',
        trackingMode: 'MANUAL',
        startDate: '2026-12-01',
        deadline: '2026-12-31',
      });
    expect(createRes.status).toBe(201);
    const goalId = createRes.body.goal.id as string;
    expect(createRes.body.goal.progress).toBe(0);

    // 2. Update progress manually to 25%
    const p25 = await request(app)
      .put(`/api/goals/${goalId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ trackingMode: 'MANUAL', progress: 25 });
    expect(p25.status).toBe(200);
    expect(p25.body.goal.progress).toBe(25);

    // 3. Re-fetch to simulate page refresh -> remains 25%
    const list1 = await request(app)
      .get('/api/goals')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(list1.body.goals.find((g: { id: string }) => g.id === goalId).progress).toBe(25);

    // 4. Update progress to 60%
    const p60 = await request(app)
      .put(`/api/goals/${goalId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ trackingMode: 'MANUAL', progress: 60 });
    expect(p60.body.goal.progress).toBe(60);

    // 5 & 6. Add 5 milestones and complete 2 -> 40%
    const msUpdate = await request(app)
      .put(`/api/goals/${goalId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        trackingMode: 'MILESTONE',
        milestones: [
          { title: 'Complete arrays', isCompleted: true },
          { title: 'Complete strings', isCompleted: true },
          { title: 'Complete linked lists', isCompleted: false },
          { title: 'Complete trees', isCompleted: false },
          { title: 'Complete graphs', isCompleted: false },
        ],
      });
    expect(msUpdate.status).toBe(200);
    expect(msUpdate.body.goal.progress).toBe(40);
    expect(msUpdate.body.goal.status).toBe('ACTIVE');

    // 7 & 8. Complete remaining 3 milestones -> 100% and COMPLETED
    const remaining = msUpdate.body.goal.milestones.slice(2);
    let lastToggleRes = null;
    for (const m of remaining) {
      lastToggleRes = await request(app)
        .patch(`/api/milestones/${m.id}/toggle`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(lastToggleRes.status).toBe(200);
    }
    expect(lastToggleRes!.body.goal.progress).toBe(100);
    expect(lastToggleRes!.body.goal.status).toBe('COMPLETED');

    // Also test reducing progress later -> reverts status cleanly to ACTIVE
    const reduceRes = await request(app)
      .patch(`/api/milestones/${remaining[0].id}/toggle`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(reduceRes.body.goal.progress).toBe(80);
    expect(reduceRes.body.goal.status).toBe('ACTIVE');

    // Re-complete to 100% and verify after re-login
    await request(app)
      .patch(`/api/milestones/${remaining[0].id}/toggle`)
      .set('Authorization', `Bearer ${tokenA}`);

    // 9. Log out / log back in and verify persisted
    const loginRes = await request(app).post('/api/auth/login').send({
      email: emailA,
      password: 'Password123!',
    });
    expect(loginRes.status).toBe(200);
    const freshToken = loginRes.body.token;
    const listAfterRelogin = await request(app)
      .get('/api/goals')
      .set('Authorization', `Bearer ${freshToken}`);
    const persisted = listAfterRelogin.body.goals.find((g: { id: string }) => g.id === goalId);
    expect(persisted.progress).toBe(100);
    expect(persisted.status).toBe('COMPLETED');

    // 10. User B cannot modify User A's goal
    const forbidden = await request(app)
      .put(`/api/goals/${goalId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ progress: 10 });
    expect(forbidden.status).toBe(404);
  });

  it('PHASE 1B: Habits CRUD, daily toggle/undo, 3-day streak, custom weekday streak, history & authorization', async () => {
    const todayKey = getLocalDateKey(new Date(), DEFAULT_TIMEZONE);
    const y1 = shiftDateKey(todayKey, -1);
    const y2 = shiftDateKey(todayKey, -2);

    // 1. Create a new daily habit
    const hRes = await request(app)
      .post('/api/habits')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Morning Matcha & Water',
        category: 'WELLNESS',
        frequency: 'DAILY',
        startDateKey: shiftDateKey(todayKey, -14),
        reminderTime: '08:00',
      });
    expect(hRes.status).toBe(201);
    const habitId = hRes.body.habit.id as string;

    // 2. Mark completed for today
    const t1 = await request(app)
      .post(`/api/habits/${habitId}/toggle`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: todayKey, completed: true });
    expect(t1.status).toBe(200);
    expect(t1.body.completed).toBe(true);
    expect(t1.body.habit.completedToday).toBe(true);

    // 3. Refresh -> remains completed
    const list1 = await request(app)
      .get('/api/habits')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(list1.body.habits[0].completedToday).toBe(true);
    expect(list1.body.summary.dailyCompletionPct).toBe(100);

    // 4 & 5. Undo completion, then mark completed again
    const undo = await request(app)
      .post(`/api/habits/${habitId}/toggle`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: todayKey });
    expect(undo.body.completed).toBe(false);

    const redo = await request(app)
      .post(`/api/habits/${habitId}/toggle`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: todayKey });
    expect(redo.body.completed).toBe(true);

    // 7. Complete for 3 consecutive scheduled days -> streak = 3
    await request(app)
      .post(`/api/habits/${habitId}/toggle`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: y1, completed: true });
    const streak3 = await request(app)
      .post(`/api/habits/${habitId}/toggle`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: y2, completed: true });
    expect(streak3.body.habit.currentStreak).toBe(3);
    expect(streak3.body.habit.longestStreak).toBeGreaterThanOrEqual(3);

    // 8. Miss yesterday -> currentStreak drops to 1 (today only) while longestStreak preserves 3!
    const missY1 = await request(app)
      .post(`/api/habits/${habitId}/toggle`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: y1, completed: false });
    expect(missY1.body.habit.currentStreak).toBe(1);
    expect(missY1.body.habit.longestStreak).toBeGreaterThanOrEqual(3);

    // 9. Custom weekday habit (MON, WED, FRI): completing Mon & Wed without Tue yields streak = 2!
    const customRes = await request(app)
      .post('/api/habits')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Pilates Studio',
        frequency: 'CUSTOM',
        scheduledDays: ['MON', 'WED', 'FRI'],
        startDateKey: '2026-11-20',
      });
    expect(customRes.status).toBe(201);
    const customId = customRes.body.habit.id as string;

    // 2026-11-30 is Monday, 2026-12-02 is Wednesday (today is Dec 2, 2026!)
    await request(app)
      .post(`/api/habits/${customId}/toggle`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: '2026-11-30', completed: true });
    const wedRes = await request(app)
      .post(`/api/habits/${customId}/toggle`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: '2026-12-02', completed: true });
    expect(wedRes.body.habit.currentStreak).toBeGreaterThanOrEqual(2);

    // 10. History calendar endpoint
    const histRes = await request(app)
      .get(`/api/habits/history?month=${todayKey.slice(0, 7)}&date=${todayKey}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(histRes.status).toBe(200);
    expect(histRes.body.selectedDay.completed.length).toBeGreaterThanOrEqual(1);

    // 12. User B cannot access User A's habits
    const forbidden = await request(app)
      .post(`/api/habits/${habitId}/toggle`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ date: todayKey });
    expect(forbidden.status).toBe(404);
  });

  it('PHASE 4C: Daily Reset Dec 1 -> Dec 2, Carry Forward, no duplicate DailySummary, and Daily History', async () => {
    const dec1Tasks = [
      { title: 'Complete assignment', status: 'COMPLETED' },
      { title: 'Practice Java DSA', status: 'COMPLETED' },
      { title: 'Read one chapter', status: 'COMPLETED' },
      { title: 'Revise DBMS', status: 'TODO' },
      { title: 'Complete project documentation', status: 'TODO' },
    ];

    const createdIds: string[] = [];
    for (const item of dec1Tasks) {
      const r = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          title: item.title,
          status: item.status,
          scheduledDate: '2026-12-01',
          dueDate: '2026-12-01',
        });
      expect(r.status).toBe(201);
      if (item.status === 'COMPLETED') {
        // Ensure completedAt is on Dec 1 IST
        await prisma.task.update({
          where: { id: r.body.task.id },
          data: { completedAt: new Date('2026-12-01T10:00:00.000Z') },
        });
      }
      createdIds.push(r.body.task.id);
    }

    // Open dashboard on Dec 2 -> 0 tasks under Today, 3/5 in Yesterday Recap, 2 in Carry Forward
    const dashDec2 = await request(app)
      .get('/api/dashboard?date=2026-12-02&tz=Asia/Kolkata')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(dashDec2.status).toBe(200);
    expect(dashDec2.body.todaysTasks).toHaveLength(0);
    expect(dashDec2.body.yesterdayRecap.plannedCount).toBe(5);
    expect(dashDec2.body.yesterdayRecap.completedCount).toBe(3);
    expect(dashDec2.body.yesterdayRecap.unfinishedCount).toBe(2);
    expect(dashDec2.body.carryForwardTasks).toHaveLength(2);

    // Move one unfinished task ('Revise DBMS') to Dec 2 (Move to Today)
    const dbmsTaskId = createdIds[3];
    const cfRes = await request(app)
      .post(`/api/tasks/${dbmsTaskId}/carry-forward?tz=Asia/Kolkata`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ action: 'MOVE_TO_TODAY' });
    expect(cfRes.status).toBe(200);
    expect(cfRes.body.task.originalScheduledDate).toBe('2026-12-01');
    expect(cfRes.body.task.wasCarriedForward).toBe(true);

    // Refresh dashboard on Dec 2 -> no duplicate DailySummary records
    await request(app)
      .get('/api/dashboard?date=2026-12-02&tz=Asia/Kolkata')
      .set('Authorization', `Bearer ${tokenA}`);
    const summariesDec1 = await prisma.dailySummary.findMany({
      where: { userId: userAId, dateKey: '2026-12-01' },
    });
    expect(summariesDec1).toHaveLength(1);

    // Daily History for Dec 1 displays all 5 planned items accurately
    const histDec1 = await request(app)
      .get('/api/history/day/2026-12-01?tz=Asia/Kolkata')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(histDec1.status).toBe(200);
    expect(histDec1.body.summary.plannedCount).toBe(5);
    expect(histDec1.body.summary.completedCount).toBe(3);
    expect(histDec1.body.summary.postponedCount).toBe(1);
  });

  it('PHASE 4D: Application-wide module endpoints smoke checks against PostgreSQL', async () => {
    const auth = { Authorization: `Bearer ${tokenA}` };

    const ev = await request(app).post('/api/events').set(auth).send({
      title: 'Study Block',
      category: 'STUDY',
      startAt: '2026-12-02T09:00:00.000Z',
      endAt: '2026-12-02T10:00:00.000Z',
    });
    expect(ev.status).toBe(201);

    const wo = await request(app).post('/api/fitness/workouts').set(auth).send({
      title: 'Pilates Core',
      category: 'PILATES',
      durationMins: 35,
      completed: true,
    });
    expect(wo.status).toBe(201);

    const subj = await request(app).post('/api/study/subjects').set(auth).send({
      name: 'Database Systems',
      code: 'CS302',
    });
    expect(subj.status).toBe(201);

    const dsa = await request(app).post('/api/career/dsa').set(auth).send({
      title: 'Two Sum',
      topic: 'ARRAYS',
      difficulty: 'EASY',
      status: 'SOLVED',
    });
    expect(dsa.status).toBe(201);

    const comm = await request(app).post('/api/communication/vocabulary').set(auth).send({
      word: 'Lucid',
      meaning: 'Expressed clearly',
    });
    expect(comm.status).toBe(201);

    const sc = await request(app).post('/api/self-care/routines').set(auth).send({
      period: 'MORNING',
      stepTitle: 'SPF 50 Sunscreen',
    });
    expect(sc.status).toBe(201);

    const vb = await request(app).post('/api/vision-board').set(auth).send({
      type: 'TEXT_CARD',
      category: 'CAREER',
      title: 'Dream Role',
    });
    expect(vb.status).toBe(201);

    const jr = await request(app).post('/api/journal').set(auth).send({
      title: 'Day 2 Reflection',
      content: 'Feeling focused and calm.',
    });
    expect(jr.status).toBe(201);

    const tx = await request(app).post('/api/finance/transactions').set(auth).send({
      type: 'EXPENSE',
      title: 'Matcha Latte',
      amount: 250,
      category: 'FOOD',
    });
    expect(tx.status).toBe(201);

    const tr = await request(app).post('/api/travel').set(auth).send({
      destination: 'Kyoto',
      country: 'Japan',
    });
    expect(tr.status).toBe(201);

    const ent = await request(app).post('/api/entertainment').set(auth).send({
      mediaType: 'BOOK',
      title: 'Atomic Habits',
    });
    expect(ent.status).toBe(201);

    const wish = await request(app).post('/api/wishlist').set(auth).send({
      title: 'Silk Pillowcase',
      category: 'ACCESSORIES',
      price: 1200,
    });
    expect(wish.status).toBe(201);

    const rew = await request(app).get('/api/rewards').set(auth);
    expect(rew.status).toBe(200);
    expect(rew.body.rewardProfile.points).toBeGreaterThan(0);

    const notif = await request(app).get('/api/notifications').set(auth);
    expect(notif.status).toBe(200);
  });
});
