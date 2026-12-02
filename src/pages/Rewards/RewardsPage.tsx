import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Trophy, Coins, Sparkles, Lock, Check } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { ProgressBar } from '@/components/common/ProgressRing';
import { api } from '@/services/api';
import { useUIStore } from '@/store/uiStore';

interface RewardsOverview {
  rewardProfile: {
    points: number;
    coins: number;
    level: number;
    unlockedThemes: string[];
    gardenDecorations: string[];
  };
  allAchievements: Array<{
    id: string;
    code: string;
    title: string;
    description: string;
    points: number;
    coins: number;
  }>;
  userAchievements: Array<{ achievementId: string; unlockedAt: string }>;
}

const SHOP_THEMES = [
  { id: 'strawberry-milk', label: 'Strawberry Milk Theme', cost: 25 },
  { id: 'rose-quartz', label: 'Rose Quartz Theme', cost: 40 },
  { id: 'peony-cream', label: 'Peony Cream Theme', cost: 60 },
];

const SHOP_DECORATIONS = [
  { id: 'butterfly', label: 'Pastel Butterfly 🦋', cost: 15 },
  { id: 'fountain', label: 'Rose Water Fountain ⛲', cost: 35 },
  { id: 'fairy-lights', label: 'Garden Fairy Lights ✨', cost: 50 },
];

export function RewardsPage() {
  const queryClient = useQueryClient();
  const { addToast, setTheme } = useUIStore();

  const { data } = useQuery({
    queryKey: ['rewards'],
    queryFn: () => api.get<RewardsOverview>('/rewards'),
  });

  const unlockMutation = useMutation({
    mutationFn: (payload: { itemType: 'theme' | 'decoration'; itemId: string; cost: number }) =>
      api.post('/rewards/unlock', payload),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['rewards'] });
      if (vars.itemType === 'theme') {
        setTheme(vars.itemId);
      }
      addToast({ title: 'Unlocked! ୨୧', description: 'Enjoy your new customization.' });
    },
    onError: (err: Error) => {
      addToast({ title: 'Cannot unlock yet', description: err.message, variant: 'error' });
    },
  });

  const rp = data?.rewardProfile;
  const unlockedIds = new Set((data?.userAchievements || []).map((u) => u.achievementId));
  const unlockedThemes = new Set(rp?.unlockedThemes || ['baby-pink']);
  const unlockedDecor = new Set(rp?.gardenDecorations || ['pink-bow']);
  const nextLevelPct = Math.round((((rp?.points || 0) % 150) / 150) * 100);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs text-[#927A87]">Current Level</p>
          <p className="mt-1 font-display text-3xl font-bold text-[#D94F89]">
            Level {rp?.level ?? 1} ୨୧
          </p>
          <ProgressBar value={nextLevelPct} height="sm" className="mt-3" />
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-[#927A87]">
            <span>Total Points</span>
            <Sparkles className="h-4 w-4 text-[#D94F89]" />
          </div>
          <p className="mt-1 font-display text-3xl font-bold text-[#493641]">{rp?.points ?? 0}</p>
          <p className="text-xs text-[#927A87] mt-1">Earned from real completed activities</p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-[#927A87]">
            <span>Virtual Coins</span>
            <Coins className="h-4 w-4 text-[#D94F89]" />
          </div>
          <p className="mt-1 font-display text-3xl font-bold text-[#D94F89]">{rp?.coins ?? 0}</p>
          <p className="text-xs text-[#927A87] mt-1">Spend on themes &amp; garden decor</p>
        </Card>
      </div>

      {/* Achievements */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[#D94F89]" /> Achievement Badges
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(data?.allAchievements || []).map((ach) => {
            const unlocked = unlockedIds.has(ach.id);
            return (
              <div
                key={ach.id}
                className={`rounded-2xl border p-4 ${
                  unlocked
                    ? 'border-[#D94F89] bg-[#FFF5F8]'
                    : 'border-[#F2D7E2] bg-white opacity-70'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-[#493641]">{ach.title}</span>
                  <Badge variant={unlocked ? 'primary' : 'soft'}>
                    {unlocked ? 'Unlocked' : `+${ach.points} pts`}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-[#927A87]">{ach.description}</p>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Reward Shop */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Unlockable Themes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {SHOP_THEMES.map((t) => {
              const owned = unlockedThemes.has(t.id);
              return (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-[#F2D7E2] p-3"
                >
                  <span className="text-sm font-medium">{t.label}</span>
                  {owned ? (
                    <Button size="sm" variant="secondary" onClick={() => setTheme(t.id)}>
                      <Check className="h-3.5 w-3.5" /> Apply
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() =>
                        unlockMutation.mutate({
                          itemType: 'theme',
                          itemId: t.id,
                          cost: t.cost,
                        })
                      }
                    >
                      <Lock className="h-3.5 w-3.5" /> {t.cost} coins
                    </Button>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Garden Decorations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {SHOP_DECORATIONS.map((d) => {
              const owned = unlockedDecor.has(d.id);
              return (
                <div
                  key={d.id}
                  className="flex items-center justify-between rounded-xl border border-[#F2D7E2] p-3"
                >
                  <span className="text-sm font-medium">{d.label}</span>
                  {owned ? (
                    <Badge variant="success">Unlocked ✿</Badge>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() =>
                        unlockMutation.mutate({
                          itemType: 'decoration',
                          itemId: d.id,
                          cost: d.cost,
                        })
                      }
                    >
                      <Lock className="h-3.5 w-3.5" /> {d.cost} coins
                    </Button>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
