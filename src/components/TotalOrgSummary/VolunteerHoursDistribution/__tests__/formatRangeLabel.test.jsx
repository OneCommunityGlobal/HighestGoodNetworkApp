import { formatCommittedRangeLabel, formatRangeLabel } from '../VolunteerHoursDistribution';

describe('formatRangeLabel helper (Actual Hours Worked)', () => {
  it('labels the backend upper-limit buckets without overlapping numbers', () => {
    expect(formatRangeLabel('10')).toBe('0.01-10 hrs');
    expect(formatRangeLabel('20')).toBe('10.01-20 hrs');
    expect(formatRangeLabel('30')).toBe('20.01-30 hrs');
  });

  it('labels the open-ended bucket as "Over N hrs"', () => {
    expect(formatRangeLabel('30+')).toBe('Over 30 hrs');
  });

  it('handles empty or undefined input gracefully', () => {
    expect(formatRangeLabel('')).toBe('');
    expect(formatRangeLabel(null)).toBe('');
    expect(formatRangeLabel(undefined)).toBe('');
  });
});

describe('formatCommittedRangeLabel helper (Weekly Committed Hours)', () => {
  it('keeps the whole-hour committed labels', () => {
    expect(formatCommittedRangeLabel('10')).toBe('0-10 hrs');
    expect(formatCommittedRangeLabel('20')).toBe('Over 10 to 20 hrs');
    expect(formatCommittedRangeLabel('40')).toBe('Over 30 to 40 hrs');
    expect(formatCommittedRangeLabel('40+')).toBe('Over 40 hrs');
  });
});
