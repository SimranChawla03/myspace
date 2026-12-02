import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import {
  Plus,
  Flame,
  Flower2,
  Trash2,
  Check,
  Edit3,
  Archive,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  RotateCcw,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Input, Select, Textarea } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { EmptyState } from '@/components/common/EmptyState';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { useUIStore } from '@/store/uiStore';
import { DEFAULT_TIMEZONE, formatDateKey, getLocalDateKey, shiftDateKey } from '@/utils/dateTime';
import type { HabitItem } from '@/types';

const FLOWER_EMOJIS: Record<string, string> = {
  rose: '🌹',
  tulip: '🌷',
  peony: '🌸',
  cherry_blossom: '🌺',
  daisy: '🌼',
  lotus: '🪷',
};

const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;
const COLOR_OPTIONS = ['#D94F89', '#E98BB1', '#EC4899', '#BA68C8', '#F472B6'];

interface HabitsResponse {
  todayKey: string;
  timezone: string;
  habits: HabitItem[];
  summary: {
    todayCompleted: number;
    todayPending: number;
    todayScheduledTotal: number;
    dailyCompletionPct: number;
    weeklyCompletionPct: number;
    monthlyCompletionPct: number;
    totalCompletions: number;
  };
}

interface HabitHistoryDay {
  dateKey: string;
  completedCount: number;
  missedCount: number;
  scheduledTotal: number;
  completionPct: number;
  indicator: 'COMPLETED' | 'PARTIAL' | 'MISSED' | 'UNSCHEDULED';
  completed: Array<{ id: string; title: string; flowerType: string }>;
  missed: Array<{ id: string; title: string; flowerType: string }>;
  unscheduled: Array<{ id: string; title: string; flowerType: string }>;
}

interface HabitHistoryResponse {
  month: string;
  todayKey: string;
  selectedDay: HabitHistoryDay;
  calendarDays: HabitHistoryDay[];
}

