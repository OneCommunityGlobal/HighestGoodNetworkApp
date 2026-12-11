import { describe, it, expect } from 'vitest';
import { getHoursPerWeekFieldError } from '../JobApplicationForm/JobApplicationForm';

const RANGE_ERROR = 'Please enter between 1 and 168 hours per week (a week has 168 hours).';

describe('job application hours per week', () => {
  it('rejects values above 168 hours', () => {
    expect(getHoursPerWeekFieldError('9999999')).toBe(RANGE_ERROR);
    expect(getHoursPerWeekFieldError('169')).toBe(RANGE_ERROR);
  });

  it('rejects zero', () => {
    expect(getHoursPerWeekFieldError('0')).toBe(RANGE_ERROR);
  });

  it('accepts realistic values, including the 168-hour limit', () => {
    expect(getHoursPerWeekFieldError('1')).toBe('');
    expect(getHoursPerWeekFieldError('10')).toBe('');
    expect(getHoursPerWeekFieldError('168')).toBe('');
  });

  it('still rejects non-numeric text', () => {
    expect(getHoursPerWeekFieldError('abc!!!')).toBe('Only numbers are allowed');
  });

  it('leaves an empty answer to the required check', () => {
    expect(getHoursPerWeekFieldError('')).toBe('');
  });
});
