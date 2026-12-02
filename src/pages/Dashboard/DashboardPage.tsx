import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import confetti from 'canvas-confetti';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  CheckCircle2,
  Circle,
  Droplets,
  Dumbbell,
  Flower2,
  BookOpen,
  Plus,
  Sparkles,
  CalendarDays,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Edit3,
  Trash2,
  CalendarClock,
  ArrowRight,
  Archive,
  History,
  RotateCcw,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Input, Select, Textarea } from '@/components/common/Input';
import { ProgressRing, ProgressBar } from '@/components/common/ProgressRing';
import { Skeleton, EmptyState } from '@/components/common/EmptyState';
import { Modal } from '@/components/common/Modal';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { useUIStore } from '@/store/uiStore';
import { formatRelativeDate, getGreeting } from '@/utils/formatters';
import {
  DEFAULT_TIMEZONE,
  formatDateKey,
  shiftDateKey,
  useMidnightRollover,
} from '@/utils/dateTime';
import type {
  TaskItem,
  CalendarEvent,
  HabitItem,
  GoalItem,
  ComputedDaySummary,
} from '@/types';

interface CarryForwardTask extends TaskItem {
  scheduledKey?: string | null;
  isFromYesterday?: boolean;
}

interface DashboardResponse {
  dateKey: string;
  yesterdayKey: string;
  timezone: string;
  stats: {
    tasksCompleted: number;
    tasksPendingToday: number;
    totalTasks: number;
    taskCompletionPct: number;
    lifetimeTasksCompleted: number;
    habitStreak: number;
    habitsCompletedToday: number;
    totalHabits: number;
    habitCompletionPct: number;
    workoutsCountToday: number;
    workoutCompletedToday: boolean;
    todayWorkoutMins: number;
    workoutsCountWeek: number;
    workoutMinsWeek: number;
    fitnessTargetPct: number;
    studyHoursWeek: number;
    studyHoursToday: number;
    studyTargetPct: number;
    waterMlToday: number;
    waterGoalMl: number;
  };
  todaysTasks: TaskItem[];
  carryForwardTasks: CarryForwardTask[];
  yesterdayRecap: ComputedDaySummary;
  todayEvents: CalendarEvent[];
  upcomingDeadlines: TaskItem[];
  habits: Array<HabitItem & { completedToday: boolean }>;
  goals: GoalItem[];
  weeklyChart: Array<{ dateKey: string; day: string; tasks: number; habits: number; studyHours: number }>;
  rewardProfile?: { points: number; coins: number; level: number } | null;
}

const DEFAULT_WIDGET_ORDER = [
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
];

