import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import confetti from 'canvas-confetti';
import {
  Plus,
  Search,
  List,
  LayoutGrid,
  Columns3,
  Calendar as CalendarIcon,
  CheckCircle2,
  Circle,
  Copy,
  Archive,
  Trash2,
  Edit3,
  ArrowRight,
  CalendarClock,
} from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Input, Select, Textarea } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { EmptyState } from '@/components/common/EmptyState';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { useUIStore } from '@/store/uiStore';
import { formatDate, isOverdue } from '@/utils/formatters';
import { DEFAULT_TIMEZONE, formatDateKey, getLocalDateKey } from '@/utils/dateTime';
import type { TaskItem, TaskCategory } from '@/types';

type ViewMode = 'list' | 'grid' | 'kanban' | 'calendar';

export function TasksPage() {
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);
  const tz = useAuthStore((s) => s.user?.profile?.timezone) || DEFAULT_TIMEZONE;
  const todayKey = getLocalDateKey(new Date(), tz);

  const [view, setView] = useState<ViewMode>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [showArchived, setShowArchived] = useState(false);
  const [showBacklogOnly, setShowBacklogOnly] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskItem['priority']>('MEDIUM');
  const [status, setStatus] = useState<TaskItem['status']>('TODO');
  const [dueDate, setDueDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceRule, setRecurrenceRule] = useState('DAILY');
  const [notes, setNotes] = useState('');
  const [subtaskText, setSubtaskText] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['tasks', showArchived],
    queryFn: () =>
      api.get<{ tasks: TaskItem[]; categories: TaskCategory[] }>(
        `/tasks?archived=${showArchived}`,
      ),
  });

  const openCreateModal = () => {
    setEditingTask(null);
    setTitle('');
    setDescription('');
    setPriority('MEDIUM');
    setStatus('TODO');
    setDueDate('');
    setStartTime('');
    setEndTime('');
    setCategoryId('');
    setIsRecurring(false);
    setNotes('');
    setSubtaskText('');
    setModalOpen(true);
  };

  const openEditModal = (t: TaskItem) => {
    setEditingTask(t);
    setTitle(t.title);
    setDescription(t.description || '');
    setPriority(t.priority);
    setStatus(t.status);
    setDueDate(t.scheduledDate || (t.dueDate ? t.dueDate.slice(0, 10) : ''));
    setStartTime(t.startTime || '');
    setEndTime(t.endTime || '');
    setCategoryId(t.categoryId || '');
    setIsRecurring(t.isRecurring);
    setRecurrenceRule(t.recurrenceRule || 'DAILY');
    setNotes(t.notes || '');
    setSubtaskText(t.subtasks.map((s) => s.title).join('\n'));
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const subtasks = subtaskText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => ({ title: s, isCompleted: false }));
      const payload = {
        title,
        description: description || null,
        priority,
        status,
        scheduledDate: dueDate || todayKey,
        dueDate: dueDate || todayKey,
        startTime: startTime || null,
        endTime: endTime || null,
        categoryId: categoryId || null,
        isRecurring,
        recurrenceRule: isRecurring ? recurrenceRule : null,
        notes: notes || null,
        subtasks,
      };
      return editingTask
        ? api.put(`/tasks/${editingTask.id}`, payload)
        : api.post('/tasks', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setModalOpen(false);
      addToast({ title: editingTask ? 'Task updated ୨୧' : 'Task created ୨୧' });
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: (task: TaskItem) =>
      api.put(`/tasks/${task.id}`, {
        status: task.status === 'COMPLETED' ? 'TODO' : 'COMPLETED',
      }),
    onSuccess: (_res, task) => {
      if (task.status !== 'COMPLETED') {
        confetti({ particleCount: 40, spread: 55, colors: ['#D94F89', '#F8CFE0', '#E98BB1'] });
      }
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => api.post(`/tasks/${id}/duplicate`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      addToast({ title: 'Task duplicated' });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (t: TaskItem) => api.put(`/tasks/${t.id}`, { isArchived: !t.isArchived }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      addToast({ title: showArchived ? 'Restored from archive' : 'Moved to archive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/tasks/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['daily-history'] });
      addToast({ title: 'Task deleted' });
    },
  });

  const moveToTodayMutation = useMutation({
    mutationFn: (id: string) =>
      api.post(`/tasks/${id}/carry-forward`, { action: 'MOVE_TO_TODAY' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      addToast({ title: 'Moved to Today ୨୧' });
    },
  });

  const toggleSubtaskMutation = useMutation({
    mutationFn: (subtaskId: string) => api.patch(`/subtasks/${subtaskId}/toggle`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks'] }),
  });

  const allTasks = data?.tasks || [];
  const filteredTasks = allTasks.filter((t) => {
    const matchesSearch =
      !search.trim() ||
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      (t.description || '').toLowerCase().includes(search.toLowerCase());
    const taskOverdue = isOverdue(t.dueDate, t.status);
    const effectiveStatus = taskOverdue && t.status !== 'COMPLETED' ? 'OVERDUE' : t.status;
    const matchesStatus = statusFilter === 'ALL' || effectiveStatus === statusFilter;
    const matchesPriority = priorityFilter === 'ALL' || t.priority === priorityFilter;
    const matchesBacklog = !showBacklogOnly || Boolean(t.inBacklog);
    return matchesSearch && matchesStatus && matchesPriority && matchesBacklog;
  });

  const stats = {
    total: allTasks.length,
    pending: allTasks.filter((t) => t.status === 'TODO' || t.status === 'IN_PROGRESS').length,
    completed: allTasks.filter((t) => t.status === 'COMPLETED').length,
    overdue: allTasks.filter((t) => isOverdue(t.dueDate, t.status)).length,
  };

  return (
    <div className="space-y-6">
      {/* Statistics */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: 'Total Tasks', value: stats.total, color: 'text-[#493641]' },
          { label: 'Pending', value: stats.pending, color: 'text-[#D94F89]' },
          { label: 'Completed', value: stats.completed, color: 'text-emerald-600' },
          { label: 'Overdue', value: stats.overdue, color: 'text-rose-600' },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <p className="text-xs text-[#927A87]">{s.label}</p>
            <p className={`mt-1 font-display text-2xl font-bold ${s.color}`}>{s.value}</p>
          </Card>
        ))}
      </div>

      {/* Controls */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#927A87]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tasks..."
                className="h-9 w-full rounded-xl border border-[#F2D7E2] bg-[#FFF5F8] pl-9 pr-3 text-sm focus:border-[#D94F89] focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-xl border border-[#F2D7E2] bg-white px-3 text-xs font-medium"
            >
              <option value="ALL">All Statuses</option>
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
              <option value="OVERDUE">Overdue</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-9 rounded-xl border border-[#F2D7E2] bg-white px-3 text-xs font-medium"
            >
              <option value="ALL">All Priorities</option>
              <option value="URGENT">Urgent</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>

            <Button
              size="sm"
              variant={showBacklogOnly ? 'primary' : 'outline'}
              onClick={() => setShowBacklogOnly((v) => !v)}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              {showBacklogOnly ? 'Backlog Only' : 'Backlog'}
            </Button>

            <Button
              size="sm"
              variant={showArchived ? 'primary' : 'outline'}
              onClick={() => setShowArchived((v) => !v)}
            >
              <Archive className="h-3.5 w-3.5" />
              {showArchived ? 'Viewing Archive' : 'Archive'}
            </Button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center rounded-xl border border-[#F2D7E2] bg-[#FFF5F8] p-1">
              {[
                { id: 'list', icon: List, label: 'List view' },
                { id: 'grid', icon: LayoutGrid, label: 'Grid view' },
                { id: 'kanban', icon: Columns3, label: 'Kanban view' },
                { id: 'calendar', icon: CalendarIcon, label: 'Calendar view' },
              ].map(({ id, icon: Icon, label }) => (
                <button
                  key={id}
                  onClick={() => setView(id as ViewMode)}
                  aria-label={label}
                  className={`rounded-lg p-1.5 transition-colors cursor-pointer ${
                    view === id
                      ? 'bg-[#D94F89] text-white'
                      : 'text-[#927A87] hover:text-[#D94F89]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>

            <Button size="sm" onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              New Task
            </Button>
          </div>
        </div>
      </Card>

      {/* Views */}
      {isLoading ? (
        <Card className="p-8 text-center text-sm text-[#927A87]">Loading your tasks...</Card>
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          title="No matching tasks"
          description="Create a new task or adjust your filters to see your to-dos."
          actionLabel="Create Task"
          onAction={openCreateModal}
        />
      ) : view === 'kanban' ? (
        <div className="grid gap-4 md:grid-cols-3">
          {(['TODO', 'IN_PROGRESS', 'COMPLETED'] as const).map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col);
            return (
              <Card key={col} className="p-4 bg-[#FFF5F8]/70">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-display font-semibold text-[#493641]">
                    {col.replace('_', ' ')}
                  </h3>
                  <Badge>{colTasks.length}</Badge>
                </div>
                <div className="space-y-3">
                  {colTasks.map((task) => (
                    <Card key={task.id} className="p-3.5 bg-white">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          onClick={() => toggleStatusMutation.mutate(task)}
                          className="text-left font-medium text-sm text-[#493641] hover:text-[#D94F89] cursor-pointer"
                        >
                          {task.title}
                        </button>
                        <Badge variant={task.priority === 'URGENT' ? 'primary' : 'pink'}>
                          {task.priority}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-[#927A87]">
                        Due: {formatDate(task.dueDate)}
                      </p>
                      <div className="mt-2.5 flex gap-1.5">
                        <button
                          onClick={() => openEditModal(task)}
                          className="text-xs text-[#D94F89] hover:underline"
                        >
                          Edit
                        </button>
                        <span className="text-[#F2D7E2]">•</span>
                        <button
                          onClick={() => deleteMutation.mutate(task.id)}
                          className="text-xs text-rose-500 hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    </Card>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      ) : view === 'calendar' ? (
        <Card className="p-5">
          <h3 className="font-display text-lg font-semibold mb-4">Scheduled Tasks by Date</h3>
          <div className="space-y-2.5">
            {filteredTasks
              .slice()
              .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
              .map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-[#F2D7E2] px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <Badge variant="soft">{formatDate(t.dueDate)}</Badge>
                    <span className="text-sm font-medium">{t.title}</span>
                  </div>
                  <Badge>{t.status}</Badge>
                </div>
              ))}
          </div>
        </Card>
      ) : (
        <div className={view === 'grid' ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3' : 'space-y-3'}>
          {filteredTasks.map((task) => {
            const done = task.status === 'COMPLETED';
            return (
              <Card key={task.id} hoverable className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <button
                    onClick={() => toggleStatusMutation.mutate(task)}
                    className="flex items-start gap-3 text-left min-w-0 cursor-pointer"
                  >
                    {done ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#D94F89]" />
                    ) : (
                      <Circle className="mt-0.5 h-5 w-5 shrink-0 text-[#E98BB1]" />
                    )}
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold ${
                          done ? 'line-through text-[#927A87]' : 'text-[#493641]'
                        }`}
                      >
                        {task.title}
                      </p>
                      {task.description && (
                        <p className="mt-0.5 text-xs text-[#927A87] line-clamp-2">
                          {task.description}
                        </p>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => openEditModal(task)}
                      aria-label="Edit task"
                      className="rounded-lg p-1.5 text-[#927A87] hover:bg-[#FCE4ED] hover:text-[#D94F89]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => duplicateMutation.mutate(task.id)}
                      aria-label="Duplicate task"
                      className="rounded-lg p-1.5 text-[#927A87] hover:bg-[#FCE4ED] hover:text-[#D94F89]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => archiveMutation.mutate(task)}
                      aria-label="Archive task"
                      className="rounded-lg p-1.5 text-[#927A87] hover:bg-[#FCE4ED] hover:text-[#D94F89]"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => deleteMutation.mutate(task.id)}
                      aria-label="Delete task"
                      className="rounded-lg p-1.5 text-[#927A87] hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {task.subtasks.length > 0 && (
                  <div className="mt-3 pl-8 space-y-1">
                    {task.subtasks.map((st) => (
                      <button
                        key={st.id}
                        onClick={() => toggleSubtaskMutation.mutate(st.id)}
                        className="flex items-center gap-2 text-xs text-[#927A87] hover:text-[#493641] cursor-pointer"
                      >
                        <span>{st.isCompleted ? '☑' : '☐'}</span>
                        <span className={st.isCompleted ? 'line-through' : ''}>{st.title}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2 pl-8">
                  <Badge variant={task.priority === 'URGENT' ? 'primary' : 'pink'}>
                    {task.priority}
                  </Badge>
                  {task.category && <Badge variant="soft">{task.category.name}</Badge>}
                  {task.inBacklog && <Badge variant="lavender">Backlog</Badge>}
                  {task.wasCarriedForward && task.carriedForwardFrom && (
                    <Badge variant="warning">
                      Carried from {formatDateKey(task.carriedForwardFrom, 'MMM d')}
                    </Badge>
                  )}
                  {(task.scheduledDate || task.dueDate) && (
                    <span
                      className={`text-[11px] ${
                        isOverdue(task.dueDate, task.status)
                          ? 'font-semibold text-rose-600'
                          : 'text-[#927A87]'
                      }`}
                    >
                      {task.scheduledDate
                        ? `Scheduled ${formatDateKey(task.scheduledDate, 'MMM d, yyyy')}`
                        : `Due ${formatDate(task.dueDate)}`}
                    </span>
                  )}
                  {task.status !== 'COMPLETED' &&
                    (task.inBacklog || (task.scheduledDate && task.scheduledDate < todayKey)) && (
                      <button
                        onClick={() => moveToTodayMutation.mutate(task.id)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#FCE4ED] px-2.5 py-0.5 text-[11px] font-medium text-[#D94F89] hover:bg-[#F8CFE0] cursor-pointer"
                      >
                        <ArrowRight className="h-3 w-3" /> Move to Today
                      </button>
                    )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Task Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTask ? 'Edit Task' : 'Create Task ୨୧'}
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
            label="Task Title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Finish database design doc"
          />

          <Textarea
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Notes, links, or context..."
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label="Category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">None</option>
              {(data?.categories || []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select
              label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskItem['priority'])}
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </Select>
            <Select
              label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskItem['status'])}
            >
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Deadline"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
            <Input
              label="Start Time"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
            <Input
              label="End Time"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-medium text-[#493641]">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="rounded border-[#F2D7E2]"
              />
              Recurring task
            </label>
            {isRecurring && (
              <select
                value={recurrenceRule}
                onChange={(e) => setRecurrenceRule(e.target.value)}
                className="h-8 rounded-lg border border-[#F2D7E2] px-2 text-xs"
              >
                <option value="DAILY">Daily</option>
                <option value="WEEKLY">Weekly</option>
                <option value="MONTHLY">Monthly</option>
              </select>
            )}
          </div>

          <Textarea
            label="Subtasks (one per line)"
            value={subtaskText}
            onChange={(e) => setSubtaskText(e.target.value)}
            placeholder={'Draft outline\nReview slides\nSend final PDF'}
          />

          <Textarea
            label="Extra Notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          {editingTask?.histories && editingTask.histories.length > 0 && (
            <div className="rounded-xl border border-[#F2D7E2] bg-[#FFF5F8] p-3 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#927A87]">
                Task History (Original Created: {formatDate(editingTask.createdAt)})
              </p>
              {editingTask.histories.map((h) => (
                <p key={h.id} className="text-xs text-[#493641]">
                  • <strong>{h.action}</strong> {h.note ? `— ${h.note}` : ''}
                </p>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saveMutation.isPending}>
              {editingTask ? 'Save Changes' : 'Create Task ୨୧'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
