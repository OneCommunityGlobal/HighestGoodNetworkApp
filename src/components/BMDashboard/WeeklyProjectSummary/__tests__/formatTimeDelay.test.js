import { describe, it, expect } from 'vitest';
import { formatTimeDelay } from '../ProjectRiskProfileOverview';

describe('formatTimeDelay', () => {
  it('always shows two decimal places', () => {
    expect(formatTimeDelay(100)).toBe('100.00%');
    expect(formatTimeDelay(103.389)).toBe('103.39%');
    expect(formatTimeDelay(3.1)).toBe('3.10%');
  });

  it('handles negative changes', () => {
    expect(formatTimeDelay(-2.5)).toBe('-2.50%');
  });

  it('shows N/A for missing or invalid values', () => {
    expect(formatTimeDelay(undefined)).toBe('N/A');
    expect(formatTimeDelay(null)).toBe('N/A');
    expect(formatTimeDelay('abc')).toBe('N/A');
  });
});
