import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { useUIStore } from '@/store/uiStore';

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns 'YYYY-MM-DD' in the specified IANA timezone (default Asia/Kolkata).
 */
export function getLocalDateKey(
  date: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    return getLocalDateKey(date, DEFAULT_TIMEZONE);
  }
  return format(date, 'yyyy-MM-dd');
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

/**
 * Formats a 'YYYY-MM-DD' string without UTC day-shift bugs.
 */
export function formatDateKey(dateKey: string, pattern = 'MMMM d, yyyy'): string {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return '—';
  const [y, m, d] = dateKey.split('-').map(Number);
  const localNoon = new Date(y, m - 1, d, 12, 0, 0);
  return format(localNoon, pattern);
}

/**
 * Watches the local calendar date in `timeZone` and automatically triggers a fresh
 * dashboard/tasks/history reload whenever midnight passes (or when tab regains focus).
 */
export function useMidnightRollover(timeZone: string = DEFAULT_TIMEZONE): string {
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);
  const [dateKey, setDateKey] = useState(() => getLocalDateKey(new Date(), timeZone));
  const dateKeyRef = useRef(dateKey);

  useEffect(() => {
    dateKeyRef.current = dateKey;
  }, [dateKey]);

  useEffect(() => {
    const checkRollover = () => {
      const nextKey = getLocalDateKey(new Date(), timeZone);
      if (dateKeyRef.current !== nextKey) {
        dateKeyRef.current = nextKey;
        setDateKey(nextKey);
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        queryClient.invalidateQueries({ queryKey: ['tasks'] });
        queryClient.invalidateQueries({ queryKey: ['habits'] });
        queryClient.invalidateQueries({ queryKey: ['daily-history'] });
        addToast({
          title: 'A fresh new day has begun ୨୧',
          description: `Welcome to ${formatDateKey(nextKey, 'EEEE, MMMM d')}!`,
        });
      }
    };

    checkRollover();
    const interval = setInterval(checkRollover, 15000);
    window.addEventListener('focus', checkRollover);
    document.addEventListener('visibilitychange', checkRollover);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', checkRollover);
      document.removeEventListener('visibilitychange', checkRollover);
    };
  }, [timeZone, queryClient, addToast]);

  return dateKey;
}
