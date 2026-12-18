import { AVAILABILITY_TIMES, formatTimeLabel } from '../hgnAvailability';

describe('formatTimeLabel', () => {
  it('formats same-period ranges as "start-end PERIOD"', () => {
    expect(formatTimeLabel('9AM-10AM')).toBe('9-10 AM');
    expect(formatTimeLabel('10AM-11AM')).toBe('10-11 AM');
    expect(formatTimeLabel('1PM-2PM')).toBe('1-2 PM');
    expect(formatTimeLabel('7PM-8PM')).toBe('7-8 PM');
  });

  it('keeps the start period when the range crosses AM to PM', () => {
    expect(formatTimeLabel('11AM-12PM')).toBe('11AM-12 PM');
  });

  it('treats 12PM-1PM as a same-period range', () => {
    expect(formatTimeLabel('12PM-1PM')).toBe('12-1 PM');
  });

  it('trims the leading space and handles the inner space of early slots', () => {
    expect(formatTimeLabel(' 5AM- 6AM')).toBe('5-6 AM');
    expect(formatTimeLabel(' 8AM- 9AM')).toBe('8-9 AM');
  });

  it('returns N/A unchanged', () => {
    expect(formatTimeLabel('N/A')).toBe('N/A');
  });

  it('returns unrecognised input unchanged', () => {
    expect(formatTimeLabel('Anytime')).toBe('Anytime');
    expect(formatTimeLabel('')).toBe('');
    expect(formatTimeLabel(' 25:00 ')).toBe(' 25:00 ');
  });

  it('produces a readable label for every slot in AVAILABILITY_TIMES', () => {
    AVAILABILITY_TIMES.filter(t => t !== 'N/A').forEach(time => {
      expect(formatTimeLabel(time)).toMatch(/^\d{1,2}(AM|PM)?-\d{1,2} (AM|PM)$/);
    });
  });
});