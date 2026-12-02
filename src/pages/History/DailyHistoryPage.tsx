import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Circle,
  BookOpen,
  Dumbbell,
  Flower2,
  Sparkles,
  Calendar as CalendarIcon,
  ArrowRightCircle,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { ProgressRing } from '@/components/common/ProgressRing';
import { Skeleton } from '@/components/common/EmptyState';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import {
  DEFAULT_TIMEZONE,
  formatDateKey,
  getLocalDateKey,
  shiftDateKey,
} from '@/utils/dateTime';
import type { ComputedDaySummary } from '@/types';

interface MonthDayIndicator {
  dateKey: string;
  plannedCount: number;
  completedCount: number;
  unfinishedCount: number;
  postponedCount: number;
  completionRate: number;
  studyMinutes: number;
  workoutCompleted: boolean;
  habitsCompleted: number;
  habitsTotal: number;
  productivityPct: number;
  indicator: 'PRODUCTIVE' | 'PARTIAL' | 'NONE';
}

export function DailyHistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const userTimezone =
    useAuthStore((s) => s.user?.profile?.timezone) || DEFAULT_TIMEZONE;
  const todayKey = getLocalDateKey(new Date(), userTimezone);
  const defaultSelected = searchParams.get('date') || shiftDateKey(todayKey, -1);

  const [selectedDate, setSelectedDate] = useState(defaultSelected);
  const [activeMonth, setActiveMonth] = useState(defaultSelected.slice(0, 7));

  useEffect(() => {
    const qp = searchParams.get('date');
    if (qp && /^\d{4}-\d{2}-\d{2}$/.test(qp)) {
      setSelectedDate(qp);
      setActiveMonth(qp.slice(0, 7));
    }
  }, [searchParams]);

  const selectDate = (key: string) => {
    setSelectedDate(key);
    setSearchParams({ date: key });
  };

  const changeMonth = (delta: number) => {
    const [y, m] = activeMonth.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
    setActiveMonth(dt.toISOString().slice(0, 7));
  };

  const { data: monthData, isLoading: loadingMonth } = useQuery({
    queryKey: ['daily-history', 'month', activeMonth, userTimezone],
    queryFn: () =>
      api.get<{ month: string; todayKey: string; days: MonthDayIndicator[] }>(
        `/history/month?month=${activeMonth}&tz=${encodeURIComponent(userTimezone)}`,
      ),
  });

  const { data: dayData, isLoading: loadingDay } = useQuery({
    queryKey: ['daily-history', 'day', selectedDate, userTimezone],
    queryFn: () =>
      api.get<{ summary: ComputedDaySummary }>(
        `/history/day/${selectedDate}?tz=${encodeURIComponent(userTimezone)}`,
      ),
  });

  const [year, month] = activeMonth.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstDayWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(); // 0=Sun
  const dayMap = new Map((monthData?.days || []).map((d) => [d.dateKey, d]));

  const summary = dayData?.summary;

  return (
    <div className="space-y-6">
      <Card className="p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#493641]">
            Daily History &amp; Archive ୨୧
          </h2>
          <p className="text-xs text-[#927A87] mt-0.5">
            Browse any past calendar day to inspect tasks, study hours, workouts, and habits.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            max={todayKey}
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) {
                selectDate(e.target.value);
                setActiveMonth(e.target.value.slice(0, 7));
              }
            }}
            className="h-9 rounded-xl border border-[#F2D7E2] bg-white px-3 text-xs font-medium text-[#493641]"
          />
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Monthly Calendar with Indicators */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarIcon className="h-4 w-4 text-[#D94F89]" />
              {formatDateKey(`${activeMonth}-01`, 'MMMM yyyy')}
            </CardTitle>
            <div className="flex items-center gap-1">
              <Button size="sm" variant="ghost" onClick={() => changeMonth(-1)} aria-label="Previous month">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="ghost" onClick={() => changeMonth(1)} aria-label="Next month">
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

            {loadingMonth ? (
              <Skeleton className="h-56" />
            ) : (
              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: firstDayWeekday }).map((_, i) => (
                  <div key={`empty-${i}`} />
                ))}
                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const dayNum = idx + 1;
                  const key = `${activeMonth}-${String(dayNum).padStart(2, '0')}`;
                  const info = dayMap.get(key);
                  const isFuture = key > todayKey;
                  const isSelected = key === selectedDate;

                  let bgClass = 'bg-[#EFEAEF] text-[#927A87]'; // Muted grey: no activity
                  if (info?.indicator === 'PRODUCTIVE') {
                    bgClass = 'bg-[#D94F89] text-white';
                  } else if (info?.indicator === 'PARTIAL') {
                    bgClass = 'bg-[#F8CFE0] text-[#493641]';
                  }
                  if (isFuture) {
                    bgClass = 'bg-white border border-dashed border-[#F2D7E2] text-[#927A87]/50';
                  }

                  return (
                    <button
                      key={key}
                      disabled={isFuture}
                      onClick={() => selectDate(key)}
                      title={
                        info
                          ? `${key}: ${info.productivityPct}% productivity (${info.completedCount}/${info.plannedCount} tasks)`
                          : key
                      }
                      className={`flex h-10 flex-col items-center justify-center rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed ${bgClass} ${
                        isSelected ? 'ring-2 ring-[#493641] ring-offset-2 scale-105' : ''
                      }`}
                    >
                      <span>{dayNum}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Legend */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F2D7E2] pt-3 text-[11px] text-[#927A87]">
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full bg-[#D94F89]" /> Productive Day
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full bg-[#F8CFE0]" /> Partial Progress
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full bg-[#EFEAEF]" /> No Activity
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Detailed Selected Day Summary */}
        <div className="space-y-6 lg:col-span-7">
          {loadingDay || !summary ? (
            <Skeleton className="h-96" />
          ) : (
            <Card>
              <CardHeader>
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#D94F89] font-medium">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{summary.dateKey === todayKey ? 'Today' : 'Historical Record'}</span>
                  </div>
                  <CardTitle className="mt-0.5">
                    {formatDateKey(summary.dateKey, 'EEEE, MMMM d, yyyy')}
                  </CardTitle>
                </div>
                <Badge variant="pink">{summary.completionRate}% tasks done</Badge>
              </CardHeader>

              <CardContent className="space-y-6">
                {/* Productivity Ring + Key Metrics */}
                <div className="flex flex-col sm:flex-row items-center gap-6 rounded-2xl border border-[#F2D7E2] bg-[#FFF5F8]/70 p-4">
                  <ProgressRing
                    value={summary.productivityPct}
                    size={112}
                    label="Productivity"
                  />
                  <div className="grid flex-1 grid-cols-2 gap-3 w-full">
                    <div className="rounded-xl bg-white border border-[#F2D7E2] p-3">
                      <p className="text-[11px] text-[#927A87]">Planned / Done</p>
                      <p className="font-display text-lg font-bold text-[#493641]">
                        {summary.completedCount}/{summary.plannedCount}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white border border-[#F2D7E2] p-3">
                      <p className="text-[11px] text-[#927A87] flex items-center gap-1">
                        <BookOpen className="h-3 w-3 text-[#D94F89]" /> Study
                      </p>
                      <p className="font-display text-lg font-bold text-[#493641]">
                        {summary.studyHours}h ({summary.studyMinutes}m)
                      </p>
                    </div>
                    <div className="rounded-xl bg-white border border-[#F2D7E2] p-3">
                      <p className="text-[11px] text-[#927A87] flex items-center gap-1">
                        <Dumbbell className="h-3 w-3 text-[#D94F89]" /> Workout
                      </p>
                      <p className="font-display text-lg font-bold text-[#493641]">
                        {summary.workoutCompleted ? `${summary.workoutMinutes}m ✓` : 'None'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white border border-[#F2D7E2] p-3">
                      <p className="text-[11px] text-[#927A87] flex items-center gap-1">
                        <Flower2 className="h-3 w-3 text-[#D94F89]" /> Habits
                      </p>
                      <p className="font-display text-lg font-bold text-[#493641]">
                        {summary.habitsCompleted}/{summary.habitsTotal}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Task Lists: Completed, Unfinished, Postponed */}
                <div className="space-y-4">
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-700 mb-2">
                      Completed Tasks ({summary.completedTasks.length})
                    </h4>
                    {summary.completedTasks.length > 0 ? (
                      <div className="space-y-1.5">
                        {summary.completedTasks.map((t) => (
                          <div
                            key={t.id}
                            className="flex items-center justify-between rounded-xl border border-[#F2D7E2] px-3.5 py-2 text-sm"
                          >
                            <span className="flex items-center gap-2">
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                              {t.title}
                            </span>
                            <Badge variant="success">{t.priority}</Badge>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[#927A87]">No tasks completed on this date.</p>
                    )}
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#D94F89] mb-2">
                      Unfinished Tasks ({summary.unfinishedTasks.length})
                    </h4>
                    {summary.unfinishedTasks.length > 0 ? (
                      <div className="space-y-1.5">
                        {summary.unfinishedTasks.map((t) => (
                          <div
                            key={t.id}
                            className="flex items-center justify-between rounded-xl border border-[#F2D7E2] bg-[#FFF5F8]/60 px-3.5 py-2 text-sm"
                          >
                            <span className="flex items-center gap-2">
                              <Circle className="h-4 w-4 text-[#E98BB1]" />
                              {t.title}
                            </span>
                            <Badge variant="pink">{t.status}</Badge>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[#927A87]">No unfinished tasks remaining for this date.</p>
                    )}
                  </div>

                  {summary.postponedTasks.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-700 mb-2">
                        Postponed / Carried Forward ({summary.postponedTasks.length})
                      </h4>
                      <div className="space-y-1.5">
                        {summary.postponedTasks.map((t) => (
                          <div
                            key={t.id}
                            className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/40 px-3.5 py-2 text-sm"
                          >
                            <span className="flex items-center gap-2">
                              <ArrowRightCircle className="h-4 w-4 text-amber-600" />
                              {t.title}
                            </span>
                            <Badge variant="warning">
                              {t.movedToDate
                                ? `Moved to ${formatDateKey(t.movedToDate, 'MMM d')}`
                                : 'Postponed'}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Habits Breakdown */}
                {summary.habitDetails.length > 0 && (
                  <div className="border-t border-[#F2D7E2] pt-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#927A87] mb-2">
                      Habits on {formatDateKey(summary.dateKey, 'MMM d')}
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {summary.habitDetails.map((h) => (
                        <Badge key={h.id} variant={h.completed ? 'success' : 'soft'}>
                          {h.completed ? '🌸' : '•'} {h.title}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
