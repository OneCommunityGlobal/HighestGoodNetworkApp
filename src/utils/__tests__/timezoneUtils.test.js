/* global jest */
import moment from 'moment-timezone';
import {
  convertToUserTimezone,
  formatDateTimeWithTimezone,
  formatEventTimeWithTimezone,
  getTimezoneAbbreviation,
  getUserTimezone,
} from '../timezoneUtils';

const testRunner = typeof jest === 'undefined' ? vi : jest;
const PACIFIC = 'America/Los_Angeles';
const UNKNOWN_TIMEZONE = 'Invalid/Timezone';
const WINTER_NOW = '2024-01-15T20:00:00.000Z';
const SUMMER_NOW = '2024-07-15T20:00:00.000Z';
const MISSING_VALUES = [null, undefined, ''];

describe('timezoneUtils', () => {
  beforeEach(() => {
    testRunner.useFakeTimers();
    testRunner.setSystemTime(new Date(WINTER_NOW));
    testRunner.spyOn(console, 'warn').mockImplementation(() => {});
    testRunner.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    testRunner.restoreAllMocks();
    testRunner.useRealTimers();
  });

  describe('getUserTimezone', () => {
    it('returns the time zone reported by Intl', () => {
      testRunner.spyOn(Intl, 'DateTimeFormat').mockReturnValue({
        resolvedOptions: () => ({ timeZone: 'Asia/Tokyo' }),
      });

      expect(getUserTimezone()).toBe('Asia/Tokyo');
    });

    it.each([...MISSING_VALUES, 123])('falls back to UTC when Intl reports %p', timeZone => {
      testRunner.spyOn(Intl, 'DateTimeFormat').mockReturnValue({
        resolvedOptions: () => ({ timeZone }),
      });

      expect(getUserTimezone()).toBe('UTC');
    });

    it('falls back to UTC when Intl throws', () => {
      testRunner.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => {
        throw new Error('Time zone detection failed');
      });

      expect(getUserTimezone()).toBe('UTC');
    });
  });

  describe('convertToUserTimezone', () => {
    it.each([
      ['UTC ISO string', WINTER_NOW],
      ['ISO string with an offset', '2024-01-16T01:30:00.000+05:30'],
      ['numeric timestamp', Date.parse(WINTER_NOW)],
      ['Date object', new Date(WINTER_NOW)],
    ])('preserves the instant from a %s as a Date', (_label, input) => {
      expect(convertToUserTimezone(input, PACIFIC)).toEqual(new Date(WINTER_NOW));
    });

    it.each([...MISSING_VALUES, 0])('returns the current time for a falsy date (%p)', input => {
      expect(convertToUserTimezone(input, PACIFIC)).toEqual(new Date(WINTER_NOW));
    });

    it.each([...MISSING_VALUES, UNKNOWN_TIMEZONE, 42])(
      'preserves the input instant when the time zone is %p',
      timezone => {
        expect(convertToUserTimezone(SUMMER_NOW, timezone)).toEqual(new Date(SUMMER_NOW));
      },
    );

    it('returns an invalid Date for malformed input', () => {
      const result = convertToUserTimezone('2024-13-01T12:00:00Z', PACIFIC);

      expect(result).toBeInstanceOf(Date);
      expect(result.getTime()).toBeNaN();
    });

    it('returns the current time when the input cannot be converted to a Date', () => {
      expect(convertToUserTimezone(Symbol('date'), PACIFIC)).toEqual(new Date(WINTER_NOW));
    });
  });

  describe('getTimezoneAbbreviation', () => {
    it.each([
      ['2024-03-10T09:59:00Z', 'PST'],
      ['2024-03-10T10:00:00Z', 'PDT'],
      ['2024-11-03T08:59:00Z', 'PDT'],
      ['2024-11-03T09:00:00Z', 'PST'],
    ])('returns the Pacific abbreviation at %s as %s', (now, abbreviation) => {
      testRunner.setSystemTime(new Date(now));

      expect(getTimezoneAbbreviation(PACIFIC)).toBe(abbreviation);
    });

    it('returns the abbreviation for UTC', () => {
      expect(getTimezoneAbbreviation('UTC')).toBe('UTC');
    });

    it.each([...MISSING_VALUES, 42])('defaults to UTC when the time zone is %p', timezone => {
      expect(getTimezoneAbbreviation(timezone)).toBe('UTC');
    });

    it('returns an empty abbreviation for an unknown time zone', () => {
      expect(getTimezoneAbbreviation(UNKNOWN_TIMEZONE)).toBe('');
    });

    it('defaults to UTC if the time zone library throws', () => {
      testRunner.spyOn(moment, 'now').mockImplementationOnce(() => {
        throw new Error('Current time is unavailable');
      });

      expect(getTimezoneAbbreviation(PACIFIC)).toBe('UTC');
    });
  });

  describe('formatDateTimeWithTimezone', () => {
    it.each([
      [WINTER_NOW, PACIFIC, '12:00 PM PST'],
      ['2024-01-15T18:30:00Z', 'Asia/Kolkata', '12:00 AM IST'],
      ['2024-01-15T03:00:00Z', PACIFIC, '7:00 PM PST'],
      ['2024-01-16T01:30:00+05:30', 'UTC', '8:00 PM UTC'],
    ])('formats %s in %s as %s', (input, timezone, expected) => {
      expect(formatDateTimeWithTimezone(input, timezone)).toBe(expected);
    });

    it.each([
      ['2024-03-10T09:59:00Z', '1:59 AM PST'],
      ['2024-03-10T10:00:00Z', '3:00 AM PDT'],
      ['2024-11-03T08:30:00Z', '1:30 AM PDT'],
      ['2024-11-03T09:30:00Z', '1:30 AM PST'],
    ])('formats the wall time at the DST transition for %s as %s', (input, expected) => {
      testRunner.setSystemTime(new Date(input));

      expect(formatDateTimeWithTimezone(input, PACIFIC)).toBe(expected);
    });

    it('uses the current abbreviation with the offset from the event date', () => {
      testRunner.setSystemTime(new Date(SUMMER_NOW));

      expect(formatDateTimeWithTimezone(WINTER_NOW, PACIFIC)).toBe('12:00 PM PDT');
    });

    it.each(MISSING_VALUES)('formats local time without an abbreviation for time zone %p', timezone => {
      const localMorning = new Date(2024, 0, 15, 8, 5).getTime();

      expect(formatDateTimeWithTimezone(localMorning, timezone)).toBe('8:05 AM');
    });

    it('formats local time with an empty suffix for an unknown time zone', () => {
      const localMorning = new Date(2024, 0, 15, 8, 5).toISOString();

      expect(formatDateTimeWithTimezone(localMorning, UNKNOWN_TIMEZONE)).toBe('8:05 AM ');
    });

    it.each([...MISSING_VALUES, 0])('reports that the time is unset for a falsy date (%p)', input => {
      expect(formatDateTimeWithTimezone(input, PACIFIC)).toBe('Time not set');
    });

    it.each([undefined, PACIFIC])('reports a malformed date as invalid for time zone %p', timezone => {
      expect(formatDateTimeWithTimezone('2024-13-01T12:00:00Z', timezone)).toBe('Invalid time');
    });

    it.each([undefined, PACIFIC])('reports an unconvertible date as unset for time zone %p', timezone => {
      expect(formatDateTimeWithTimezone(Symbol('date'), timezone)).toBe('Time not set');
    });
  });

  describe('formatEventTimeWithTimezone', () => {
    it.each([
      ['17:05', '9:05 AM PST'],
      ['3:05', '7:05 PM PST'],
      ['17:05:42', '9:05 AM PST'],
      ['3:05:42', '7:05 PM PST'],
      [' 5:05 PM ', '9:05 AM PST'],
      ['12:00 am', '4:00 PM PST'],
    ])('combines the event date with %p and formats it as %s', (startTime, expected) => {
      expect(formatEventTimeWithTimezone('2024-01-15', startTime, PACIFIC)).toBe(expected);
    });

    it('uses the UTC date for an event date with an offset across midnight', () => {
      testRunner.setSystemTime(new Date('2024-03-10T12:00:00Z'));

      expect(formatEventTimeWithTimezone('2024-03-09T23:30:00-02:00', '10:30', PACIFIC)).toBe(
        '3:30 AM PDT',
      );
    });

    it('converts the same start time differently on winter and summer event dates', () => {
      expect(formatEventTimeWithTimezone(new Date(WINTER_NOW), '17:00', PACIFIC)).toBe('9:00 AM PST');
      expect(formatEventTimeWithTimezone(new Date(SUMMER_NOW), '17:00', PACIFIC)).toBe('10:00 AM PST');
    });

    it('uses the date and offset from a full start datetime', () => {
      expect(formatEventTimeWithTimezone('2024-07-15', '2024-01-16T01:30:00+05:30', PACIFIC)).toBe(
        '12:00 PM PST',
      );
    });

    it.each(MISSING_VALUES)('reports that the time is unset when the event starts at %p', startTime => {
      expect(formatEventTimeWithTimezone(WINTER_NOW, startTime, PACIFIC)).toBe('Time not set');
    });

    it.each([' ', '25:00', '17:00-05:00'])('rejects the unsupported start time %p', startTime => {
      expect(formatEventTimeWithTimezone(WINTER_NOW, startTime, PACIFIC)).toBe('Invalid time');
    });

    it.each([null, '2024-13-01'])('reports an invalid time when the event date is %p', eventDate => {
      expect(formatEventTimeWithTimezone(eventDate, '17:00', PACIFIC)).toBe('Invalid time');
    });
  });
});