const WIDGET_LABELS: Record<string, string> = {
  stats: 'Overview Statistics Cards',
  'daily-progress': 'Daily Progress Ring & Targets',
  'todays-tasks': "Today's Tasks",
  'carry-forward': 'Carry Forward Unfinished Tasks',
  'daily-schedule': "Today's Schedule",
  'habit-garden': 'Habits & Virtual Garden',
  'wellness-water': 'Hydration & Fitness Summary',
  'yesterday-recap': "Yesterday's Recap",
  'productivity-chart': 'Weekly Productivity & Study Chart',
  'goal-progress': 'Active Goals',
};

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const { openQuickAddModal, addToast } = useUIStore();
  const queryClient = useQueryClient();

  const userTimezone = user?.profile?.timezone || DEFAULT_TIMEZONE;
  const activeDateKey = useMidnightRollover(userTimezone);

  const [typedGreeting, setTypedGreeting] = useState('');
  const [customizeOpen, setCustomizeOpen] = useState(false);

  // Schedule / Postpone modal state
  const [scheduleTask, setScheduleTask] = useState<TaskItem | null>(null);
  const [scheduleDate, setScheduleDate] = useState(() => shiftDateKey(activeDateKey, 1));

  // Quick inline edit task modal state
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPriority, setEditPriority] = useState<TaskItem['priority']>('MEDIUM');
  const [editDue, setEditDue] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const fullGreeting = getGreeting(user?.profile?.displayName || user?.fullName);

  useEffect(() => {
    let idx = 0;
    const timer = setInterval(() => {
      idx += 1;
      setTypedGreeting(fullGreeting.slice(0, idx));
      if (idx >= fullGreeting.length) clearInterval(timer);
    }, 28);
    return () => clearInterval(timer);
  }, [fullGreeting]);

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', activeDateKey, userTimezone],
    queryFn: () =>
      api.get<DashboardResponse>(
        `/dashboard?date=${encodeURIComponent(activeDateKey)}&tz=${encodeURIComponent(userTimezone)}`,
      ),
  });

  const invalidateAllDaily = () => {
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
    queryClient.invalidateQueries({ queryKey: ['daily-history'] });
  };

  const toggleTaskMutation = useMutation({
    mutationFn: (task: TaskItem) =>
      api.put(`/tasks/${task.id}`, {
        status: task.status === 'COMPLETED' ? 'TODO' : 'COMPLETED',
      }),
    onSuccess: (_res, task) => {
      if (task.status !== 'COMPLETED') {
        confetti({
          particleCount: 45,
          spread: 60,
          colors: ['#D94F89', '#F8CFE0', '#E98BB1', '#FFFFFF'],
        });
      }
      invalidateAllDaily();
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/tasks/${id}`),
    onSuccess: () => {
      invalidateAllDaily();
      addToast({ title: 'Task deleted' });
    },
  });

  const editTaskMutation = useMutation({
    mutationFn: () =>
      api.put(`/tasks/${editingTask!.id}`, {
        title: editTitle,
        priority: editPriority,
        scheduledDate: editDue || undefined,
        dueDate: editDue || undefined,
        notes: editNotes || null,
      }),
    onSuccess: () => {
      invalidateAllDaily();
      setEditingTask(null);
      addToast({ title: 'Task updated ୨୧' });
    },
  });

  const carryForwardMutation = useMutation({
    mutationFn: ({
      id,
      action,
      targetDate,
    }: {
      id: string;
      action: 'MOVE_TO_TODAY' | 'SCHEDULE_DATE' | 'KEEP_IN_BACKLOG';
      targetDate?: string;
    }) => api.post(`/tasks/${id}/carry-forward`, { action, targetDate }),
    onSuccess: (_res, vars) => {
      invalidateAllDaily();
      setScheduleTask(null);
      if (vars.action === 'MOVE_TO_TODAY') {
        addToast({ title: 'Moved to Today ୨୧', description: 'Task added to today’s plan.' });
      } else if (vars.action === 'SCHEDULE_DATE') {
        addToast({
          title: 'Task scheduled ✨',
          description: `Moved to ${formatDateKey(vars.targetDate || '', 'MMM d, yyyy')}`,
        });
      } else {
        addToast({ title: 'Kept in Backlog', description: 'Accessible anytime in My Tasks.' });
      }
    },
  });

  const toggleHabitMutation = useMutation({
    mutationFn: (habitId: string) => api.post(`/habits/${habitId}/toggle`, { date: activeDateKey }),
    onSuccess: () => {
      invalidateAllDaily();
      queryClient.invalidateQueries({ queryKey: ['habits'] });
      addToast({ title: 'Habit updated ✿', description: 'Your virtual garden appreciates it!' });
    },
  });

  const addWaterMutation = useMutation({
    mutationFn: (ml: number) => api.post('/fitness/logs', { addWaterMl: ml, logDate: activeDateKey }),
    onSuccess: () => {
      invalidateAllDaily();
      addToast({ title: '+250 ml Hydration logged' });
    },
  });

  const widgetOrder: string[] =
    user?.settings?.dashboardWidgetOrder && user.settings.dashboardWidgetOrder.length > 0
      ? user.settings.dashboardWidgetOrder
      : DEFAULT_WIDGET_ORDER;
  const hiddenWidgets = new Set(user?.settings?.hiddenDashboardWidgets || []);

  const saveLayoutMutation = useMutation({
    mutationFn: (payload: { dashboardWidgetOrder: string[]; hiddenDashboardWidgets: string[] }) =>
      api.put<{ settings: NonNullable<typeof user>['settings'] }>('/auth/settings', payload),
    onSuccess: (res) => {
      if (user) updateUser({ settings: res.settings });
      addToast({ title: 'Dashboard customized ୨୧' });
    },
  });

  const moveWidget = (id: string, dir: -1 | 1) => {
    const idx = widgetOrder.indexOf(id);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= widgetOrder.length) return;
    const next = [...widgetOrder];
    [next[idx], next[nextIdx]] = [next[nextIdx], next[idx]];
    saveLayoutMutation.mutate({
      dashboardWidgetOrder: next,
      hiddenDashboardWidgets: Array.from(hiddenWidgets),
    });
  };

  const toggleWidgetVisibility = (id: string) => {
    const nextHidden = new Set(hiddenWidgets);
    if (nextHidden.has(id)) nextHidden.delete(id);
    else nextHidden.add(id);
    saveLayoutMutation.mutate({
      dashboardWidgetOrder: widgetOrder,
      hiddenDashboardWidgets: Array.from(nextHidden),
    });
  };

  const stats = data?.stats;
  const overallProgress = stats
    ? Math.round(
        (stats.taskCompletionPct +
          stats.habitCompletionPct +
          stats.studyTargetPct +
          stats.fitnessTargetPct) /
          4,
      )
    : 0;

  const carryForwardTasks = data?.carryForwardTasks || [];
  const yesterdayRecap = data?.yesterdayRecap;

  const openEdit = (task: TaskItem) => {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditPriority(task.priority);
    setEditDue(task.scheduledDate || (task.dueDate ? task.dueDate.slice(0, 10) : activeDateKey));
    setEditNotes(task.notes || '');
  };

  const openScheduleModal = (task: TaskItem) => {
    setScheduleTask(task);
    setScheduleDate(shiftDateKey(activeDateKey, 1));
  };

  return (
    <div className="space-y-6">
      {/* 1. Welcome Header & Current Local Date */}
      <Card className="relative overflow-hidden p-6 sm:p-7 bg-white border-[#F2D7E2]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#D94F89]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{formatDateKey(data?.dateKey || activeDateKey, 'EEEE, MMMM d, yyyy')}</span>
              <span className="rounded-full bg-[#FCE4ED] px-2 py-0.5 text-[10px]">
                {userTimezone}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#493641]">
              {typedGreeting || fullGreeting} ୨୧
            </h2>
            <p className="font-quote text-lg text-[#927A87]">
              “{user?.profile?.dailyQuote || 'Bloom softly at your own pace, little by little.'}”
            </p>
            <p className="text-xs text-[#D94F89] font-medium">
              Affirmation: {user?.profile?.dailyAffirmation || 'I am creating a life I love.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
            <Link to="/history">
              <Button variant="outline" size="sm">
                <History className="h-3.5 w-3.5" />
                Daily History
              </Button>
            </Link>
            <Button variant="secondary" size="sm" onClick={() => setCustomizeOpen(true)}>
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Customize
            </Button>
            <Button size="sm" onClick={() => openQuickAddModal('task')}>
              <Plus className="h-3.5 w-3.5" />
              Add Task
            </Button>
          </div>
        </div>
      </Card>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-28" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* 2. Daily KPI Stats Cards (Today-specific + preserved lifetime/streak stats) */}
          {!hiddenWidgets.has('stats') && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card hoverable className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#927A87]">Today&apos;s Tasks</span>
                  <CheckCircle2 className="h-4 w-4 text-[#D94F89]" />
                </div>
                <p className="mt-2 font-display text-3xl font-bold text-[#493641]">
                  {stats?.tasksCompleted ?? 0}
                  <span className="text-base font-normal text-[#927A87]">
                    /{stats?.totalTasks ?? 0}
                  </span>
                </p>
                <p className="mt-1 text-xs text-[#D94F89]">
                  {stats?.tasksPendingToday ?? 0} pending today • {stats?.lifetimeTasksCompleted ?? 0} lifetime
                </p>
              </Card>

              <Card hoverable className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#927A87]">Best Habit Streak</span>
                  <Flower2 className="h-4 w-4 text-[#D94F89]" />
                </div>
                <p className="mt-2 font-display text-3xl font-bold text-[#493641]">
                  {stats?.habitStreak ?? 0} <span className="text-base font-normal">days</span>
                </p>
                <p className="mt-1 text-xs text-[#927A87]">
                  {stats?.habitsCompletedToday ?? 0}/{stats?.totalHabits ?? 0} completed today
                </p>
              </Card>

              <Card hoverable className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#927A87]">Today&apos;s Workout</span>
                  <Dumbbell className="h-4 w-4 text-[#D94F89]" />
                </div>
                <p className="mt-2 font-display text-3xl font-bold text-[#493641]">
                  {stats?.workoutCompletedToday ? 'Done ✨' : 'Fresh'}
                </p>
                <p className="mt-1 text-xs text-[#927A87]">
                  {stats?.todayWorkoutMins ?? 0}m today • {stats?.workoutsCountWeek ?? 0} this week
                </p>
              </Card>

              <Card hoverable className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#927A87]">Today&apos;s Study Hours</span>
                  <BookOpen className="h-4 w-4 text-[#D94F89]" />
                </div>
                <p className="mt-2 font-display text-3xl font-bold text-[#493641]">
                  {stats?.studyHoursToday ?? 0}h
                </p>
                <p className="mt-1 text-xs text-[#D94F89]">
                  {stats?.studyHoursWeek ?? 0}h logged this week
                </p>
              </Card>
            </div>
          )}

          {/* Main 2-column Grid */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left 7 columns */}
            <div className="space-y-6 lg:col-span-7">
              {/* 3. Today's Tasks (Date-Specific) */}
              {!hiddenWidgets.has('todays-tasks') && (
                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle>
                        Today&apos;s Tasks — {formatDateKey(activeDateKey, 'MMM d')}
                      </CardTitle>
                      <p className="text-[11px] text-[#927A87] mt-0.5">
                        Tasks scheduled or carried forward for today only
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="secondary" onClick={() => openQuickAddModal('task')}>
                        <Plus className="h-3.5 w-3.5" /> Add
                      </Button>
                      <Link
                        to="/tasks"
                        className="text-xs font-medium text-[#D94F89] hover:underline"
                      >
                        All Tasks →
                      </Link>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {data?.todaysTasks && data.todaysTasks.length > 0 ? (
                      <div className="space-y-2.5">
                        {data.todaysTasks.map((task) => {
                          const done = task.status === 'COMPLETED';
                          return (
                            <div
                              key={task.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F2D7E2] bg-[#FFF5F8]/50 px-3.5 py-2.5 transition-colors hover:bg-white"
                            >
                              <button
                                onClick={() => toggleTaskMutation.mutate(task)}
                                className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                              >
                                {done ? (
                                  <CheckCircle2 className="h-5 w-5 shrink-0 text-[#D94F89]" />
                                ) : (
                                  <Circle className="h-5 w-5 shrink-0 text-[#E98BB1]" />
                                )}
                                <div className="min-w-0">
                                  <p
                                    className={`truncate text-sm font-medium ${
                                      done ? 'line-through text-[#927A87]' : 'text-[#493641]'
                                    }`}
                                  >
                                    {task.title}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                    {task.wasCarriedForward && task.carriedForwardFrom && (
                                      <span className="text-[10px] text-[#D94F89] font-medium">
                                        Carried forward from{' '}
                                        {formatDateKey(task.carriedForwardFrom, 'MMM d')}
                                      </span>
                                    )}
                                    {task.dueDate && (
                                      <span className="text-[10px] text-[#927A87]">
                                        • {formatRelativeDate(task.dueDate)}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </button>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <Badge
                                  variant={
                                    task.priority === 'URGENT' || task.priority === 'HIGH'
                                      ? 'primary'
                                      : 'pink'
                                  }
                                >
                                  {task.priority}
                                </Badge>
                                <button
                                  onClick={() => openScheduleModal(task)}
                                  title="Postpone task"
                                  aria-label="Postpone task"
                                  className="rounded-lg p-1.5 text-[#927A87] hover:bg-[#FCE4ED] hover:text-[#D94F89] cursor-pointer"
                                >
                                  <CalendarClock className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  onClick={() => openEdit(task)}
                                  title="Edit task"
                                  aria-label="Edit task"
                                  className="rounded-lg p-1.5 text-[#927A87] hover:bg-[#FCE4ED] hover:text-[#D94F89] cursor-pointer"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  onClick={() => deleteTaskMutation.mutate(task.id)}
                                  title="Delete task"
                                  aria-label="Delete task"
                                  className="rounded-lg p-1.5 text-[#927A87] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <EmptyState
                        title="Your day is looking fresh!"
                        description="Add a little task and make today count."
                        actionLabel="Add Task"
                        onAction={() => openQuickAddModal('task')}
                      />
                    )}
                  </CardContent>
                </Card>
              )}

              {/* 4. Carry Forward Section (Only visible when unfinished past tasks exist!) */}
              {!hiddenWidgets.has('carry-forward') && carryForwardTasks.length > 0 && (
                <Card className="border-[#E98BB1] bg-gradient-to-br from-[#FFF5F8] to-white">
                  <CardHeader>
                    <div>
                      <CardTitle className="flex items-center gap-2 text-[#D94F89]">
                        <RotateCcw className="h-4 w-4" />
                        Carry Forward
                      </CardTitle>
                      <p className="text-xs text-[#927A87] mt-0.5">
                        You have {carryForwardTasks.length} unfinished{' '}
                        {carryForwardTasks.length === 1 ? 'task' : 'tasks'} from earlier{' '}
                        {carryForwardTasks.some((t) => t.isFromYesterday) ? '(including yesterday)' : ''}.
                      </p>
                    </div>
                    <Badge variant="primary">{carryForwardTasks.length} pending</Badge>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {carryForwardTasks.map((task) => (
                      <div
                        key={task.id}
                        className="rounded-xl border border-[#F2D7E2] bg-white p-3.5 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-[#493641]">{task.title}</p>
                            <p className="text-[11px] text-[#927A87]">
                              Originally planned:{' '}
                              {task.scheduledKey
                                ? formatDateKey(task.scheduledKey, 'MMM d, yyyy')
                                : formatRelativeDate(task.dueDate)}
                            </p>
                          </div>
                          <Badge>{task.priority}</Badge>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            onClick={() =>
                              carryForwardMutation.mutate({
                                id: task.id,
                                action: 'MOVE_TO_TODAY',
                              })
                            }
                            isLoading={carryForwardMutation.isPending}
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                            Move to Today
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => openScheduleModal(task)}
                          >
                            <CalendarClock className="h-3.5 w-3.5" />
                            Schedule for Another Date
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              carryForwardMutation.mutate({
                                id: task.id,
                                action: 'KEEP_IN_BACKLOG',
                              })
                            }
                          >
                            <Archive className="h-3.5 w-3.5" />
                            Keep in Backlog
                          </Button>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* 8. Yesterday's Recap */}
              {!hiddenWidgets.has('yesterday-recap') && yesterdayRecap && (
                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle>
                        Yesterday&apos;s Recap —{' '}
                        {formatDateKey(yesterdayRecap.dateKey, 'MMMM d')}
                      </CardTitle>
                      <p className="text-xs text-[#927A87] mt-0.5">
                        A gentle snapshot of your previous calendar day
                      </p>
                    </div>
                    <Link to={`/history?date=${yesterdayRecap.dateKey}`}>
                      <Button size="sm" variant="secondary">
                        View Full Day
                      </Button>
                    </Link>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div className="rounded-xl bg-[#FFF5F8] border border-[#F2D7E2] p-3">
                        <p className="text-[11px] text-[#927A87]">Planned</p>
                        <p className="font-display text-xl font-bold text-[#493641]">
                          {yesterdayRecap.plannedCount}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#FFF5F8] border border-[#F2D7E2] p-3">
                        <p className="text-[11px] text-[#927A87]">Completed</p>
                        <p className="font-display text-xl font-bold text-emerald-600">
                          {yesterdayRecap.completedCount}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#FFF5F8] border border-[#F2D7E2] p-3">
                        <p className="text-[11px] text-[#927A87]">Not Completed</p>
                        <p className="font-display text-xl font-bold text-[#D94F89]">
                          {yesterdayRecap.unfinishedCount}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#FFF5F8] border border-[#F2D7E2] p-3">
                        <p className="text-[11px] text-[#927A87]">Postponed</p>
                        <p className="font-display text-xl font-bold text-amber-600">
                          {yesterdayRecap.postponedCount}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3 text-xs text-[#493641] rounded-xl border border-[#F2D7E2] bg-[#FFF5F8]/60 px-4 py-2.5">
                      <span>
                        Completion rate:{' '}
                        <strong className="text-[#D94F89]">
                          {yesterdayRecap.completionRate}%
                        </strong>
                      </span>
                      <span>•</span>
                      <span>
                        Study: <strong>{yesterdayRecap.studyHours}h</strong>
                      </span>
                      <span>•</span>
                      <span>
                        Workout:{' '}
                        <strong>
                          {yesterdayRecap.workoutCompleted ? 'Completed' : 'Rest / None'}
                        </strong>
                      </span>
                      <span>•</span>
                      <span>
                        Habits:{' '}
                        <strong>
                          {yesterdayRecap.habitsCompleted}/{yesterdayRecap.habitsTotal}
                        </strong>{' '}
                        ({yesterdayRecap.habitsMissed} missed)
                      </span>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="rounded-xl border border-[#F2D7E2] p-3.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 mb-2">
                          Completed Yesterday
                        </p>
                        {yesterdayRecap.completedTasks.length > 0 ? (
                          <ul className="space-y-1.5 text-xs text-[#493641]">
                            {yesterdayRecap.completedTasks.map((t) => (
                              <li key={t.id} className="flex items-center justify-between gap-2">
                                <span className="truncate">✓ {t.title}</span>
                                <Badge variant="success">{t.status}</Badge>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs text-[#927A87]">No completed tasks recorded.</p>
                        )}
                      </div>

                      <div className="rounded-xl border border-[#F2D7E2] p-3.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D94F89] mb-2">
                          Not Completed / Postponed
                        </p>
                        {yesterdayRecap.unfinishedTasks.length > 0 ||
                        yesterdayRecap.postponedTasks.length > 0 ? (
                          <ul className="space-y-1.5 text-xs text-[#493641]">
                            {yesterdayRecap.unfinishedTasks.map((t) => (
                              <li key={t.id} className="flex items-center justify-between gap-2">
                                <span className="truncate">• {t.title}</span>
                                <Badge variant="pink">{t.status}</Badge>
                              </li>
                            ))}
                            {yesterdayRecap.postponedTasks.map((t) => (
                              <li key={t.id} className="flex items-center justify-between gap-2">
                                <span className="truncate">
                                  ↪ {t.title}
                                  {t.movedToDate ? ` (→ ${formatDateKey(t.movedToDate, 'MMM d')})` : ''}
                                </span>
                                <Badge variant="warning">POSTPONED</Badge>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs text-[#927A87]">Nothing left unfinished!</p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* 9. Weekly Analytics (Retains Historical Data) */}
              {!hiddenWidgets.has('productivity-chart') && (
                <Card>
                  <CardHeader>
                    <CardTitle>Weekly Productivity &amp; Study Hours</CardTitle>
                    <Badge>Last 7 days</Badge>
                  </CardHeader>
                  <CardContent>
                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={data?.weeklyChart || []}>
                          <defs>
                            <linearGradient id="pinkArea" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#D94F89" stopOpacity={0.35} />
                              <stop offset="95%" stopColor="#D94F89" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#F2D7E2" />
                          <XAxis dataKey="day" stroke="#927A87" fontSize={12} />
                          <YAxis stroke="#927A87" fontSize={12} />
                          <Tooltip
                            contentStyle={{
                              borderRadius: '12px',
                              borderColor: '#F2D7E2',
                              fontSize: '12px',
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="tasks"
                            name="Tasks Done"
                            stroke="#D94F89"
                            strokeWidth={2}
                            fillOpacity={1}
                            fill="url(#pinkArea)"
                          />
                          <Area
                            type="monotone"
                            dataKey="studyHours"
                            name="Study Hours"
                            stroke="#E98BB1"
                            strokeWidth={2}
                            fillOpacity={0.15}
                            fill="#F8CFE0"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Right 5 columns */}
            <div className="space-y-6 lg:col-span-5">
              {/* 2. Daily Progress Overview */}
              {!hiddenWidgets.has('daily-progress') && (
                <Card>
                  <CardHeader>
                    <CardTitle>Daily Progress</CardTitle>
                    <Badge variant="pink">{formatDateKey(activeDateKey, 'MMM d')}</Badge>
                  </CardHeader>
                  <CardContent className="flex flex-col sm:flex-row items-center gap-6">
                    <ProgressRing value={overallProgress} label="Overall" sublabel="Today" />
                    <div className="flex-1 w-full space-y-3">
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span>Today&apos;s Tasks</span>
                          <span className="font-semibold text-[#D94F89]">
                            {stats?.taskCompletionPct ?? 0}%
                          </span>
                        </div>
                        <ProgressBar value={stats?.taskCompletionPct ?? 0} height="sm" />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span>Today&apos;s Habits</span>
                          <span className="font-semibold text-[#D94F89]">
                            {stats?.habitCompletionPct ?? 0}%
                          </span>
                        </div>
                        <ProgressBar value={stats?.habitCompletionPct ?? 0} height="sm" />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span>Study Target</span>
                          <span className="font-semibold text-[#D94F89]">
                            {stats?.studyTargetPct ?? 0}%
                          </span>
                        </div>
                        <ProgressBar value={stats?.studyTargetPct ?? 0} height="sm" />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span>Fitness Target</span>
                          <span className="font-semibold text-[#D94F89]">
                            {stats?.fitnessTargetPct ?? 0}%
                          </span>
                        </div>
                        <ProgressBar value={stats?.fitnessTargetPct ?? 0} height="sm" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* 5. Today's Schedule */}
              {!hiddenWidgets.has('daily-schedule') && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <CalendarDays className="h-4 w-4 text-[#D94F89]" />
                      Today&apos;s Schedule
                    </CardTitle>
                    <Link
                      to="/calendar"
                      className="text-xs font-medium text-[#D94F89] hover:underline"
                    >
                      Calendar →
                    </Link>
                  </CardHeader>
                  <CardContent>
                    {data?.todayEvents && data.todayEvents.length > 0 ? (
                      <div className="relative border-l-2 border-[#F2D7E2] pl-4 space-y-4">
                        {data.todayEvents.map((ev) => (
                          <div key={ev.id} className="relative">
                            <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-[#D94F89] ring-4 ring-[#FCE4ED]" />
                            <p className="text-[11px] font-semibold text-[#D94F89]">
                              {new Date(ev.startAt).toLocaleTimeString('en-US', {
                                hour: 'numeric',
                                minute: '2-digit',
                                timeZone: userTimezone,
                              })}
                            </p>
                            <p className="text-sm font-medium text-[#493641]">{ev.title}</p>
                            <p className="text-xs text-[#927A87]">{ev.category}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[#927A87]">
                        No events scheduled for today. Use Quick Add to plan your day!
                      </p>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* 6. Habit Tracker & Virtual Garden */}
              {!hiddenWidgets.has('habit-garden') && (
                <Card>
                  <CardHeader>
                    <CardTitle>Habits &amp; Virtual Garden ✿</CardTitle>
                    <Link to="/habits" className="text-xs font-medium text-[#D94F89] hover:underline">
                      Open garden →
                    </Link>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    {data?.habits && data.habits.length > 0 ? (
                      data.habits.map((h) => (
                        <button
                          key={h.id}
                          onClick={() => toggleHabitMutation.mutate(h.id)}
                          className="flex w-full items-center justify-between rounded-xl border border-[#F2D7E2] bg-[#FFF5F8]/60 px-3.5 py-2.5 text-left transition-colors hover:bg-[#FCE4ED]/50 cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-base">{h.completedToday ? '🌸' : '🌱'}</span>
                            <span className="truncate text-sm font-medium text-[#493641]">
                              {h.title}
                            </span>
                          </div>
                          <Badge variant={h.completedToday ? 'primary' : 'soft'}>
                            {h.currentStreak}d streak
                          </Badge>
                        </button>
                      ))
                    ) : (
                      <EmptyState
                        title="Plant your first habit"
                        description="Every completed habit blooms a flower in your garden."
                        actionLabel="Add Habit"
                        onAction={() => openQuickAddModal('habit')}
                      />
                    )}
                  </CardContent>
                </Card>
              )}

              {/* 7. Fitness & Study Hydration Summary */}
              {!hiddenWidgets.has('wellness-water') && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Droplets className="h-4 w-4 text-[#D94F89]" />
                      Hydration &amp; Wellness Today
                    </CardTitle>
                    <span className="text-xs font-semibold text-[#D94F89]">
                      {stats?.waterMlToday ?? 0} / {stats?.waterGoalMl ?? 2500} ml
                    </span>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <ProgressBar
                      value={
                        ((stats?.waterMlToday ?? 0) / (stats?.waterGoalMl || 2500)) * 100
                      }
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-[#927A87]">Stay glowing &amp; hydrated</span>
                      <Button
                        size="sm"
                        variant="secondary"
                        isLoading={addWaterMutation.isPending}
                        onClick={() => addWaterMutation.mutate(250)}
                      >
                        +250 ml Glass
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Active Goals */}
              {!hiddenWidgets.has('goal-progress') && (
                <Card>
                  <CardHeader>
                    <CardTitle>Active Goals</CardTitle>
                    <Link to="/goals" className="text-xs font-medium text-[#D94F89] hover:underline">
                      Manage goals →
                    </Link>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {data?.goals && data.goals.length > 0 ? (
                      data.goals.map((g) => (
                        <div
                          key={g.id}
                          className="rounded-xl border border-[#F2D7E2] bg-[#FFF5F8]/50 p-3.5"
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-semibold text-[#493641]">{g.title}</span>
                            <span className="text-xs font-bold text-[#D94F89]">{g.progress}%</span>
                          </div>
                          <ProgressBar value={g.progress} height="sm" />
                        </div>
                      ))
                    ) : (
                      <EmptyState
                        title="Dream big ୨୧"
                        description="Set a weekly, monthly, or yearly goal with trackable milestones."
                        actionLabel="Add Goal"
                        onAction={() => openQuickAddModal('goal')}
                      />
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Schedule / Postpone Task Modal */}
      <Modal
        open={Boolean(scheduleTask)}
        onClose={() => setScheduleTask(null)}
        title="Schedule Task for Another Date"
        subtitle={scheduleTask?.title}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (scheduleTask && scheduleDate) {
              carryForwardMutation.mutate({
                id: scheduleTask.id,
                action: 'SCHEDULE_DATE',
                targetDate: scheduleDate,
              });
            }
          }}
          className="space-y-4"
        >
          <Input
            label="Pick Target Date"
            type="date"
            required
            value={scheduleDate}
            onChange={(e) => setScheduleDate(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setScheduleDate(shiftDateKey(activeDateKey, 1))}
            >
              Tomorrow
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setScheduleDate(shiftDateKey(activeDateKey, 7))}
            >
              Next Week
            </Button>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setScheduleTask(null)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={carryForwardMutation.isPending}>
              Schedule Task ୨୧
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Task Modal */}
      <Modal
        open={Boolean(editingTask)}
        onClose={() => setEditingTask(null)}
        title="Edit Task ୨୧"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            editTaskMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input label="Title" required value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Priority"
              value={editPriority}
              onChange={(e) => setEditPriority(e.target.value as TaskItem['priority'])}
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </Select>
            <Input label="Scheduled Date" type="date" value={editDue} onChange={(e) => setEditDue(e.target.value)} />
          </div>
          <Textarea label="Notes" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditingTask(null)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={editTaskMutation.isPending}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Customize Dashboard Modal */}
      <Modal
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
        title="Customize Dashboard"
        subtitle="Show, hide, or reorder your dashboard widgets"
      >
        <div className="space-y-2.5">
          {widgetOrder.map((id, idx) => {
            const isHidden = hiddenWidgets.has(id);
            return (
              <div
                key={id}
                className="flex items-center justify-between rounded-xl border border-[#F2D7E2] bg-[#FFF5F8] px-3.5 py-2.5"
              >
                <span className="text-sm font-medium text-[#493641]">
                  {WIDGET_LABELS[id] || id}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => moveWidget(id, -1)}
                    disabled={idx === 0}
                    className="rounded-lg p-1.5 text-[#927A87] hover:bg-white disabled:opacity-30"
                    aria-label="Move up"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => moveWidget(id, 1)}
                    disabled={idx === widgetOrder.length - 1}
                    className="rounded-lg p-1.5 text-[#927A87] hover:bg-white disabled:opacity-30"
                    aria-label="Move down"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => toggleWidgetVisibility(id)}
                    className="rounded-lg p-1.5 text-[#D94F89] hover:bg-white"
                    aria-label={isHidden ? 'Show widget' : 'Hide widget'}
                  >
                    {isHidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </Modal>
    </div>
  );
}
