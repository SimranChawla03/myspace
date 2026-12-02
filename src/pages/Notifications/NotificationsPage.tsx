import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Trash2, BellRing } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { api } from '@/services/api';
import { useUIStore } from '@/store/uiStore';
import { formatRelativeDate } from '@/utils/formatters';
import type { NotificationItem } from '@/types';

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get<{ notifications: NotificationItem[] }>('/notifications'),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const deleteNotif = useMutation({
    mutationFn: (id: string) => api.delete(`/notifications/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const requestPushPermission = async () => {
    if (!('Notification' in window)) {
      addToast({ title: 'Browser notifications not supported here', variant: 'info' });
      return;
    }
    const perm = await Notification.requestPermission();
    addToast({
      title: perm === 'granted' ? 'Browser notifications enabled 🔔' : 'Permission not granted',
    });
  };

  const notifications = data?.notifications || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" size="sm" onClick={requestPushPermission}>
          <BellRing className="h-4 w-4" /> Enable Browser Push Alerts
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => markRead.mutate('all')}
          disabled={notifications.every((n) => n.isRead)}
        >
          <CheckCheck className="h-4 w-4" /> Mark All Read
        </Button>
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          title="All caught up ୨୧"
          description="Reminders for tasks, habits, workouts, and study deadlines will appear here."
          icon={<Bell className="h-6 w-6" />}
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Notification Center</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`flex items-start justify-between gap-3 rounded-2xl border p-4 ${
                  n.isRead
                    ? 'border-[#F2D7E2] bg-white'
                    : 'border-[#D94F89]/40 bg-[#FFF5F8]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={n.isRead ? 'soft' : 'primary'}>{n.type}</Badge>
                    <span className="text-[11px] text-[#927A87]">
                      {formatRelativeDate(n.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#493641]">{n.title}</p>
                  <p className="text-xs text-[#927A87]">{n.message}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {!n.isRead && (
                    <Button size="sm" variant="ghost" onClick={() => markRead.mutate(n.id)}>
                      Read
                    </Button>
                  )}
                  <button
                    onClick={() => deleteNotif.mutate(n.id)}
                    className="rounded-lg p-1.5 text-[#927A87] hover:text-rose-600"
                    aria-label="Delete notification"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
