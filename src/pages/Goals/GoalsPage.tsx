import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import confetti from 'canvas-confetti';
import {
  Plus,
  Target,
  CheckCircle2,
  Circle,
  Trash2,
  Sparkles,
  Edit3,
  Trophy,
  Sliders,
  ListChecks,
  X,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Input, Select, Textarea } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { ProgressBar } from '@/components/common/ProgressRing';
import { EmptyState } from '@/components/common/EmptyState';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { useUIStore } from '@/store/uiStore';
import { formatDate } from '@/utils/formatters';
import { DEFAULT_TIMEZONE, getLocalDateKey } from '@/utils/dateTime';
import type { GoalItem } from '@/types';

function GoalCard({
  goal,
  onEdit,
  onDelete,
  onUpdateProgress,
  onToggleMilestone,
  onAddMilestone,
  onDeleteMilestone,
  isUpdating,
}: {
  goal: GoalItem;
  onEdit: (g: GoalItem) => void;
  onDelete: (id: string) => void;
  onUpdateProgress: (id: string, progress: number) => void;
  onToggleMilestone: (milestoneId: string) => void;
  onAddMilestone: (goalId: string, title: string) => void;
  onDeleteMilestone: (milestoneId: string) => void;
  isUpdating: boolean;
}) {
  const [draftProgress, setDraftProgress] = useState(goal.progress);
  const [newStep, setNewStep] = useState('');

  useEffect(() => {
    setDraftProgress(goal.progress);
  }, [goal.progress]);

  const isMilestoneMode =
    goal.trackingMode === 'MILESTONE' ||
    (goal.trackingMode !== 'MANUAL' && goal.milestones.length > 0);

  return (
    <Card hoverable>
      <CardHeader>
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={goal.status === 'COMPLETED' ? 'success' : 'pink'}>
              {goal.status === 'COMPLETED' ? 'Completed' : goal.timeframe}
            </Badge>
            <Badge variant="soft">{goal.category}</Badge>
            <Badge variant="lavender">
              {isMilestoneMode ? 'Milestone-based' : 'Manual %'}
            </Badge>
          </div>
          <CardTitle className="flex items-center gap-2 pt-0.5">
            {goal.status === 'COMPLETED' && <Sparkles className="h-4 w-4 text-[#D94F89] shrink-0" />}
            <span className="truncate">{goal.title}</span>
          </CardTitle>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => onEdit(goal)}
            className="rounded-lg p-1.5 text-[#927A87] hover:bg-[#FCE4ED] hover:text-[#D94F89] cursor-pointer"
            aria-label={`Edit goal ${goal.title}`}
            title="Edit goal"
          >
            <Edit3 className="h-4 w-4" />
          </button>
          <button
            onClick={() => onDelete(goal.id)}
            className="rounded-lg p-1.5 text-[#927A87] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
            aria-label={`Delete goal ${goal.title}`}
            title="Delete goal"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {goal.description && <p className="text-xs text-[#927A87]">{goal.description}</p>}

        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-[#927A87]">Progress</span>
            <span className="font-bold text-[#D94F89]">{goal.progress}%</span>
          </div>
          <ProgressBar
            value={goal.progress}
            color={goal.status === 'COMPLETED' ? '#10b981' : '#D94F89'}
          />
        </div>

        {/* Manual Progress Controls (shown when manual tracking is active) */}
        {!isMilestoneMode && (
          <div className="rounded-xl border border-[#F2D7E2] bg-[#FFF5F8]/70 p-3 space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-[#493641]">
              <span className="flex items-center gap-1">
                <Sliders className="h-3 w-3 text-[#D94F89]" /> Adjust Progress
              </span>
              <span className="text-[#D94F89] font-semibold">{draftProgress}%</span>
            </div>
            <div className="flex items-center gap-2.5">
              <input
                type="range"
                min={0}
                max={100}
                value={draftProgress}
                aria-label={`Progress slider for ${goal.title}`}
                onChange={(e) => setDraftProgress(Number(e.target.value))}
                className="flex-1 accent-[#D94F89]"
              />
              <input
                type="number"
                min={0}
                max={100}
                value={draftProgress}
                aria-label={`Progress percentage for ${goal.title}`}
                onChange={(e) => {
                  const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                  setDraftProgress(val);
                }}
                className="h-8 w-16 rounded-lg border border-[#F2D7E2] bg-white px-2 text-center text-xs font-semibold text-[#493641]"
              />
              <Button
                size="sm"
                disabled={draftProgress === goal.progress || isUpdating}
                onClick={() => onUpdateProgress(goal.id, draftProgress)}
              >
                Update Progress
              </Button>
            </div>
          </div>
        )}

        {/* Milestone-Based Tracking */}
        {isMilestoneMode && (
          <div className="space-y-2 border-t border-[#F2D7E2] pt-3">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#927A87] flex items-center gap-1">
                <ListChecks className="h-3.5 w-3.5 text-[#D94F89]" />
                Milestones ({goal.milestones.filter((m) => m.isCompleted).length}/
                {goal.milestones.length})
              </p>
              <span className="text-[10px] text-[#927A87]">Auto-calculates %</span>
            </div>

            {goal.milestones.length > 0 ? (
              <div className="space-y-1.5">
                {goal.milestones.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2 group">
                    <button
                      onClick={() => onToggleMilestone(m.id)}
                      className="flex flex-1 items-center gap-2.5 text-left text-sm cursor-pointer hover:text-[#D94F89]"
                    >
                      {m.isCompleted ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#D94F89]" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-[#E98BB1]" />
                      )}
                      <span className={m.isCompleted ? 'line-through text-[#927A87]' : ''}>
                        {m.title}
                      </span>
                    </button>
                    <button
                      onClick={() => onDeleteMilestone(m.id)}
                      aria-label={`Remove milestone ${m.title}`}
                      className="opacity-60 hover:opacity-100 text-[#927A87] hover:text-rose-500 p-0.5 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#927A87]">
                No milestones yet. Add steps below to track progress automatically.
              </p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newStep.trim()) return;
                onAddMilestone(goal.id, newStep.trim());
                setNewStep('');
              }}
              className="flex gap-2 pt-1"
            >
              <input
                value={newStep}
                onChange={(e) => setNewStep(e.target.value)}
                placeholder="Add a milestone step..."
                className="h-8 flex-1 rounded-lg border border-[#F2D7E2] px-2.5 text-xs focus:border-[#D94F89] focus:outline-none"
              />
              <Button type="submit" size="sm" variant="secondary">
                Add Step
              </Button>
            </form>
          </div>
        )}

        {goal.notes && (
          <p className="rounded-xl bg-[#FFF5F8] px-3 py-2 text-xs text-[#493641]">
            <span className="font-semibold text-[#D94F89]">Notes:</span> {goal.notes}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#927A87] border-t border-[#F2D7E2]/70 pt-2">
          <span>{goal.startDate ? `Start: ${formatDate(goal.startDate)}` : ''}</span>
          <span>
            {goal.status === 'COMPLETED' && goal.completedAt
              ? `Completed: ${formatDate(goal.completedAt)}`
              : goal.deadline
                ? `Target: ${formatDate(goal.deadline)}`
                : 'No target date'}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

export function GoalsPage() {
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);
  const tz = useAuthStore((s) => s.user?.profile?.timezone) || DEFAULT_TIMEZONE;
  const todayKey = getLocalDateKey(new Date(), tz);

  const [timeframeFilter, setTimeframeFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalItem | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [timeframe, setTimeframe] = useState<GoalItem['timeframe']>('MONTHLY');
  const [category, setCategory] = useState('PERSONAL');
  const [trackingMode, setTrackingMode] = useState<'MANUAL' | 'MILESTONE'>('MANUAL');
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<GoalItem['status']>('ACTIVE');
  const [startDate, setStartDate] = useState(todayKey);
  const [deadline, setDeadline] = useState('');
  const [notes, setNotes] = useState('');
  const [milestonesText, setMilestonesText] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['goals'],
    queryFn: () => api.get<{ goals: GoalItem[] }>('/goals'),
  });

  const openCreateModal = () => {
    setEditingGoal(null);
    setTitle('');
    setDescription('');
    setTimeframe('MONTHLY');
    setCategory('PERSONAL');
    setTrackingMode('MANUAL');
    setProgress(0);
    setStatus('ACTIVE');
    setStartDate(todayKey);
    setDeadline('');
    setNotes('');
    setMilestonesText('');
    setModalOpen(true);
  };

  const openEditModal = (g: GoalItem) => {
    setEditingGoal(g);
    setTitle(g.title);
    setDescription(g.description || '');
    setTimeframe(g.timeframe);
    setCategory(g.category);
    setTrackingMode(
      g.trackingMode === 'MILESTONE' || g.milestones.length > 0 ? 'MILESTONE' : 'MANUAL',
    );
    setProgress(g.progress);
    setStatus(g.status);
    setStartDate(g.startDate ? g.startDate.slice(0, 10) : todayKey);
    setDeadline(g.deadline ? g.deadline.slice(0, 10) : '');
    setNotes(g.notes || '');
    setMilestonesText(g.milestones.map((m) => m.title).join('\n'));
    setModalOpen(true);
  };

  const invalidateGoals = () => {
    queryClient.invalidateQueries({ queryKey: ['goals'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const existingStatusMap = new Map(
        (editingGoal?.milestones || []).map((m) => [m.title, m.isCompleted]),
      );
      const milestones = milestonesText
        .split('\n')
        .map((m) => m.trim())
        .filter(Boolean)
        .map((m) => ({ title: m, isCompleted: existingStatusMap.get(m) ?? false }));

      const payload = {
        title,
        description: description || null,
        timeframe,
        category,
        trackingMode,
        progress: trackingMode === 'MANUAL' ? progress : undefined,
        status: editingGoal ? status : undefined,
        startDate: startDate || null,
        deadline: deadline || null,
        notes: notes || null,
        ...(trackingMode === 'MILESTONE' ? { milestones } : editingGoal ? { milestones: [] } : {}),
      };

      return editingGoal
        ? api.put<{ goal: GoalItem }>(`/goals/${editingGoal.id}`, payload)
        : api.post<{ goal: GoalItem }>('/goals', payload);
    },
    onSuccess: (res) => {
      invalidateGoals();
      setModalOpen(false);
      if (res.goal.status === 'COMPLETED' && editingGoal?.status !== 'COMPLETED') {
        confetti({ particleCount: 70, spread: 70, colors: ['#D94F89', '#F8CFE0', '#E98BB1'] });
        addToast({ title: 'Goal Completed! 🎉', description: `"${res.goal.title}" is 100% done!` });
      } else {
        addToast({ title: editingGoal ? 'Goal updated ୨୧' : 'Goal created ୨୧' });
      }
    },
  });

  const updateProgressMutation = useMutation({
    mutationFn: ({ id, nextProgress }: { id: string; nextProgress: number }) =>
      api.put<{ goal: GoalItem }>(`/goals/${id}`, {
        trackingMode: 'MANUAL',
        progress: nextProgress,
      }),
    onSuccess: (res) => {
      invalidateGoals();
      if (res.goal.status === 'COMPLETED') {
        confetti({ particleCount: 70, spread: 70, colors: ['#D94F89', '#F8CFE0', '#E98BB1'] });
        addToast({ title: 'Goal Achieved! 🎉', description: `"${res.goal.title}" reached 100%!` });
      } else {
        addToast({
          title: 'Progress saved ୨୧',
          description: `Updated to ${res.goal.progress}%`,
        });
      }
    },
  });

  const toggleMilestoneMutation = useMutation({
    mutationFn: (milestoneId: string) =>
      api.patch<{ goal: GoalItem }>(`/milestones/${milestoneId}/toggle`),
    onSuccess: (res) => {
      invalidateGoals();
      if (res.goal.status === 'COMPLETED') {
        confetti({ particleCount: 70, spread: 70, colors: ['#D94F89', '#F8CFE0', '#E98BB1'] });
        addToast({ title: 'Goal Achieved! 🎉', description: `You completed "${res.goal.title}"!` });
      }
    },
  });

  const addMilestoneMutation = useMutation({
    mutationFn: ({ goalId, stepTitle }: { goalId: string; stepTitle: string }) =>
      api.post(`/goals/${goalId}/milestones`, { title: stepTitle }),
    onSuccess: () => {
      invalidateGoals();
      addToast({ title: 'Milestone step added' });
    },
  });

  const deleteMilestoneMutation = useMutation({
    mutationFn: (milestoneId: string) => api.delete(`/milestones/${milestoneId}`),
    onSuccess: () => invalidateGoals(),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/goals/${id}`),
    onSuccess: () => {
      invalidateGoals();
      addToast({ title: 'Goal deleted' });
    },
  });

  const allGoals = data?.goals || [];
  const totalGoals = allGoals.length;
  const completedAll = allGoals.filter((g) => g.status === 'COMPLETED');
  const activeAll = allGoals.filter((g) => g.status !== 'COMPLETED');
  const overallProgress =
    totalGoals > 0
      ? Math.round(allGoals.reduce((sum, g) => sum + g.progress, 0) / totalGoals)
      : 0;

  const filtered = allGoals.filter(
    (g) => timeframeFilter === 'ALL' || g.timeframe === timeframeFilter,
  );
  const activeGoals = filtered.filter((g) => g.status !== 'COMPLETED');
  const completedGoals = filtered.filter((g) => g.status === 'COMPLETED');

  return (
    <div className="space-y-6">
      {/* Goal Analytics Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-[#927A87]">Total Goals</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#493641]">{totalGoals}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#927A87]">Active Goals</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#D94F89]">{activeAll.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#927A87]">Completed Goals</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-600">
            {completedAll.length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#927A87]">Overall Progress</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#D94F89]">{overallProgress}%</p>
        </Card>
      </div>

      {/* Filters & Create */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {['ALL', 'WEEKLY', 'MONTHLY', 'YEARLY', 'SHORT_TERM', 'LONG_TERM'].map((tf) => (
            <button
              key={tf}
              onClick={() => setTimeframeFilter(tf)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                timeframeFilter === tf
                  ? 'bg-[#D94F89] text-white'
                  : 'bg-white border border-[#F2D7E2] text-[#493641] hover:bg-[#FCE4ED]'
              }`}
            >
              {tf.replace('_', ' ')}
            </button>
          ))}
        </div>
        <Button size="sm" onClick={openCreateModal}>
          <Plus className="h-4 w-4" /> New Goal
        </Button>
      </div>

      {isLoading ? (
        <Card className="p-8 text-center text-sm text-[#927A87]">Loading your goals...</Card>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Set your next milestone ୨୧"
          description="Break big dreams into small milestones or track percentage progress directly."
          actionLabel="Create Goal"
          onAction={openCreateModal}
          icon={<Target className="h-6 w-6" />}
        />
      ) : (
        <div className="space-y-8">
          {/* Active Goals Section */}
          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold text-[#493641]">
              Active Goals ({activeGoals.length})
            </h2>
            {activeGoals.length > 0 ? (
              <div className="grid gap-5 md:grid-cols-2">
                {activeGoals.map((goal) => (
                  <GoalCard
                    key={goal.id}
                    goal={goal}
                    onEdit={openEditModal}
                    onDelete={(id) => deleteMutation.mutate(id)}
                    onUpdateProgress={(id, nextProgress) =>
                      updateProgressMutation.mutate({ id, nextProgress })
                    }
                    onToggleMilestone={(mId) => toggleMilestoneMutation.mutate(mId)}
                    onAddMilestone={(goalId, stepTitle) =>
                      addMilestoneMutation.mutate({ goalId, stepTitle })
                    }
                    onDeleteMilestone={(mId) => deleteMilestoneMutation.mutate(mId)}
                    isUpdating={updateProgressMutation.isPending}
                  />
                ))}
              </div>
            ) : (
              <Card className="p-5 text-xs text-[#927A87]">
                All goals in this filter are completed! 🎉
              </Card>
            )}
          </div>

          {/* Completed Goals (Goal History) */}
          {completedGoals.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-display text-lg font-bold text-emerald-700 flex items-center gap-2">
                <Trophy className="h-4 w-4" />
                Completed Goals &amp; History ({completedGoals.length})
              </h2>
              <div className="grid gap-5 md:grid-cols-2">
                {completedGoals.map((goal) => (
                  <GoalCard
                    key={goal.id}
                    goal={goal}
                    onEdit={openEditModal}
                    onDelete={(id) => deleteMutation.mutate(id)}
                    onUpdateProgress={(id, nextProgress) =>
                      updateProgressMutation.mutate({ id, nextProgress })
                    }
                    onToggleMilestone={(mId) => toggleMilestoneMutation.mutate(mId)}
                    onAddMilestone={(goalId, stepTitle) =>
                      addMilestoneMutation.mutate({ goalId, stepTitle })
                    }
                    onDeleteMilestone={(mId) => deleteMilestoneMutation.mutate(mId)}
                    isUpdating={updateProgressMutation.isPending}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Goal Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingGoal ? 'Edit Goal ୨୧' : 'Create New Goal ୨୧'}
        maxWidth="xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Goal Title"
            required
            placeholder="Complete Java DSA Preparation"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label="Timeframe"
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value as GoalItem['timeframe'])}
            >
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
              <option value="YEARLY">Yearly</option>
              <option value="SHORT_TERM">Short-term</option>
              <option value="LONG_TERM">Long-term</option>
            </Select>
            <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="PERSONAL">Personal</option>
              <option value="CAREER">Career</option>
              <option value="FITNESS">Fitness</option>
              <option value="STUDY">Education</option>
              <option value="FINANCE">Finance</option>
            </Select>
            <Select
              label="Tracking Method"
              value={trackingMode}
              onChange={(e) => setTrackingMode(e.target.value as 'MANUAL' | 'MILESTONE')}
            >
              <option value="MANUAL">Manual Percentage (0–100%)</option>
              <option value="MILESTONE">Milestone-Based Auto %</option>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Start Date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              label="Target Completion Date"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </div>

          {trackingMode === 'MANUAL' ? (
            <div className="rounded-xl border border-[#F2D7E2] bg-[#FFF5F8] p-3.5 space-y-2">
              <div className="flex justify-between text-xs font-medium">
                <span>Progress Percentage</span>
                <span className="font-bold text-[#D94F89]">{progress}%</span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={progress}
                  onChange={(e) => setProgress(Number(e.target.value))}
                  className="flex-1 accent-[#D94F89]"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={progress}
                  onChange={(e) =>
                    setProgress(Math.max(0, Math.min(100, Number(e.target.value) || 0)))
                  }
                  className="h-9 w-20 rounded-xl border border-[#F2D7E2] bg-white px-2 text-center text-sm"
                />
              </div>
            </div>
          ) : (
            <Textarea
              label="Milestones (one per line — progress auto-calculates from completed steps)"
              placeholder={'Complete arrays\nComplete strings\nComplete linked lists\nComplete trees\nComplete graphs'}
              value={milestonesText}
              onChange={(e) => setMilestonesText(e.target.value)}
            />
          )}

          {editingGoal && (
            <Select
              label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as GoalItem['status'])}
            >
              <option value="ACTIVE">Active</option>
              <option value="PAUSED">Paused</option>
              <option value="COMPLETED">Completed</option>
            </Select>
          )}

          <Textarea
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <Textarea
            label="Notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Reflections, resources, or reminders..."
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saveMutation.isPending}>
              {editingGoal ? 'Save Changes ୨୧' : 'Save Goal ୨୧'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