export function HabitsPage() {
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);
  const tz = useAuthStore((s) => s.user?.profile?.timezone) || DEFAULT_TIMEZONE;
  const todayStr = getLocalDateKey(new Date(), tz);

  const [tab, setTab] = useState<'today' | 'history'>('today');
  const [showArchived, setShowArchived] = useState(false);

  // History calendar state
  const [historyMonth, setHistoryMonth] = useState(todayStr.slice(0, 7));
  const [selectedHistoryDate, setSelectedHistoryDate] = useState(todayStr);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitItem | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('WELLNESS');
  const [flowerType, setFlowerType] = useState('peony');
  const [color, setColor] = useState('#D94F89');
  const [frequency, setFrequency] = useState<'DAILY' | 'WEEKDAYS' | 'CUSTOM'>('DAILY');
  const [scheduledDays, setScheduledDays] = useState<string[]>([...WEEKDAYS]);
  const [startDateKey, setStartDateKey] = useState(todayStr);
  const [dailyTarget, setDailyTarget] = useState('1');
  const [reminderTime, setReminderTime] = useState('');

  const { data } = useQuery({
    queryKey: ['habits', showArchived],
    queryFn: () => api.get<HabitsResponse>(`/habits?includeArchived=${showArchived}`),
  });

  const { data: historyData } = useQuery({
    queryKey: ['habits', 'history', historyMonth, selectedHistoryDate],
    queryFn: () =>
      api.get<HabitHistoryResponse>(
        `/habits/history?month=${historyMonth}&date=${selectedHistoryDate}`,
      ),
    enabled: tab === 'history',
  });

  const invalidateHabits = () => {
    queryClient.invalidateQueries({ queryKey: ['habits'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['daily-history'] });
  };

  const openCreateModal = () => {
    setEditingHabit(null);
    setTitle('');
    setDescription('');
    setCategory('WELLNESS');
    setFlowerType('peony');
    setColor('#D94F89');
    setFrequency('DAILY');
    setScheduledDays([...WEEKDAYS]);
    setStartDateKey(todayStr);
    setDailyTarget('1');
    setReminderTime('');
    setModalOpen(true);
  };

  const openEditModal = (h: HabitItem) => {
    setEditingHabit(h);
    setTitle(h.title);
    setDescription(h.description || '');
    setCategory(h.category);
    setFlowerType(h.flowerType);
    setColor(h.color || '#D94F89');
    const freq = (h.frequency as 'DAILY' | 'WEEKDAYS' | 'CUSTOM') || 'DAILY';
    setFrequency(freq);
    setScheduledDays(
      h.scheduledDays && h.scheduledDays.length > 0
        ? h.scheduledDays
        : freq === 'WEEKDAYS'
          ? ['MON', 'TUE', 'WED', 'THU', 'FRI']
          : [...WEEKDAYS],
    );
    setStartDateKey(h.startDateKey || todayStr);
    setDailyTarget(String(h.dailyTarget ?? 1));
    setReminderTime(h.reminderTime || '');
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const days =
        frequency === 'DAILY'
          ? [...WEEKDAYS]
          : frequency === 'WEEKDAYS'
            ? ['MON', 'TUE', 'WED', 'THU', 'FRI']
            : scheduledDays.length > 0
              ? scheduledDays
              : ['MON'];
      const payload = {
        title,
        description: description || null,
        category,
        flowerType,
        color,
        frequency,
        scheduledDays: days,
        startDateKey,
        dailyTarget: Number(dailyTarget) || 1,
        targetPerWeek: days.length,
        reminderTime: reminderTime || null,
      };
      return editingHabit
        ? api.put(`/habits/${editingHabit.id}`, payload)
        : api.post('/habits', payload);
    },
    onSuccess: () => {
      invalidateHabits();
      setModalOpen(false);
      addToast({ title: editingHabit ? 'Habit updated ୨୧' : 'Habit planted in your garden 🌱' });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, date, completed }: { id: string; date?: string; completed?: boolean }) =>
      api.post<{ completed?: boolean }>(`/habits/${id}/toggle`, { date, completed }),
    onSuccess: (res) => {
      invalidateHabits();
      if (res?.completed) {
        addToast({ title: 'Flower bloomed! 🌸', description: '+10 pts earned.' });
      } else {
        addToast({ title: 'Habit status updated' });
      }
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/habits/${id}/archive`),
    onSuccess: () => {
      invalidateHabits();
      addToast({ title: 'Habit archive status updated', description: 'History preserved.' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/habits/${id}`),
    onSuccess: () => {
      invalidateHabits();
      addToast({ title: 'Habit deleted' });
    },
  });

  const habits = data?.habits || [];
  const summary = data?.summary;
  const last14Days = Array.from({ length: 14 }).map((_, i) => shiftDateKey(todayStr, -(13 - i)));
  const totalCheckins = summary?.totalCompletions ?? habits.reduce((s, h) => s + h.logs.length, 0);

  const toggleDayChoice = (day: string) => {
    setScheduledDays((prev) =>
      prev.includes(day) ? (prev.length > 1 ? prev.filter((d) => d !== day) : prev) : [...prev, day],
    );
  };

  const changeHistoryMonth = (delta: number) => {
    const [y, m] = historyMonth.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
    setHistoryMonth(dt.toISOString().slice(0, 7));
  };

  const [hy, hm] = historyMonth.split('-').map(Number);
  const daysInHistoryMonth = new Date(Date.UTC(hy, hm, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(hy, hm - 1, 1)).getUTCDay();
  const calMap = new Map((historyData?.calendarDays || []).map((d) => [d.dateKey, d]));

  return (
    <div className="space-y-6">
      {/* Habit Statistics */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-[#927A87]">Today&apos;s Habits</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#493641]">
            {summary?.todayCompleted ?? 0}
            <span className="text-sm font-normal text-[#927A87]">
              /{summary?.todayScheduledTotal ?? 0}
            </span>
          </p>
          <p className="text-[11px] text-[#D94F89] mt-0.5">
            {summary?.todayPending ?? 0} pending today
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#927A87]">Daily Completion</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#D94F89]">
            {summary?.dailyCompletionPct ?? 0}%
          </p>
          <p className="text-[11px] text-[#927A87] mt-0.5">
            {formatDateKey(todayStr, 'MMM d, yyyy')}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#927A87]">Weekly &amp; Monthly</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#493641]">
            {summary?.weeklyCompletionPct ?? 0}%
          </p>
          <p className="text-[11px] text-[#927A87] mt-0.5">
            Monthly: {summary?.monthlyCompletionPct ?? 0}%
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#927A87]">Total Check-ins</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#D94F89]">{totalCheckins}</p>
          <p className="text-[11px] text-[#927A87] mt-0.5">All-time blooms nurtured</p>
        </Card>
      </div>

      {/* Virtual Flower Garden */}
      <Card className="overflow-hidden border-[#F2D7E2] bg-gradient-to-b from-[#FFF5F8] to-white">
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <Flower2 className="h-5 w-5 text-[#D94F89]" />
              Your Virtual Flower Garden ୨୧
            </CardTitle>
            <p className="text-xs text-[#927A87] mt-1">
              Every habit check-in nurtures a bloom. Missing a day never destroys what you already
              grew!
            </p>
          </div>
          <Button size="sm" onClick={openCreateModal}>
            <Plus className="h-4 w-4" /> Plant Habit
          </Button>
        </CardHeader>
        <CardContent>
          <div className="rounded-2xl border border-[#F2D7E2] bg-[#FFF5F8] p-5">
            <div className="flex flex-wrap items-end justify-center gap-4 min-h-[120px]">
              {habits.filter((h) => !h.isArchived).length > 0 ? (
                habits
                  .filter((h) => !h.isArchived)
                  .map((h) => {
                    const bloomedToday = h.logs.some(
                      (l) => l.completed && l.logDate.slice(0, 10) === todayStr,
                    );
                    const growthStage = Math.min(3, Math.floor(h.logs.length / 3) + 1);
                    return (
                      <motion.div
                        key={h.id}
                        initial={{ scale: 0.85, opacity: 0 }}
                        animate={{ scale: bloomedToday ? 1.08 : 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                        className="flex flex-col items-center rounded-2xl bg-white/90 border border-[#F2D7E2] px-4 py-3 shadow-xs min-w-[115px]"
                      >
                        <span className="text-3xl">
                          {bloomedToday ? FLOWER_EMOJIS[h.flowerType] || '🌸' : '🌱'}
                        </span>
                        <span className="mt-1.5 text-xs font-semibold text-[#493641] text-center truncate max-w-[100px]">
                          {h.title}
                        </span>
                        <span className="text-[10px] text-[#D94F89]">
                          Stage {growthStage} • {h.currentStreak}d
                        </span>
                      </motion.div>
                    );
                  })
              ) : (
                <p className="text-sm text-[#927A87]">
                  Your garden soil is ready. Plant your first habit to watch flowers bloom!
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            onClick={() => setTab('today')}
            className={`rounded-full px-4 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'today'
                ? 'bg-[#D94F89] text-white'
                : 'bg-white border border-[#F2D7E2] text-[#493641]'
            }`}
          >
            Daily Habits Tracker
          </button>
          <button
            onClick={() => setTab('history')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'history'
                ? 'bg-[#D94F89] text-white'
                : 'bg-white border border-[#F2D7E2] text-[#493641]'
            }`}
          >
            <CalendarIcon className="h-3.5 w-3.5" />
            History &amp; Calendar
          </button>
        </div>

        {tab === 'today' && (
          <Button
            size="sm"
            variant={showArchived ? 'primary' : 'outline'}
            onClick={() => setShowArchived((s) => !s)}
          >
            <Archive className="h-3.5 w-3.5" />
            {showArchived ? 'Showing Archived' : 'Show Archived'}
          </Button>
        )}
      </div>

      {tab === 'today' ? (
        habits.length === 0 ? (
          <EmptyState
            title="No habits tracked yet"
            description="Build gentle daily rituals for skincare, hydration, reading, or coding."
            actionLabel="Create Habit"
            onAction={openCreateModal}
          />
        ) : (
          <div className="space-y-4">
            {habits.map((habit) => {
              const logDates = new Set(
                habit.logs.filter((l) => l.completed).map((l) => l.logDate.slice(0, 10)),
              );
              const doneToday = logDates.has(todayStr);

              return (
                <Card key={habit.id} className={`p-5 ${habit.isArchived ? 'opacity-70' : ''}`}>
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex items-start gap-3">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F2D7E2]"
                        style={{ backgroundColor: `${habit.color || '#FCE4ED'}22` }}
                      >
                        <span className="text-lg">{FLOWER_EMOJIS[habit.flowerType] || '🌸'}</span>
                      </div>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-lg font-semibold text-[#493641]">
                            {habit.title}
                          </h3>
                          <Badge>{habit.category}</Badge>
                          <Badge variant="soft">
                            {habit.frequency === 'CUSTOM'
                              ? (habit.scheduledDays || []).join(', ')
                              : habit.frequency}
                          </Badge>
                          {habit.reminderTime && (
                            <Badge variant="lavender">
                              <Clock className="h-3 w-3" /> {habit.reminderTime}
                            </Badge>
                          )}
                          {habit.isArchived && <Badge variant="warning">Archived</Badge>}
                          {!habit.isScheduledToday && !habit.isArchived && (
                            <Badge variant="soft">Rest / Unscheduled Today</Badge>
                          )}
                        </div>
                        {habit.description && (
                          <p className="text-xs text-[#927A87]">{habit.description}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-4 text-xs text-[#927A87]">
                          <span className="flex items-center gap-1 text-[#D94F89] font-medium">
                            <Flame className="h-3.5 w-3.5" /> {habit.currentStreak} day streak
                          </span>
                          <span>Longest: {habit.longestStreak} days</span>
                          <span>7d: {habit.weeklyCompletionPct ?? 0}%</span>
                          <span>30d: {habit.monthlyCompletionPct ?? 0}%</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {!habit.isArchived && (
                        <Button
                          size="sm"
                          variant={doneToday ? 'secondary' : 'primary'}
                          onClick={() =>
                            toggleMutation.mutate({
                              id: habit.id,
                              date: todayStr,
                              completed: !doneToday,
                            })
                          }
                        >
                          {doneToday ? (
                            <>
                              <RotateCcw className="h-3.5 w-3.5" /> Undo Today
                            </>
                          ) : (
                            <>
                              <Check className="h-3.5 w-3.5" /> Mark Completed
                            </>
                          )}
                        </Button>
                      )}

                      {/* 14-day interactive heatmap */}
                      <div className="hidden sm:flex items-center gap-1">
                        {last14Days.map((day) => {
                          const checked = logDates.has(day);
                          return (
                            <button
                              key={day}
                              title={day}
                              onClick={() => toggleMutation.mutate({ id: habit.id, date: day })}
                              className={`h-6 w-6 rounded-md text-[10px] transition-colors cursor-pointer ${
                                checked
                                  ? 'bg-[#D94F89] text-white'
                                  : 'bg-[#FCE4ED]/70 text-[#927A87] hover:bg-[#F8CFE0]'
                              }`}
                            >
                              {day.slice(8)}
                            </button>
                          );
                        })}
                      </div>

                      <button
                        onClick={() => openEditModal(habit)}
                        aria-label={`Edit ${habit.title}`}
                        className="rounded-lg p-2 text-[#927A87] hover:bg-[#FCE4ED] hover:text-[#D94F89] cursor-pointer"
                        title="Edit habit"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => archiveMutation.mutate(habit.id)}
                        aria-label={`Archive ${habit.title}`}
                        className="rounded-lg p-2 text-[#927A87] hover:bg-[#FCE4ED] hover:text-[#D94F89] cursor-pointer"
                        title={habit.isArchived ? 'Restore habit' : 'Archive habit (keeps history)'}
                      >
                        <Archive className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => deleteMutation.mutate(habit.id)}
                        aria-label={`Delete ${habit.title}`}
                        className="rounded-lg p-2 text-[#927A87] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        title="Delete habit"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      ) : (
        /* Habit History & Calendar View */
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>{formatDateKey(`${historyMonth}-01`, 'MMMM yyyy')}</CardTitle>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => changeHistoryMonth(-1)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => changeHistoryMonth(1)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-[#927A87]">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: firstWeekday }).map((_, i) => (
                  <div key={`empty-${i}`} />
                ))}
                {Array.from({ length: daysInHistoryMonth }).map((_, idx) => {
                  const dayNum = idx + 1;
                  const key = `${historyMonth}-${String(dayNum).padStart(2, '0')}`;
                  const info = calMap.get(key);
                  const isFuture = key > todayStr;
                  const isSelected = key === selectedHistoryDate;

                  let cls = 'bg-[#EFEAEF] text-[#927A87]';
                  if (info?.indicator === 'COMPLETED') cls = 'bg-[#D94F89] text-white';
                  else if (info?.indicator === 'PARTIAL') cls = 'bg-[#F8CFE0] text-[#493641]';
                  else if (info?.indicator === 'MISSED') cls = 'bg-rose-100 text-rose-700';
                  if (isFuture) cls = 'bg-white border border-dashed border-[#F2D7E2] text-[#927A87]/40';

                  return (
                    <button
                      key={key}
                      disabled={isFuture}
                      onClick={() => setSelectedHistoryDate(key)}
                      className={`h-10 rounded-xl text-xs font-semibold cursor-pointer disabled:cursor-not-allowed ${cls} ${
                        isSelected ? 'ring-2 ring-[#493641] ring-offset-2' : ''
                      }`}
                    >
                      {dayNum}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-3 text-[11px] text-[#927A87] border-t border-[#F2D7E2] pt-3">
                <span className="flex items-center gap-1">
                  <span className="h-3 w-3 rounded-full bg-[#D94F89]" /> All Completed
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-3 w-3 rounded-full bg-[#F8CFE0]" /> Partial
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-3 w-3 rounded-full bg-rose-200" /> Missed
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-3 w-3 rounded-full bg-[#EFEAEF]" /> Unscheduled
                </span>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader>
              <div>
                <CardTitle>{formatDateKey(selectedHistoryDate, 'EEEE, MMMM d, yyyy')}</CardTitle>
                <p className="text-xs text-[#927A87]">
                  Completion rate:{' '}
                  <strong className="text-[#D94F89]">
                    {historyData?.selectedDay?.completionPct ?? 0}%
                  </strong>
                </p>
              </div>
              <Badge>
                {historyData?.selectedDay?.completedCount ?? 0}/
                {historyData?.selectedDay?.scheduledTotal ?? 0}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 mb-2">
                  Completed ({historyData?.selectedDay?.completed.length ?? 0})
                </p>
                <div className="flex flex-wrap gap-2">
                  {(historyData?.selectedDay?.completed || []).map((h) => (
                    <Badge key={h.id} variant="success">
                      {FLOWER_EMOJIS[h.flowerType] || '🌸'} {h.title}
                    </Badge>
                  ))}
                  {(historyData?.selectedDay?.completed.length ?? 0) === 0 && (
                    <p className="text-xs text-[#927A87]">No habits completed on this date.</p>
                  )}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-600 mb-2">
                  Missed ({historyData?.selectedDay?.missed.length ?? 0})
                </p>
                <div className="flex flex-wrap gap-2">
                  {(historyData?.selectedDay?.missed || []).map((h) => (
                    <Badge key={h.id} variant="danger">
                      {h.title}
                    </Badge>
                  ))}
                  {(historyData?.selectedDay?.missed.length ?? 0) === 0 && (
                    <p className="text-xs text-[#927A87]">No missed scheduled habits.</p>
                  )}
                </div>
              </div>

              {(historyData?.selectedDay?.unscheduled.length ?? 0) > 0 && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#927A87] mb-2">
                    Unscheduled
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {historyData!.selectedDay.unscheduled.map((h) => (
                      <Badge key={h.id} variant="soft">
                        {h.title}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Create / Edit Habit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingHabit ? 'Edit Habit ୨୧' : 'Plant a New Habit 🌱'}
        maxWidth="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Habit Name"
            required
            placeholder="Drink 2.5L water / Evening skincare"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Textarea
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="WELLNESS">Wellness</option>
              <option value="SKINCARE">Skincare</option>
              <option value="FITNESS">Fitness</option>
              <option value="STUDY">Study</option>
              <option value="MINDFULNESS">Mindfulness</option>
            </Select>
            <Select
              label="Flower Icon"
              value={flowerType}
              onChange={(e) => setFlowerType(e.target.value)}
            >
              <option value="peony">Peony 🌸</option>
              <option value="rose">Rose 🌹</option>
              <option value="tulip">Tulip 🌷</option>
              <option value="cherry_blossom">Hibiscus 🌺</option>
              <option value="daisy">Daisy 🌼</option>
              <option value="lotus">Lotus 🪷</option>
            </Select>
            <Select
              label="Frequency"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as 'DAILY' | 'WEEKDAYS' | 'CUSTOM')}
            >
              <option value="DAILY">Daily</option>
              <option value="WEEKDAYS">Weekdays (Mon–Fri)</option>
              <option value="CUSTOM">Selected Weekdays</option>
            </Select>
          </div>

          {frequency === 'CUSTOM' && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#493641]">Select Scheduled Weekdays</p>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS.map((day) => {
                  const active = scheduledDays.includes(day);
                  return (
                    <button
                      type="button"
                      key={day}
                      onClick={() => toggleDayChoice(day)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        active
                          ? 'bg-[#D94F89] text-white'
                          : 'bg-[#FFF5F8] border border-[#F2D7E2] text-[#493641]'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Start Date"
              type="date"
              value={startDateKey}
              onChange={(e) => setStartDateKey(e.target.value)}
            />
            <Input
              label="Daily Target"
              type="number"
              min={1}
              max={20}
              value={dailyTarget}
              onChange={(e) => setDailyTarget(e.target.value)}
            />
            <Input
              label="Reminder Time"
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#493641]">Accent Color</p>
            <div className="flex gap-2">
              {COLOR_OPTIONS.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setColor(c)}
                  style={{ backgroundColor: c }}
                  aria-label={`Color ${c}`}
                  className={`h-7 w-7 rounded-full cursor-pointer ${
                    color === c ? 'ring-2 ring-[#493641] ring-offset-2' : ''
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saveMutation.isPending}>
              {editingHabit ? 'Save Changes ୨୧' : 'Plant Habit ✿'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
