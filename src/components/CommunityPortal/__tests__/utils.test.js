import { describe, it, expect } from 'vitest';
import { toLocalDay, isSameLocalDay, isTomorrow, isComingWeekend } from '../utils';

// Local-time dates (month is 0-based): 2026-11-25 is a Wednesday
const WED = new Date(2026, 10, 25, 15, 0);
const SAT = new Date(2026, 10, 28, 9, 0);
const SUN = new Date(2026, 10, 29, 9, 0);

describe('CommunityPortal date utils', () => {
  it('reads YYYY-MM-DD as a local calendar day, not UTC', () => {
    const d = toLocalDay('2026-11-28');
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 10, 28, 0]);
  });

  it('returns null for empty or invalid input', () => {
    expect(toLocalDay('')).toBeNull();
    expect(toLocalDay('not a date')).toBeNull();
  });

  it('matches an event datetime to a picked date', () => {
    expect(isSameLocalDay(new Date(2026, 10, 28, 23, 30), '2026-11-28')).toBe(true);
    expect(isSameLocalDay(new Date(2026, 10, 29, 0, 30), '2026-11-28')).toBe(false);
  });

  it('isTomorrow matches only the next calendar day', () => {
    expect(isTomorrow(new Date(2026, 10, 26, 8, 0), WED)).toBe(true);
    expect(isTomorrow(new Date(2026, 10, 25, 23, 0), WED)).toBe(false);
    expect(isTomorrow(new Date(2026, 10, 27, 0, 0), WED)).toBe(false);
  });

  it('isComingWeekend on a weekday covers the upcoming Saturday and Sunday', () => {
    expect(isComingWeekend(new Date(2026, 10, 28, 12), WED)).toBe(true);
    expect(isComingWeekend(new Date(2026, 10, 29, 23, 59), WED)).toBe(true);
    expect(isComingWeekend(new Date(2026, 10, 27, 12), WED)).toBe(false);
    expect(isComingWeekend(new Date(2026, 10, 30, 0, 1), WED)).toBe(false);
  });

  it('isComingWeekend on Saturday or Sunday means the current weekend', () => {
    expect(isComingWeekend(new Date(2026, 10, 28, 18), SAT)).toBe(true);
    expect(isComingWeekend(new Date(2026, 10, 29, 18), SAT)).toBe(true);
    expect(isComingWeekend(new Date(2026, 10, 28, 18), SUN)).toBe(true);
    expect(isComingWeekend(new Date(2026, 11, 5, 18), SAT)).toBe(false);
  });
});
