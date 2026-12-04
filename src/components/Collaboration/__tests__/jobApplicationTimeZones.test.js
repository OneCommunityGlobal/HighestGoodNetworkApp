import { describe, it, expect } from 'vitest';
import { formatTimeZoneLabel, getTimeZoneOptions } from '../JobApplicationForm/JobApplicationForm';

describe('job application time zone options', () => {
  const { common, all } = getTimeZoneOptions();
  const allValues = all.map(option => option.value);

  it('shows readable names with the UTC offset', () => {
    // Offset depends on daylight saving time, so accept both
    expect(formatTimeZoneLabel('America/Chicago')).toMatch(/^\(UTC-0[56]:00\) Chicago — America$/);
    expect(formatTimeZoneLabel('Africa/Dar_es_Salaam')).toBe('(UTC+03:00) Dar es Salaam — Africa');
  });

  it('leaves out outdated aliases but keeps the current zone', () => {
    expect(allValues).toContain('Africa/Asmara');
    expect(allValues).not.toContain('Africa/Asmera');
    expect(allValues).not.toContain('US/Central');
  });

  it('lists each zone only once across both groups', () => {
    const values = [...common, ...all].map(option => option.value);
    expect(new Set(values).size).toBe(values.length);
  });

  it('sorts zones by UTC offset', () => {
    const offsets = all.map(option => option.offset);
    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
  });

  it('offers common US time zones first', () => {
    const commonValues = common.map(option => option.value);
    expect(commonValues).toEqual(
      expect.arrayContaining(['America/New_York', 'America/Chicago', 'America/Los_Angeles']),
    );
  });

  it('has no underscores in any label', () => {
    expect(all.some(option => option.label.includes('_'))).toBe(false);
  });
});
