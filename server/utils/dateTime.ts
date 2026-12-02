export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

/**
 * Formats a Date into 'YYYY-MM-DD' in the given IANA timezone (default Asia/Kolkata).
 */
export function getLocalDateKey(date: Date = new Date(), timeZone: string = DEFAULT_TIMEZONE): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);

    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (year && month && day) return `${year}-${month}-${day}`;
  } catch {
    // Fallback to Asia/Kolkata if an invalid timezone string was stored
    return getLocalDateKey(date, DEFAULT_TIMEZONE);
  }
  return date.toISOString().slice(0, 10);
}

/**
 * Shifts a 'YYYY-MM-DD' key by deltaDays cleanly without timezone drift.
 */
export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

/**
 * Computes the timezone offset in minutes for a specific UTC instant in the target IANA timezone.
 */
function getTimezoneOffsetMinutes(utcDate: Date, timeZone: string): number {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(utcDate);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value || 0);
  const hour = get('hour') === 24 ? 0 : get('hour');
  const localAsUTC = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    hour,
    get('minute'),
    get('second'),
  );
  return Math.round((localAsUTC - utcDate.getTime()) / 60000);
}

/**
 * Returns exact UTC [start, end) Date objects corresponding to midnight-to-midnight
 * of `dateKey` ('YYYY-MM-DD') in `timeZone` (e.g., Asia/Kolkata = UTC+05:30).
 */
export function getDayBoundsInTimezone(
  dateKey: string,
  timeZone: string = DEFAULT_TIMEZONE,
): { start: Date; end: Date } {
  const [y, m, d] = dateKey.split('-').map(Number);
  const roughStartUTC = new Date(Date.UTC(y, m - 1, d, 0, 0, 0));
  let offsetMins = 330; // Default +05:30 for Asia/Kolkata
  try {
    offsetMins = getTimezoneOffsetMinutes(roughStartUTC, timeZone);
  } catch {
    offsetMins = 330;
  }
  const start = new Date(roughStartUTC.getTime() - offsetMins * 60000);
  const end = new Date(start.getTime() + 86400000);
  return { start, end };
}

/**
 * Normalizes a 'YYYY-MM-DD' string into UTC midnight Date for date-keyed tables (HabitLog, FitnessLog).
 */
export function dateKeyToUTCDate(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/**
 * Formats a 'YYYY-MM-DD' into a midday UTC Date for safe dueDate storage.
 */
export function dateKeyToDueDate(dateKey: string, timeZone: string = DEFAULT_TIMEZONE): Date {
  const { start } = getDayBoundsInTimezone(dateKey, timeZone);
  // Store 12:00 PM local time in UTC so it never shifts across day boundaries
  return new Date(start.getTime() + 12 * 3600000);
}

export function isValidDateKey(val: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(val);
}
