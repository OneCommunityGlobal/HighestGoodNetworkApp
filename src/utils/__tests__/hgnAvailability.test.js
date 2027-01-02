import {
  AVAILABILITY_TIMES,
  CALL_TIME_SLOTS,
  formatAvailabilityLines,
  formatCallTime,
  formatDayAvailability,
  formatTimeLabel,
  getSelectedHours,
  getSlotStartHour,
  normalizeSlot,
  serializeDaySelection,
} from '../hgnAvailability';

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
describe('availability normalization', () => {
  it('normalizes padded constants to the stored unpadded form', () => {
    expect(normalizeSlot(' 5AM- 6AM')).toBe('5AM-6AM');
    expect(normalizeSlot('10AM-11AM')).toBe('10AM-11AM');
    expect(CALL_TIME_SLOTS[0]).toBe('5AM-6AM');
    expect(CALL_TIME_SLOTS).toHaveLength(15);
    expect(CALL_TIME_SLOTS).not.toContain('N/A');
  });

  it('matches stored slots against the padded constants after normalizing', () => {
    const stored = getSelectedHours('5AM-6AM, 8AM-9AM');
    const selected = AVAILABILITY_TIMES.filter(
      time => time !== 'N/A' && stored.has(getSlotStartHour(time)),
    );
    expect(selected).toEqual([' 5AM- 6AM', ' 8AM- 9AM']);
  });

  it('sorts and merges adjacent slots for a day', () => {
  expect(formatDayAvailability('8AM-9AM, 5AM-6AM')).toBe('5AM, 8AM');
  expect(formatDayAvailability('5AM-6AM, 6AM-7AM, 7AM-8AM')).toBe('5AM-8AM');
  expect(formatDayAvailability('11AM-12PM, 12PM-1PM')).toBe('11AM-1PM');
  expect(formatDayAvailability('N/A')).toBe('N/A');
  expect(formatDayAvailability(undefined)).toBe('');
});

it('formats one line per call day', () => {
  expect(
    formatAvailabilityLines({ Monday: '5AM-6AM', Tuesday: '8AM-9AM, 5AM-6AM', Wednesday: 'N/A' }),
  ).toEqual(['Mon: 5AM', 'Tue: 5AM, 8AM', 'Wed: N/A']);
  expect(formatAvailabilityLines(null)).toEqual([]);
});

  it('formats an assigned call time in PT', () => {
    expect(formatCallTime({ day: 'Wednesday', slot: '7PM-8PM' })).toBe('Wed 7-8 PM PT');
    expect(formatCallTime(null)).toBe('');
  });
});

describe('serializeDaySelection', () => {
  const pick = (...times) => Object.fromEntries(times.map(time => [time, true]));

  it('keeps slots that have a gap between them separate', () => {
    expect(serializeDaySelection(pick(' 5AM- 6AM', ' 7AM- 8AM'))).toBe('5AM-6AM, 7AM-8AM');
    expect(serializeDaySelection(pick('9AM-10AM', '11AM-12PM'))).toBe('9AM-10AM, 11AM-12PM');
  });

  it('puts AM slots before PM slots whatever order they were picked in', () => {
    expect(serializeDaySelection(pick('5PM-6PM', ' 7AM- 8AM', ' 5AM- 6AM'))).toBe(
      '5AM-6AM, 7AM-8AM, 5PM-6PM',
    );
  });

  it('joins slots that touch, including across noon', () => {
    expect(serializeDaySelection(pick('12PM-1PM', '10AM-11AM', '11AM-12PM'))).toBe('10AM-1PM');
  });

  it('ignores unchecked slots and saves N/A when nothing is picked', () => {
    expect(serializeDaySelection({ ' 5AM- 6AM': false, '1PM-2PM': true })).toBe('1PM-2PM');
    expect(serializeDaySelection({ ' 5AM- 6AM': false })).toBe('N/A');
    expect(serializeDaySelection({ 'N/A': true })).toBe('N/A');
    expect(serializeDaySelection(undefined)).toBe('N/A');
  });

  it('can be read back as exactly the hours that were picked', () => {
    const slots = AVAILABILITY_TIMES.filter(time => time !== 'N/A');
    slots.forEach(first => {
      slots.forEach(second => {
        const saved = getSelectedHours(serializeDaySelection(pick(first, second)));
        expect(saved).toEqual(new Set([getSlotStartHour(first), getSlotStartHour(second)]));
      });
    });
  });
});
