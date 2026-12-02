import { Router } from 'express';
import multer from 'multer';
import { prisma } from '../config/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import * as auth from '../controllers/authController.js';
import * as dashboard from '../controllers/dashboardController.js';
import * as history from '../controllers/historyController.js';
import * as tasks from '../controllers/taskController.js';
import * as calendar from '../controllers/calendarController.js';
import * as habits from '../controllers/habitController.js';
import * as goals from '../controllers/goalController.js';
import * as fitness from '../controllers/fitnessController.js';
import * as study from '../controllers/studyController.js';
import * as career from '../controllers/careerController.js';
import * as lifestyle from '../controllers/lifestyleController.js';
import { uploadFile } from '../controllers/uploadController.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

// Health
router.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'MySpace API ୨୧', timestamp: new Date().toISOString() });
});

router.get('/health/db', async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'connected', timestamp: new Date().toISOString() });
  } catch (err) {
    next(err);
  }
});

// Public Auth
router.post('/auth/register', auth.register);
router.post('/auth/login', auth.login);
router.post('/auth/forgot-password', auth.forgotPassword);
router.post('/auth/reset-password', auth.resetPassword);

// Protected Routes
router.use(requireAuth);

// User Profile & Settings
router.get('/auth/me', auth.getMe);
router.put('/auth/profile', auth.updateProfile);
router.put('/auth/settings', auth.updateSettings);
router.post('/auth/change-password', auth.changePassword);
router.get('/auth/export', auth.exportUserData);
router.delete('/auth/account', auth.deleteAccount);

// Upload
router.post('/upload', upload.single('file'), uploadFile);

// Dashboard & Daily History
router.get('/dashboard', dashboard.getDashboardOverview);
router.get('/history/month', history.getMonthlyHistory);
router.get('/history/day/:dateKey', history.getDayHistoryDetail);

// Tasks & Categories
router.get('/tasks', tasks.listTasks);
router.post('/tasks', tasks.createTask);
router.put('/tasks/:id', tasks.updateTask);
router.post('/tasks/:id/carry-forward', tasks.carryForwardTask);
router.post('/tasks/:id/duplicate', tasks.duplicateTask);
router.delete('/tasks/:id', tasks.deleteTask);
router.patch('/subtasks/:subtaskId/toggle', tasks.toggleSubtask);
router.post('/task-categories', tasks.createTaskCategory);

// Calendar & Events
router.get('/events', calendar.listEvents);
router.post('/events', calendar.createEvent);
router.put('/events/:id', calendar.updateEvent);
router.delete('/events/:id', calendar.deleteEvent);

// Habits
router.get('/habits', habits.listHabits);
router.get('/habits/history', habits.getHabitHistory);
router.post('/habits', habits.createHabit);
router.put('/habits/:id', habits.updateHabit);
router.patch('/habits/:id/archive', habits.archiveHabit);
router.post('/habits/:id/toggle', habits.toggleHabitLog);
router.delete('/habits/:id', habits.deleteHabit);

// Goals
router.get('/goals', goals.listGoals);
router.post('/goals', goals.createGoal);
router.put('/goals/:id', goals.updateGoal);
router.post('/goals/:id/milestones', goals.addMilestone);
router.patch('/milestones/:milestoneId/toggle', goals.toggleMilestone);
router.delete('/milestones/:milestoneId', goals.deleteMilestone);
router.delete('/goals/:id', goals.deleteGoal);

// Fitness
router.get('/fitness', fitness.getFitnessOverview);
router.post('/fitness/exercises', fitness.createExercise);
router.post('/fitness/workouts', fitness.createWorkout);
router.patch('/fitness/workouts/:id/complete', fitness.completeWorkout);
router.delete('/fitness/workouts/:id', fitness.deleteWorkout);
router.post('/fitness/logs', fitness.upsertFitnessLog);
router.post('/fitness/meals', fitness.createMeal);
router.delete('/fitness/meals/:id', fitness.deleteMeal);

// Study Room
router.get('/study', study.getStudyOverview);
router.post('/study/subjects', study.createSubject);
router.delete('/study/subjects/:id', study.deleteSubject);
router.post('/study/subjects/:subjectId/topics', study.createTopic);
router.patch('/study/topics/:topicId/toggle', study.toggleTopic);
router.post('/study/assignments', study.createAssignment);
router.patch('/study/assignments/:id', study.updateAssignmentStatus);
router.delete('/study/assignments/:id', study.deleteAssignment);
router.post('/study/exams', study.createExam);
router.delete('/study/exams/:id', study.deleteExam);
router.post('/study/sessions', study.logStudySession);

