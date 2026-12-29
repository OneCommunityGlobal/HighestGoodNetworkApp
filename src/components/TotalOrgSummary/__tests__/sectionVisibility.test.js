import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FILTERS_SESSION_KEY,
  hideSectionInSet,
  loadStoredFilters,
  saveStoredFilters,
} from '../sectionVisibility';

describe('loadStoredFilters / saveStoredFilters', () => {
  afterEach(() => {
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('returns null when nothing has been saved yet', () => {
    expect(loadStoredFilters()).toBeNull();
  });

  it('saves and reloads the same filters', () => {
    const filters = { selectedDateRange: 'Current Week', currentFromDate: '2026-12-01' };
    saveStoredFilters(filters);
    expect(loadStoredFilters()).toEqual(filters);
    expect(JSON.parse(window.sessionStorage.getItem(FILTERS_SESSION_KEY))).toEqual(filters);
  });

  it('returns null instead of throwing when the stored value is not valid JSON', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    window.sessionStorage.setItem(FILTERS_SESSION_KEY, 'not json');
    expect(loadStoredFilters()).toBeNull();
  });

  it('does not throw when sessionStorage is unavailable', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(window.sessionStorage, 'setItem').mockImplementation(() => {
      throw new Error('storage disabled');
    });
    vi.spyOn(window.sessionStorage, 'getItem').mockImplementation(() => {
      throw new Error('storage disabled');
    });

    expect(() => saveStoredFilters({ selectedDateRange: 'Current Week' })).not.toThrow();
    expect(loadStoredFilters()).toBeNull();
  });
});

describe('hideSectionInSet', () => {
  it('adds a section id to a new set without mutating the original', () => {
    const original = new Set(['volunteer-status']);
    const next = hideSectionInSet(original, 'global-distribution');

    expect(original.has('global-distribution')).toBe(false);
    expect(next.has('volunteer-status')).toBe(true);
    expect(next.has('global-distribution')).toBe(true);
  });

  it('is idempotent when the section is already hidden', () => {
    const original = new Set(['volunteer-status']);
    const next = hideSectionInSet(original, 'volunteer-status');
    expect(next.size).toBe(1);
  });
});
