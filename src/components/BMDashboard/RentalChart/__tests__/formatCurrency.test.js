import { describe, it, expect } from 'vitest';
import { formatCurrency } from '../rentalChartUtils';

describe('formatCurrency', () => {
  it('adds thousands separators and cents', () => {
    expect(formatCurrency(28895)).toBe('$28,895.00');
    expect(formatCurrency(1164)).toBe('$1,164.00');
    expect(formatCurrency(345.5)).toBe('$345.50');
  });

  it('treats missing values as zero', () => {
    expect(formatCurrency(undefined)).toBe('$0.00');
    expect(formatCurrency('abc')).toBe('$0.00');
  });
});