// Career
router.get('/career', career.getCareerOverview);
router.post('/career/dsa', career.createDSAProblem);
router.patch('/career/dsa/:id', career.updateDSAProblem);
router.delete('/career/dsa/:id', career.deleteDSAProblem);
router.post('/career/skills', career.createSkill);
router.patch('/career/skills/:id', career.updateSkill);
router.delete('/career/skills/:id', career.deleteSkill);
router.post('/career/projects', career.createProject);
router.delete('/career/projects/:id', career.deleteProject);
router.post('/career/applications', career.createJobApplication);
router.patch('/career/applications/:id', career.updateJobApplication);
router.delete('/career/applications/:id', career.deleteJobApplication);
router.post('/career/interview-questions', career.createInterviewQuestion);
router.patch('/career/interview-questions/:id/toggle', career.toggleInterviewQuestion);

// Communication
router.get('/communication', lifestyle.getCommunicationOverview);
router.post('/communication/speaking', lifestyle.createSpeakingLog);
router.post('/communication/vocabulary', lifestyle.createVocabulary);
router.patch('/communication/vocabulary/:id/toggle', lifestyle.toggleVocabularyMastered);

// Self-Care
router.get('/self-care', lifestyle.getSelfCareOverview);
router.post('/self-care/routines', lifestyle.createSelfCareRoutine);
router.patch('/self-care/routines/:id/toggle', lifestyle.toggleSelfCareRoutine);
router.post('/self-care/products', lifestyle.createSkincareProduct);
router.patch('/self-care/products/:id/toggle', lifestyle.toggleSkincareProductStock);
router.post('/self-care/wellness', lifestyle.upsertWellnessLog);

// Vision Board
router.get('/vision-board', lifestyle.listVisionBoard);
router.post('/vision-board', lifestyle.createVisionBoardItem);
router.put('/vision-board/:id', lifestyle.updateVisionBoardItem);
router.delete('/vision-board/:id', lifestyle.deleteVisionBoardItem);

// Journal
router.get('/journal', lifestyle.listJournalEntries);
router.post('/journal', lifestyle.createJournalEntry);
router.patch('/journal/:id/favorite', lifestyle.toggleJournalFavorite);
router.delete('/journal/:id', lifestyle.deleteJournalEntry);

// Finance
router.get('/finance', lifestyle.getFinanceOverview);
router.post('/finance/transactions', lifestyle.createExpense);
router.delete('/finance/transactions/:id', lifestyle.deleteExpense);
router.post('/finance/budgets', lifestyle.upsertBudget);
router.post('/finance/savings', lifestyle.createSavingsGoal);
router.post('/finance/savings/:id/contribute', lifestyle.contributeSavingsGoal);
router.get('/finance/export', lifestyle.exportFinanceCsv);

// Travel
router.get('/travel', lifestyle.listTrips);
router.post('/travel', lifestyle.createTrip);
router.put('/travel/:id', lifestyle.updateTrip);
router.delete('/travel/:id', lifestyle.deleteTrip);

// Entertainment
router.get('/entertainment', lifestyle.listEntertainment);
router.post('/entertainment', lifestyle.createEntertainment);
router.patch('/entertainment/:id', lifestyle.updateEntertainment);
router.delete('/entertainment/:id', lifestyle.deleteEntertainment);

// Wishlist
router.get('/wishlist', lifestyle.listWishlist);
router.post('/wishlist', lifestyle.createWishlistItem);
router.patch('/wishlist/:id/toggle', lifestyle.toggleWishlistPurchased);
router.delete('/wishlist/:id', lifestyle.deleteWishlistItem);

// Rewards
router.get('/rewards', lifestyle.getRewardsOverview);
router.post('/rewards/unlock', lifestyle.unlockRewardItem);

// Notifications & Reminders
router.get('/notifications', lifestyle.listNotifications);
router.patch('/notifications/:id/read', lifestyle.markNotificationRead);
router.delete('/notifications/:id', lifestyle.deleteNotification);
router.post('/reminders', lifestyle.createReminder);

export default router;
