import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  CheckSquare,
  CalendarPlus,
  StickyNote,
  Flower2,
  Target,
  Wallet,
  BookHeart,
  X,
} from 'lucide-react';
import { useUIStore } from '@/store/uiStore';
import { Modal } from '@/components/common/Modal';
import { Input, Select, Textarea } from '@/components/common/Input';
import { Button } from '@/components/common/Button';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { DEFAULT_TIMEZONE, getLocalDateKey } from '@/utils/dateTime';
import type { QuickAddAction } from '@/types';

const actions: Array<{
  id: Exclude<QuickAddAction, null>;
  label: string;
  icon: typeof CheckSquare;
}> = [
  { id: 'task', label: 'Create task', icon: CheckSquare },
  { id: 'event', label: 'Add event', icon: CalendarPlus },
  { id: 'note', label: 'Add note', icon: StickyNote },
  { id: 'habit', label: 'Add habit', icon: Flower2 },
  { id: 'goal', label: 'Add goal', icon: Target },
  { id: 'expense', label: 'Add expense', icon: Wallet },
  { id: 'journal', label: 'Write journal entry', icon: BookHeart },
];

export function QuickAddMenu() {
  const queryClient = useQueryClient();
  const {
    quickAddOpen,
    setQuickAddOpen,
    activeQuickAddModal,
    openQuickAddModal,
    addToast,
  } = useUIStore();

  const tz = useAuthStore((s) => s.user?.profile?.timezone) || DEFAULT_TIMEZONE;
  const [title, setTitle] = useState('');
  const [secondary, setSecondary] = useState('');
  const [category, setCategory] = useState('MEDIUM');
  const [amount, setAmount] = useState('');
  const [dateStr, setDateStr] = useState(() => getLocalDateKey(new Date(), tz));

  const resetForm = () => {
    setTitle('');
    setSecondary('');
    setCategory('MEDIUM');
    setAmount('');
    setDateStr(getLocalDateKey(new Date(), tz));
    openQuickAddModal(null);
  };

  const mutation = useMutation({
    mutationFn: async () => {
      if (activeQuickAddModal === 'task') {
        return api.post('/tasks', {
          title,
          description: secondary,
          priority: category,
          scheduledDate: dateStr || getLocalDateKey(new Date(), tz),
          dueDate: dateStr || getLocalDateKey(new Date(), tz),
        });
      }
      if (activeQuickAddModal === 'event') {
        const start = new Date(`${dateStr}T09:00:00`);
        const end = new Date(`${dateStr}T10:00:00`);
        return api.post('/events', {
          title,
          description: secondary,
          category: category === 'MEDIUM' ? 'PERSONAL' : category,
          startAt: start.toISOString(),
          endAt: end.toISOString(),
        });
      }
      if (activeQuickAddModal === 'note') {
        return api.post('/vision-board', {
          type: 'TEXT_CARD',
          category: 'LIFESTYLE',
          title,
          caption: secondary,
          bgColor: '#FCE4ED',
        });
      }
      if (activeQuickAddModal === 'habit') {
        return api.post('/habits', {
          title,
          description: secondary,
          category: 'WELLNESS',
          flowerType: 'rose',
        });
      }
      if (activeQuickAddModal === 'goal') {
        return api.post('/goals', {
          title,
          description: secondary,
          timeframe: 'MONTHLY',
          deadline: dateStr ? new Date(dateStr).toISOString() : null,
        });
      }
      if (activeQuickAddModal === 'expense') {
        return api.post('/finance/transactions', {
          type: 'EXPENSE',
          title,
          amount: Number(amount || 0),
          category: category === 'MEDIUM' ? 'LIFESTYLE' : category,
          txDate: new Date(dateStr).toISOString(),
        });
      }
      return api.post('/journal', {
        title,
        content: secondary || title,
        entryType: 'DAILY',
        mood: 'PEACEFUL',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries();
      addToast({ title: 'Saved to MySpace ୨୧', description: 'Your new item is live.' });
      resetForm();
    },
    onError: (err: Error) => {
      addToast({ title: 'Could not save', description: err.message, variant: 'error' });
    },
  });

  const modalTitles: Record<Exclude<QuickAddAction, null>, string> = {
    task: 'Create New Task',
    event: 'Add Calendar Event',
    note: 'Add Quick Note Card',
    habit: 'Create Daily Habit',
    goal: 'Set a New Goal',
    expense: 'Log an Expense',
    journal: 'Write Journal Entry',
  };

  return (
    <>
      {/* Floating Quick-Add Button */}
      <div className="fixed bottom-20 right-5 lg:bottom-7 lg:right-7 z-40 flex flex-col items-end gap-2">
        <AnimatePresence>
          {quickAddOpen && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.95 }}
              className="w-56 rounded-2xl border border-[#F2D7E2] bg-white p-2 shadow-2xl"
            >
              {actions.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => openQuickAddModal(id)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#493641] transition-colors hover:bg-[#FCE4ED] hover:text-[#D94F89] cursor-pointer"
                >
                  <Icon className="h-4 w-4 text-[#D94F89]" />
                  <span>{label}</span>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <button
          onClick={() => setQuickAddOpen(!quickAddOpen)}
          aria-label="Global quick add"
          className="flex h-13 w-13 items-center justify-center rounded-2xl bg-[#D94F89] text-white shadow-[0_10px_25px_-4px_rgba(217,79,137,0.5)] transition-transform hover:scale-105 active:scale-95 cursor-pointer"
        >
          {quickAddOpen ? <X className="h-6 w-6" /> : <Plus className="h-6 w-6" />}
        </button>
      </div>

      {/* Functional Quick-Add Modal */}
      <Modal
        open={Boolean(activeQuickAddModal)}
        onClose={resetForm}
        title={activeQuickAddModal ? modalTitles[activeQuickAddModal] : ''}
        subtitle="Quickly capture into your MySpace ୨୧ database"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Title"
            required
            placeholder="What's on your mind?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          {activeQuickAddModal === 'expense' && (
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Amount"
                type="number"
                step="0.01"
                required
                placeholder="450"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <Select
                label="Category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="LIFESTYLE">Lifestyle</option>
                <option value="FOOD">Food & Matcha</option>
                <option value="SKINCARE">Skincare</option>
                <option value="SHOPPING">Shopping</option>
                <option value="EDUCATION">Education</option>
                <option value="TRAVEL">Travel</option>
              </Select>
            </div>
          )}

          {(activeQuickAddModal === 'task' ||
            activeQuickAddModal === 'event' ||
            activeQuickAddModal === 'goal') && (
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Date"
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
              />
              {activeQuickAddModal === 'task' && (
                <Select
                  label="Priority"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </Select>
              )}
              {activeQuickAddModal === 'event' && (
                <Select
                  label="Category"
                  value={category === 'MEDIUM' ? 'PERSONAL' : category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="PERSONAL">Personal</option>
                  <option value="COLLEGE">College</option>
                  <option value="GYM">Gym</option>
                  <option value="STUDY">Study</option>
                  <option value="APPOINTMENT">Appointment</option>
                </Select>
              )}
            </div>
          )}

          <Textarea
            label={activeQuickAddModal === 'journal' ? 'Journal Entry' : 'Details / Notes'}
            placeholder="Write softly..."
            value={secondary}
            onChange={(e) => setSecondary(e.target.value)}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={resetForm}>
              Cancel
            </Button>
            <Button type="submit" isLoading={mutation.isPending}>
              Save Item ୨୧
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
