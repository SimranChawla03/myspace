// @vitest-environment node
import { describe, it, expect } from 'vitest';
import {
  DEFAULT_TIMEZONE,
  getDayBoundsInTimezone,
  getLocalDateKey,
  shiftDateKey,
} from './dateTime';

describe('Asia/Kolkata Local Date & Midnight Handling', () => {
  it('computes local date in Asia/Kolkata rather than UTC', () => {
    // 2026-12-01T19:00:00Z is 2026-12-02 00:30:00 IST (already Dec 2 in Asia/Kolkata!)
    const afterMidnightIST = new Date('2026-12-01T19:00:00.000Z');
    expect(getLocalDateKey(afterMidnightIST, DEFAULT_TIMEZONE)).toBe('2026-12-02');

    // 2026-12-01T18:29:00Z is 2026-12-01 23:59:00 IST (still Dec 1 in Asia/Kolkata!)
    const beforeMidnightIST = new Date('2026-12-01T18:29:00.000Z');
    expect(getLocalDateKey(beforeMidnightIST, DEFAULT_TIMEZONE)).toBe('2026-12-01');
  });

  it('computes exact UTC bounds for an Asia/Kolkata calendar day', () => {
    const { start, end } = getDayBoundsInTimezone('2026-12-02', 'Asia/Kolkata');
    expect(start.toISOString()).toBe('2026-12-01T18:30:00.000Z');
    expect(end.toISOString()).toBe('2026-12-02T18:30:00.000Z');
  });

  it('shifts date keys cleanly across month boundaries', () => {
    expect(shiftDateKey('2026-12-01', -1)).toBe('2026-11-30');
    expect(shiftDateKey('2026-12-01', 1)).toBe('2026-12-02');
  });
});
