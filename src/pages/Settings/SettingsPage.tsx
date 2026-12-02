import { useState, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Download, Trash2, Shield, Palette, User } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Input, Select, Textarea } from '@/components/common/Input';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { useUIStore } from '@/store/uiStore';
import type { AuthUser } from '@/types';

export function SettingsPage({ initialTab = 'profile' }: { initialTab?: 'profile' | 'appearance' | 'privacy' }) {
  const navigate = useNavigate();
  const { user, updateUser, logout } = useAuthStore();
  const { addToast, theme, setTheme, reducedMotion, setReducedMotion } = useUIStore();

  const [tab, setTab] = useState<'profile' | 'appearance' | 'privacy'>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Profile state
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [displayName, setDisplayName] = useState(user?.profile?.displayName || '');
  const [bio, setBio] = useState(user?.profile?.bio || '');
  const [dailyQuote, setDailyQuote] = useState(user?.profile?.dailyQuote || '');
  const [dailyAffirmation, setDailyAffirmation] = useState(user?.profile?.dailyAffirmation || '');

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Units & prefs
  const [dateFormat, setDateFormat] = useState(user?.settings?.dateFormat || 'MMM dd, yyyy');
  const [timeFormat, setTimeFormat] = useState(user?.settings?.timeFormat || '12h');
  const [measurementUnit, setMeasurementUnit] = useState(
    user?.settings?.measurementUnit || 'metric',
  );

  const profileMutation = useMutation({
    mutationFn: () =>
      api.put<{ user: AuthUser }>('/auth/profile', {
        fullName,
        displayName,
        bio,
        dailyQuote,
        dailyAffirmation,
      }),
    onSuccess: (res) => {
      updateUser(res.user);
      addToast({ title: 'Profile updated ୨୧' });
    },
  });

  const settingsMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.put<{ settings: NonNullable<AuthUser['settings']> }>('/auth/settings', payload),
    onSuccess: (res) => {
      updateUser({ settings: res.settings });
      addToast({ title: 'Preferences saved ✨' });
    },
  });

  const passwordMutation = useMutation({
    mutationFn: () => api.post('/auth/change-password', { currentPassword, newPassword }),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      addToast({ title: 'Password updated securely 🔒' });
    },
    onError: (err: Error) => addToast({ title: 'Error', description: err.message, variant: 'error' }),
  });

  const handleExport = async () => {
    const data = await api.get('/auth/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'myspace-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Are you sure you want to permanently delete your MySpace account?')) {
      return;
    }
    await api.delete('/auth/account');
    logout();
    navigate('/');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'profile', label: 'Profile', icon: User },
          { id: 'appearance', label: 'Appearance & Units', icon: Palette },
          { id: 'privacy', label: 'Privacy & Security', icon: Shield },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id as typeof tab)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium cursor-pointer ${
              tab === id
                ? 'bg-[#D94F89] text-white'
                : 'bg-white border border-[#F2D7E2] text-[#493641]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'profile' && (
        <Card>
          <CardHeader>
            <CardTitle>Personal Profile &amp; Daily Mantras</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                profileMutation.mutate();
              }}
              className="space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
                <Input label="Nickname / Display Name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
              </div>
              <Textarea label="Bio" value={bio} onChange={(e) => setBio(e.target.value)} />
              <Input label="Daily Motivational Quote" value={dailyQuote} onChange={(e) => setDailyQuote(e.target.value)} />
              <Input label="Daily Affirmation" value={dailyAffirmation} onChange={(e) => setDailyAffirmation(e.target.value)} />
              <Button type="submit" isLoading={profileMutation.isPending}>
                Save Profile ୨୧
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {tab === 'appearance' && (
        <Card>
          <CardHeader>
            <CardTitle>Theme, Motion &amp; Personalization</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Palette Theme"
                value={theme}
                onChange={(e) => {
                  setTheme(e.target.value);
                  settingsMutation.mutate({ theme: e.target.value });
                }}
              >
                <option value="baby-pink">Baby Pink (Default) ୨୧</option>
                <option value="strawberry-milk">Strawberry Milk</option>
                <option value="rose-quartz">Rose Quartz</option>
                <option value="peony-cream">Peony Cream</option>
              </Select>
              <Select label="Measurement Units" value={measurementUnit} onChange={(e) => setMeasurementUnit(e.target.value)}>
                <option value="metric">Metric (kg, cm, ml)</option>
                <option value="imperial">Imperial (lbs, in, oz)</option>
              </Select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Date Format" value={dateFormat} onChange={(e) => setDateFormat(e.target.value)}>
                <option value="MMM dd, yyyy">Dec 01, 2026</option>
                <option value="dd/MM/yyyy">01/12/2026</option>
                <option value="yyyy-MM-dd">2026-12-01</option>
              </Select>
              <Select label="Time Format" value={timeFormat} onChange={(e) => setTimeFormat(e.target.value)}>
                <option value="12h">12-hour (AM/PM)</option>
                <option value="24h">24-hour</option>
              </Select>
            </div>

            <label className="flex items-center gap-2 text-sm text-[#493641] cursor-pointer">
              <input
                type="checkbox"
                checked={reducedMotion}
                onChange={(e) => {
                  setReducedMotion(e.target.checked);
                  settingsMutation.mutate({ reducedMotion: e.target.checked });
                }}
              />
              Reduce decorative animations (Accessibility)
            </label>

            <Button
              onClick={() =>
                settingsMutation.mutate({ theme, dateFormat, timeFormat, measurementUnit, reducedMotion })
              }
            >
              Save Preferences
            </Button>
          </CardContent>
        </Card>
      )}

      {tab === 'privacy' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Change Password</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  passwordMutation.mutate();
                }}
                className="space-y-3 max-w-md"
              >
                <Input
                  label="Current Password"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
                <Input
                  label="New Password"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <Button type="submit" isLoading={passwordMutation.isPending}>
                  Update Password
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-lg font-semibold">Export &amp; Account</h3>
              <p className="text-xs text-[#927A87]">
                Download a complete JSON backup of your MySpace records or delete your account.
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={handleExport}>
                <Download className="h-4 w-4" /> Export Data
              </Button>
              <Button variant="danger" size="sm" onClick={handleDeleteAccount}>
                <Trash2 className="h-4 w-4" /> Delete Account
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
