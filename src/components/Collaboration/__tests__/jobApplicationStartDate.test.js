import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  isStartDateQuestion,
  validateStartDateAnswer,
} from '../JobApplicationForm/JobApplicationForm';

const PAST_DATE_ERROR = 'Desired start date cannot be in the past.';

describe('job application desired start date', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 3, 12, 0, 0)); // Dec 3, 2026 (local time)
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('recognizes the desired start date question', () => {
    expect(isStartDateQuestion('What is your desired start date?')).toBe(true);
    expect(isStartDateQuestion('What is your date of birth?')).toBe(false);
  });

  it('rejects a date far in the past', () => {
    expect(validateStartDateAnswer('1990-01-01')).toBe(PAST_DATE_ERROR);
  });

  it('rejects yesterday', () => {
    expect(validateStartDateAnswer('2026-12-02')).toBe(PAST_DATE_ERROR);
  });

  it('accepts today and future dates', () => {
    expect(validateStartDateAnswer('2026-12-03')).toBe('');
    expect(validateStartDateAnswer('2027-01-15')).toBe('');
  });

  it('leaves an empty answer to the required check', () => {
    expect(validateStartDateAnswer('')).toBe('');
  });
});
