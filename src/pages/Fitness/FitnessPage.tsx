import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Dumbbell,
  Droplets,
  Plus,
  Timer,
  CheckCircle2,
  Trash2,
  Utensils,
  Moon,
  Footprints,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Input, Select } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { api } from '@/services/api';
import { useUIStore } from '@/store/uiStore';
import { formatDate } from '@/utils/formatters';

interface FitnessOverview {
  workouts: Array<{
    id: string;
    title: string;
    dayOfWeek?: string | null;
    category: string;
    durationMins: number;
    completedAt?: string | null;
    exercises: Array<{
      id: string;
      sets: number;
      reps: number;
      weightKg?: number | null;
      isPR: boolean;
      exercise: { name: string; muscleGroup: string };
    }>;
  }>;
  exercises: Array<{ id: string; name: string; muscleGroup: string }>;
  logs: Array<{
    id: string;
    logDate: string;
    steps: number;
    cardioMins: number;
    weightKg?: number | null;
    waterMl: number;
    sleepHours?: number | null;
    isRestDay: boolean;
  }>;
  meals: Array<{
    id: string;
    mealType: string;
    name: string;
    calories: number;
    proteinG: number;
    logDate: string;
  }>;
}

export function FitnessPage() {
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  const [tab, setTab] = useState<'workouts' | 'tracking' | 'meals'>('workouts');
  const [workoutModal, setWorkoutModal] = useState(false);
  const [mealModal, setMealModal] = useState(false);

  // Rest timer state
  const [restSecs, setRestSecs] = useState(60);
  const [timerRunning, setTimerRunning] = useState(false);

  // Workout form
  const [wTitle, setWTitle] = useState('');
  const [wCategory, setWCategory] = useState('STRENGTH');
  const [wDay, setWDay] = useState('MONDAY');
  const [wDuration, setWDuration] = useState('45');

  // Daily log form
  const [steps, setSteps] = useState('8000');
  const [weightKg, setWeightKg] = useState('');
  const [sleepHours, setSleepHours] = useState('7.5');
  const [cardioMins, setCardioMins] = useState('20');

  // Meal form
  const [mealType, setMealType] = useState<'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK'>('BREAKFAST');
  const [mealName, setMealName] = useState('');
  const [calories, setCalories] = useState('350');
  const [proteinG, setProteinG] = useState('22');

  useEffect(() => {
    if (!timerRunning) return;
    if (restSecs <= 0) {
      setTimerRunning(false);
      addToast({ title: 'Rest complete! Ready for your next set 💪' });
      return;
    }
    const id = setInterval(() => setRestSecs((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [timerRunning, restSecs, addToast]);

  const { data } = useQuery({
    queryKey: ['fitness'],
    queryFn: () => api.get<FitnessOverview>('/fitness'),
  });

  const createWorkoutMutation = useMutation({
    mutationFn: () =>
      api.post('/fitness/workouts', {
        title: wTitle,
        category: wCategory,
        dayOfWeek: wDay,
        durationMins: Number(wDuration),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fitness'] });
      setWorkoutModal(false);
      setWTitle('');
      addToast({ title: 'Workout routine added ୨୧' });
    },
  });

  const toggleWorkoutComplete = useMutation({
    mutationFn: (id: string) => api.patch(`/fitness/workouts/${id}/complete`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fitness'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      addToast({ title: 'Workout status updated ✨' });
    },
  });

  const deleteWorkout = useMutation({
    mutationFn: (id: string) => api.delete(`/fitness/workouts/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['fitness'] }),
  });

  const saveLogMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.post('/fitness/logs', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fitness'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      addToast({ title: 'Fitness check-in saved ✿' });
    },
  });

  const createMealMutation = useMutation({
    mutationFn: () =>
      api.post('/fitness/meals', {
        mealType,
        name: mealName,
        calories: Number(calories),
        proteinG: Number(proteinG),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fitness'] });
      setMealModal(false);
      setMealName('');
      addToast({ title: 'Meal logged 🍓' });
    },
  });

  const deleteMeal = useMutation({
    mutationFn: (id: string) => api.delete(`/fitness/meals/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['fitness'] }),
  });

  const todayLog = data?.logs?.[0];
  const chartData = (data?.logs || [])
    .slice()
    .reverse()
    .map((l) => ({
      date: formatDate(l.logDate, 'MM/dd'),
      steps: l.steps,
      weight: l.weightKg ?? null,
    }));

  const totalCaloriesToday = (data?.meals || []).reduce((s, m) => s + m.calories, 0);
  const totalProteinToday = (data?.meals || []).reduce((s, m) => s + m.proteinG, 0);

  return (
    <div className="space-y-6">
      {/* Top Quick Metrics & Rest Timer */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[#927A87]">
            <span>Water Today</span>
            <Droplets className="h-4 w-4 text-[#D94F89]" />
          </div>
          <p className="mt-1 font-display text-2xl font-bold">{todayLog?.waterMl ?? 0} ml</p>
          <Button
            size="sm"
            variant="secondary"
            className="mt-2 w-full"
            onClick={() => saveLogMutation.mutate({ addWaterMl: 250 })}
          >
            +250 ml
          </Button>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[#927A87]">
            <span>Steps &amp; Cardio</span>
            <Footprints className="h-4 w-4 text-[#D94F89]" />
          </div>
          <p className="mt-1 font-display text-2xl font-bold">
            {(todayLog?.steps ?? 0).toLocaleString()}
          </p>
          <p className="text-xs text-[#927A87] mt-1">{todayLog?.cardioMins ?? 0} mins cardio</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[#927A87]">
            <span>Sleep &amp; Recovery</span>
            <Moon className="h-4 w-4 text-[#D94F89]" />
          </div>
          <p className="mt-1 font-display text-2xl font-bold">{todayLog?.sleepHours ?? '—'} hrs</p>
          <p className="text-xs text-[#927A87] mt-1">
            {todayLog?.isRestDay ? 'Rest Day ✿' : 'Active Day'}
          </p>
        </Card>

        <Card className="p-4 bg-[#FFF5F8]">
          <div className="flex items-center justify-between text-xs text-[#927A87]">
            <span>Rest Timer</span>
            <Timer className="h-4 w-4 text-[#D94F89]" />
          </div>
          <p className="mt-1 font-display text-2xl font-bold text-[#D94F89]">{restSecs}s</p>
          <div className="mt-2 flex gap-2">
            <Button
              size="sm"
              className="flex-1"
              onClick={() => setTimerRunning((r) => !r)}
            >
              {timerRunning ? 'Pause' : 'Start'}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setTimerRunning(false);
                setRestSecs(60);
              }}
            >
              Reset
            </Button>
          </div>
        </Card>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {[
            { id: 'workouts', label: 'Workout Planner' },
            { id: 'tracking', label: 'Body, Steps & Progress' },
            { id: 'meals', label: 'Meals & Protein' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium cursor-pointer ${
                tab === t.id
                  ? 'bg-[#D94F89] text-white'
                  : 'bg-white border border-[#F2D7E2] text-[#493641]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {tab === 'workouts' && (
          <Button size="sm" onClick={() => setWorkoutModal(true)}>
            <Plus className="h-4 w-4" /> Add Workout
          </Button>
        )}
        {tab === 'meals' && (
          <Button size="sm" onClick={() => setMealModal(true)}>
            <Plus className="h-4 w-4" /> Log Meal
          </Button>
        )}
      </div>

      {tab === 'workouts' && (
        <div className="grid gap-4 md:grid-cols-2">
          {(data?.workouts || []).map((w) => (
            <Card key={w.id} hoverable>
              <CardHeader>
                <div>
                  <div className="flex items-center gap-2">
                    <Badge>{w.category}</Badge>
                    {w.dayOfWeek && <Badge variant="soft">{w.dayOfWeek}</Badge>}
                  </div>
                  <CardTitle className="mt-1 flex items-center gap-2">
                    <Dumbbell className="h-4 w-4 text-[#D94F89]" />
                    {w.title}
                  </CardTitle>
                </div>
                <button
                  onClick={() => deleteWorkout.mutate(w.id)}
                  className="text-[#927A87] hover:text-rose-600 p-1"
                  aria-label="Delete workout"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-[#927A87]">Duration: {w.durationMins} minutes</p>
                <div className="flex items-center justify-between pt-2 border-t border-[#F2D7E2]">
                  <span className="text-xs text-[#927A87]">
                    {w.completedAt ? `Completed ${formatDate(w.completedAt)}` : 'Not logged yet'}
                  </span>
                  <Button
                    size="sm"
                    variant={w.completedAt ? 'secondary' : 'primary'}
                    onClick={() => toggleWorkoutComplete.mutate(w.id)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {w.completedAt ? 'Completed' : 'Mark Done'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === 'tracking' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="p-5 lg:col-span-5">
            <h3 className="font-display text-lg font-semibold mb-4">Daily Fitness Check-In</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveLogMutation.mutate({
                  steps: Number(steps),
                  cardioMins: Number(cardioMins),
                  sleepHours: Number(sleepHours),
                  ...(weightKg ? { weightKg: Number(weightKg) } : {}),
                });
              }}
              className="space-y-3"
            >
              <Input label="Steps" type="number" value={steps} onChange={(e) => setSteps(e.target.value)} />
              <Input
                label="Cardio (mins)"
                type="number"
                value={cardioMins}
                onChange={(e) => setCardioMins(e.target.value)}
              />
              <Input
                label="Sleep (hours)"
                type="number"
                step="0.5"
                value={sleepHours}
                onChange={(e) => setSleepHours(e.target.value)}
              />
              <Input
                label="Weight (kg - optional)"
                type="number"
                step="0.1"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
              />
              <Button type="submit" className="w-full" isLoading={saveLogMutation.isPending}>
                Save Daily Log
              </Button>
            </form>
          </Card>

          <Card className="p-5 lg:col-span-7">
            <h3 className="font-display text-lg font-semibold mb-4">Steps Progress Chart</h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F2D7E2" />
                  <XAxis dataKey="date" stroke="#927A87" fontSize={12} />
                  <YAxis stroke="#927A87" fontSize={12} />
                  <Tooltip />
                  <Line type="monotone" dataKey="steps" stroke="#D94F89" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {tab === 'meals' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 sm:w-96">
            <Card className="p-4">
              <p className="text-xs text-[#927A87]">Est. Calories</p>
              <p className="font-display text-2xl font-bold text-[#D94F89]">{totalCaloriesToday} kcal</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[#927A87]">Protein</p>
              <p className="font-display text-2xl font-bold text-[#493641]">{totalProteinToday}g</p>
            </Card>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {(data?.meals || []).map((m) => (
              <Card key={m.id} className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FCE4ED] text-[#D94F89]">
                    <Utensils className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#493641]">{m.name}</p>
                    <p className="text-xs text-[#927A87]">
                      {m.mealType} • {m.calories} kcal • {m.proteinG}g protein
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => deleteMeal.mutate(m.id)}
                  className="text-[#927A87] hover:text-rose-600 p-1"
                  aria-label="Delete meal"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </Card>
            ))}
          </div>
        </div>
      )}

      <Modal open={workoutModal} onClose={() => setWorkoutModal(false)} title="Create Workout Routine">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createWorkoutMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Routine Name"
            required
            placeholder="Glutes & Core Pilates"
            value={wTitle}
            onChange={(e) => setWTitle(e.target.value)}
          />
          <div className="grid grid-cols-3 gap-3">
            <Select label="Category" value={wCategory} onChange={(e) => setWCategory(e.target.value)}>
              <option value="STRENGTH">Strength</option>
              <option value="PILATES">Pilates</option>
              <option value="CARDIO">Cardio</option>
              <option value="YOGA">Yoga</option>
            </Select>
            <Select label="Day" value={wDay} onChange={(e) => setWDay(e.target.value)}>
              {['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'].map(
                (d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ),
              )}
            </Select>
            <Input
              label="Mins"
              type="number"
              value={wDuration}
              onChange={(e) => setWDuration(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setWorkoutModal(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createWorkoutMutation.isPending}>
              Save Workout
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={mealModal} onClose={() => setMealModal(false)} title="Log Meal 🍓">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMealMutation.mutate();
          }}
          className="space-y-4"
        >
          <Select
            label="Meal Type"
            value={mealType}
            onChange={(e) => setMealType(e.target.value as typeof mealType)}
          >
            <option value="BREAKFAST">Breakfast</option>
            <option value="LUNCH">Lunch</option>
            <option value="DINNER">Dinner</option>
            <option value="SNACK">Snack</option>
          </Select>
          <Input
            label="Meal Name"
            required
            placeholder="Greek yogurt berry bowl"
            value={mealName}
            onChange={(e) => setMealName(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Calories (kcal)"
              type="number"
              value={calories}
              onChange={(e) => setCalories(e.target.value)}
            />
            <Input
              label="Protein (g)"
              type="number"
              value={proteinG}
              onChange={(e) => setProteinG(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setMealModal(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createMealMutation.isPending}>
              Save Meal
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
