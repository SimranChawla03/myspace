export interface UserProfile {
  id: string;
  userId: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  dailyQuote?: string | null;
  dailyAffirmation?: string | null;
  university?: string | null;
  major?: string | null;
  targetRole?: string | null;
  timezone: string;
  waterGoalMl: number;
  studyGoalHours: number;
  fitnessGoalMins: number;
}

export interface UserSettings {
  id: string;
  userId: string;
  theme: string;
  accentColor: string;
  fontFamily: string;
  cardLayout: string;
  reducedMotion: boolean;
  animationsEnabled: boolean;
  pushNotifications: boolean;
  emailReminders: boolean;
  quietHoursStart?: string | null;
  quietHoursEnd?: string | null;
  dateFormat: string;
  timeFormat: string;
  measurementUnit: string;
  weekStartsOn: number;
  dashboardWidgetOrder?: string[] | null;
  hiddenDashboardWidgets?: string[] | null;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  profile?: UserProfile | null;
  settings?: UserSettings | null;
}

export interface TaskSubtask {
  id: string;
  taskId: string;
  title: string;
  isCompleted: boolean;
  position: number;
}

export interface TaskCategory {
  id: string;
  name: string;
  color: string;
  icon?: string | null;
}

export interface TaskHistoryItem {
  id: string;
  taskId: string;
  action: string;
  fromDate?: string | null;
  toDate?: string | null;
  note?: string | null;
  createdAt: string;
}

export interface TaskItem {
  id: string;
  title: string;
  description?: string | null;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: 'TODO' | 'IN_PROGRESS' | 'COMPLETED' | 'OVERDUE';
  dueDate?: string | null;
  scheduledDate?: string | null;
  originalDueDate?: string | null;
  originalScheduledDate?: string | null;
  postponedCount?: number;
  wasCarriedForward?: boolean;
  carriedForwardFrom?: string | null;
  carriedForwardAt?: string | null;
  inBacklog?: boolean;
  startTime?: string | null;
  endTime?: string | null;
  reminderAt?: string | null;
  isRecurring: boolean;
  recurrenceRule?: string | null;
  notes?: string | null;
  attachments?: Array<{ name: string; url: string; type?: string }> | null;
  isArchived: boolean;
  completedAt?: string | null;
  categoryId?: string | null;
  category?: TaskCategory | null;
  goalId?: string | null;
  subtasks: TaskSubtask[];
  histories?: TaskHistoryItem[];
  createdAt: string;
  updatedAt: string;
}

export interface DailyTaskSummaryItem {
  id: string;
  title: string;
  priority: string;
  status: string;
  dayOutcome: 'COMPLETED' | 'UNFINISHED' | 'POSTPONED';
  scheduledDate: string | null;
  originalScheduledDate: string | null;
  wasCarriedForward: boolean;
  carriedForwardFrom: string | null;
  movedToDate: string | null;
  dueDate: string | null;
  completedAt: string | null;
}

export interface ComputedDaySummary {
  dateKey: string;
  timezone: string;
  plannedCount: number;
  completedCount: number;
  unfinishedCount: number;
  postponedCount: number;
  completionRate: number;
  studyMinutes: number;
  studyHours: number;
  workoutCompleted: boolean;
  workoutMinutes: number;
  workoutTitles: string[];
  habitsCompleted: number;
  habitsTotal: number;
  habitsMissed: number;
  habitDetails: Array<{ id: string; title: string; completed: boolean; flowerType: string }>;
  productivityPct: number;
  completedTasks: DailyTaskSummaryItem[];
  unfinishedTasks: DailyTaskSummaryItem[];
  postponedTasks: DailyTaskSummaryItem[];
  allTasks: DailyTaskSummaryItem[];
  events: Array<{
    id: string;
    title: string;
    category: string;
    startAt: string;
    endAt: string;
    isCompleted: boolean;
  }>;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string | null;
  category: 'PERSONAL' | 'COLLEGE' | 'GYM' | 'APPOINTMENT' | 'DEADLINE' | 'STUDY';
  color: string;
  startAt: string;
  endAt: string;
  allDay: boolean;
  location?: string | null;
  isRecurring: boolean;
  recurrenceRule?: string | null;
  reminderMins?: number | null;
  isCompleted: boolean;
}

export interface HabitItem {
  id: string;
  title: string;
  description?: string | null;
  category: string;
  color: string;
  icon: string;
  frequency: 'DAILY' | 'WEEKDAYS' | 'CUSTOM' | string;
  scheduledDays?: string[];
  startDateKey?: string | null;
  dailyTarget?: number;
  targetPerWeek: number;
  reminderTime?: string | null;
  currentStreak: number;
  longestStreak: number;
  flowerType: string;
  isActive: boolean;
  isArchived?: boolean;
  isScheduledToday?: boolean;
  completedToday?: boolean;
  totalCompletions?: number;
  weeklyCompletionPct?: number;
  monthlyCompletionPct?: number;
  logs: Array<{ id: string; logDate: string; completed: boolean; note?: string | null }>;
}

export interface GoalMilestone {
  id: string;
  goalId: string;
  title: string;
  isCompleted: boolean;
  position: number;
}

export interface GoalItem {
  id: string;
  title: string;
  description?: string | null;
  timeframe: 'WEEKLY' | 'MONTHLY' | 'YEARLY' | 'SHORT_TERM' | 'LONG_TERM';
  category: string;
  trackingMode?: 'MANUAL' | 'MILESTONE';
  startDate?: string | null;
  deadline?: string | null;
  progress: number;
  status: 'ACTIVE' | 'COMPLETED' | 'PAUSED';
  notes?: string | null;
  completedAt?: string | null;
  milestones: GoalMilestone[];
  tasks?: TaskItem[];
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

export type QuickAddAction =
  | 'task'
  | 'event'
  | 'note'
  | 'habit'
  | 'goal'
  | 'expense'
  | 'journal'
  | null;
