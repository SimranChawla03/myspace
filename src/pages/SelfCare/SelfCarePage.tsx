import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Sparkles, Sun, Moon, Plus, CheckCircle2, Circle, ShoppingBag } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Input, Select } from '@/components/common/Input';
import { api } from '@/services/api';
import { useUIStore } from '@/store/uiStore';

interface SelfCareOverview {
  routines: Array<{
    id: string;
    period: 'MORNING' | 'NIGHT' | 'WEEKLY';
    stepTitle: string;
    category: string;
    isCompleted: boolean;
  }>;
  products: Array<{
    id: string;
    name: string;
    brand?: string | null;
    category: string;
    routineTime: string;
    inStock: boolean;
    onShoppingList: boolean;
  }>;
  wellnessLogs: Array<{
    id: string;
    logDate: string;
    mood: string;
    energy: number;
    affirmation?: string | null;
    cycleDay?: number | null;
  }>;
}

export function SelfCarePage() {
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  const [stepTitle, setStepTitle] = useState('');
  const [period, setPeriod] = useState<'MORNING' | 'NIGHT' | 'WEEKLY'>('MORNING');
  const [prodName, setProdName] = useState('');
  const [prodBrand, setProdBrand] = useState('');
  const [mood, setMood] = useState('PEACEFUL');
  const [energy, setEnergy] = useState(4);
  const [cycleDay, setCycleDay] = useState('');

  const { data } = useQuery({
    queryKey: ['self-care'],
    queryFn: () => api.get<SelfCareOverview>('/self-care'),
  });

  const addRoutine = useMutation({
    mutationFn: () => api.post('/self-care/routines', { period, stepTitle }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['self-care'] });
      setStepTitle('');
    },
  });

  const toggleRoutine = useMutation({
    mutationFn: (id: string) => api.patch(`/self-care/routines/${id}/toggle`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['self-care'] }),
  });

  const addProduct = useMutation({
    mutationFn: () =>
      api.post('/self-care/products', { name: prodName, brand: prodBrand || null }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['self-care'] });
      setProdName('');
      setProdBrand('');
      addToast({ title: 'Added to Skincare Inventory ✨' });
    },
  });

  const toggleStock = useMutation({
    mutationFn: (id: string) => api.patch(`/self-care/products/${id}/toggle`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['self-care'] }),
  });

  const saveWellness = useMutation({
    mutationFn: () =>
      api.post('/self-care/wellness', {
        mood,
        energy,
        ...(cycleDay ? { cycleDay: Number(cycleDay) } : {}),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['self-care'] });
      addToast({ title: 'Wellness check-in saved ୨୧' });
    },
  });

  const morningSteps = (data?.routines || []).filter((r) => r.period === 'MORNING');
  const nightSteps = (data?.routines || []).filter((r) => r.period === 'NIGHT');

  return (
    <div className="space-y-6">
      {/* Wellness Check-In */}
      <Card className="p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="grid gap-3 sm:grid-cols-3 flex-1">
            <Select label="Today's Mood" value={mood} onChange={(e) => setMood(e.target.value)}>
              <option value="PEACEFUL">Peaceful 🌸</option>
              <option value="HAPPY">Happy ✨</option>
              <option value="ENERGIZED">Energized 💪</option>
              <option value="COZY">Cozy ☕</option>
              <option value="TIRED">Need Rest 🌙</option>
            </Select>
            <div>
              <label className="block text-xs font-medium mb-1.5">Energy ({energy}/5)</label>
              <input
                type="range"
                min={1}
                max={5}
                value={energy}
                onChange={(e) => setEnergy(Number(e.target.value))}
                className="w-full accent-[#D94F89] mt-2"
              />
            </div>
            <Input
              label="Private Cycle Day (Optional)"
              type="number"
              min={1}
              max={45}
              placeholder="e.g. 14"
              value={cycleDay}
              onChange={(e) => setCycleDay(e.target.value)}
            />
          </div>
          <Button onClick={() => saveWellness.mutate()} isLoading={saveWellness.isPending}>
            <Sparkles className="h-4 w-4" /> Save Mood Log
          </Button>
        </div>
      </Card>

      {/* Morning & Night Routines */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sun className="h-5 w-5 text-[#D94F89]" /> Morning Routine
            </CardTitle>
            <Badge>{morningSteps.filter((s) => s.isCompleted).length}/{morningSteps.length}</Badge>
          </CardHeader>
          <CardContent className="space-y-2">
            {morningSteps.map((s) => (
              <button
                key={s.id}
                onClick={() => toggleRoutine.mutate(s.id)}
                className="flex w-full items-center gap-2.5 rounded-xl border border-[#F2D7E2] p-2.5 text-left text-sm cursor-pointer hover:bg-[#FFF5F8]"
              >
                {s.isCompleted ? (
                  <CheckCircle2 className="h-4 w-4 text-[#D94F89]" />
                ) : (
                  <Circle className="h-4 w-4 text-[#E98BB1]" />
                )}
                <span className={s.isCompleted ? 'line-through text-[#927A87]' : ''}>
                  {s.stepTitle}
                </span>
              </button>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Moon className="h-5 w-5 text-[#D94F89]" /> Night Routine
            </CardTitle>
            <Badge>{nightSteps.filter((s) => s.isCompleted).length}/{nightSteps.length}</Badge>
          </CardHeader>
          <CardContent className="space-y-2">
            {nightSteps.map((s) => (
              <button
                key={s.id}
                onClick={() => toggleRoutine.mutate(s.id)}
                className="flex w-full items-center gap-2.5 rounded-xl border border-[#F2D7E2] p-2.5 text-left text-sm cursor-pointer hover:bg-[#FFF5F8]"
              >
                {s.isCompleted ? (
                  <CheckCircle2 className="h-4 w-4 text-[#D94F89]" />
                ) : (
                  <Circle className="h-4 w-4 text-[#E98BB1]" />
                )}
                <span className={s.isCompleted ? 'line-through text-[#927A87]' : ''}>
                  {s.stepTitle}
                </span>
              </button>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Add Routine Step + Skincare Inventory */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="font-display text-lg font-semibold mb-3">Add Routine Step</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (stepTitle.trim()) addRoutine.mutate();
            }}
            className="flex flex-wrap gap-2"
          >
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as typeof period)}
              className="h-10 rounded-xl border border-[#F2D7E2] px-3 text-xs"
            >
              <option value="MORNING">Morning</option>
              <option value="NIGHT">Night</option>
            </select>
            <input
              value={stepTitle}
              onChange={(e) => setStepTitle(e.target.value)}
              placeholder="e.g., Vitamin C Serum + SPF 50"
              className="h-10 flex-1 rounded-xl border border-[#F2D7E2] px-3 text-sm"
            />
            <Button type="submit">
              <Plus className="h-4 w-4" /> Add
            </Button>
          </form>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-[#D94F89]" /> Skincare &amp; Haircare Inventory
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (prodName.trim()) addProduct.mutate();
              }}
              className="flex gap-2"
            >
              <input
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder="Product name"
                className="h-9 flex-1 rounded-xl border border-[#F2D7E2] px-3 text-xs"
              />
              <input
                value={prodBrand}
                onChange={(e) => setProdBrand(e.target.value)}
                placeholder="Brand"
                className="h-9 w-28 rounded-xl border border-[#F2D7E2] px-3 text-xs"
              />
              <Button size="sm" type="submit">
                Add
              </Button>
            </form>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {(data?.products || []).map((p) => (
                <div
                  key={p.id}
                  onClick={() => toggleStock.mutate(p.id)}
                  className="flex items-center justify-between rounded-xl border border-[#F2D7E2] px-3 py-2 text-xs cursor-pointer"
                >
                  <span>
                    <strong className="text-[#493641]">{p.name}</strong>{' '}
                    {p.brand && <span className="text-[#927A87]">({p.brand})</span>}
                  </span>
                  <Badge variant={p.inStock ? 'success' : 'warning'}>
                    {p.inStock ? 'In Stock' : 'Restock List'}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
