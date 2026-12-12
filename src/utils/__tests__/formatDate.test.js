import moment from 'moment-timezone';
import {
  COMPANY_TZ,
  CREATED_DATE_CRITERIA,
  convertDateFormatToMMMDDYY,
  formatByTimeZone,
  formatCreatedDate,
  formatDate,
  formatDateAndTime,
  formatDateCompany,
  formatDateLocal,
  formatDateMMDDYYYY,
  formatDateTimeLocal,
  formatDateUtcYYYYMMDD,
  formatDateYYYYMMDD,
  formattedAmPmTime,
  getDayOfWeekStringFromUTC,
} from '../formatDate';

const testRunner = typeof jest === 'undefined' ? vi : jest;
const invalidDate = 'Invalid date';
const offsetDate = '2024-02-29T23:45:01-02:00';
const sameInstantUtc = '2024-03-01T01:45:01Z';

// The Date constructor and the offset-free ISO string both represent local wall time.
const localLeapDay = new Date(2024, 1, 29, 0, 5, 6);
const localFormats = [
  ['convertDateFormatToMMMDDYY', convertDateFormatToMMMDDYY, 'Feb-29-24', 'Dec-31-24'],
  ['formatDateAndTime', formatDateAndTime, 'Feb-29-24, 12:05:06 am', 'Dec-31-24, 1:06:07 pm'],
  ['formatCreatedDate', formatCreatedDate, '02/29', '12/31'],
  ['formattedAmPmTime', formattedAmPmTime, '12:05:06 AM', '1:06:07 PM'],
  ['formatDateLocal', formatDateLocal, 'Feb 29, 2024', 'Dec 31, 2024'],
  ['formatDateTimeLocal', formatDateTimeLocal, 'Feb 29, 2024, 00:05', 'Dec 31, 2024, 13:06'],
];

const companyDateFormats = [
  ['formatDate', formatDate, 'Dec-31-23', 'Jan-01-24', 'Feb-29-24'],
  ['formatDateYYYYMMDD', formatDateYYYYMMDD, '2023-12-31', '2024-01-01', '2024-02-29'],
  ['formatDateMMDDYYYY', formatDateMMDDYYYY, '12/31/2023', '01/01/2024', '02/29/2024'],
  ['formatDateCompany', formatDateCompany, 'Dec 31, 2023', 'Jan 01, 2024', 'Feb 29, 2024'],
];

const strictIsoFormatters = [formatDateLocal, formatDateTimeLocal, formatDateUtcYYYYMMDD];

describe('formatDate utilities', () => {
  let previousLocale;
  let previousDeprecationWarnings;

  beforeEach(() => {
    previousLocale = moment.locale();
    previousDeprecationWarnings = moment.suppressDeprecationWarnings;
    moment.locale('en');
    moment.suppressDeprecationWarnings = true;
  });

  afterEach(() => {
    moment.locale(previousLocale);
    moment.suppressDeprecationWarnings = previousDeprecationWarnings;
  });

  it('exports the company timezone and created-date cutoff', () => {
    expect(COMPANY_TZ).toBe('America/Los_Angeles');
    expect(CREATED_DATE_CRITERIA).toBe('2022-01-01');
  });

  describe('local date and time formats', () => {
    it.each(localFormats)('%s formats ISO strings and Date objects in local time', (
      _,
      format,
      leapDay,
      yearEnd,
    ) => {
      expect(format('2024-02-29T00:05:06')).toBe(leapDay);
      expect(format(localLeapDay.toISOString())).toBe(leapDay);
      expect(format(localLeapDay)).toBe(leapDay);
      expect(format('2024-12-31T13:06:07')).toBe(yearEnd);
    });

    it('formats millisecond timestamps in the permissive local helpers', () => {
      const timestamp = localLeapDay.getTime();

      expect(convertDateFormatToMMMDDYY(timestamp)).toBe('Feb-29-24');
      expect(formatDateAndTime(timestamp)).toBe('Feb-29-24, 12:05:06 am');
      expect(formatCreatedDate(timestamp)).toBe('02/29');
      expect(formattedAmPmTime(timestamp)).toBe('12:05:06 AM');
    });

    it('keeps the calendar day for a date-only ISO string', () => {
      expect(formatDateLocal('2024-02-29')).toBe('Feb 29, 2024');
      expect(formatDateTimeLocal('2024-02-29')).toBe('Feb 29, 2024, 00:00');
    });
  });

  describe('company date formats', () => {
    it.each(companyDateFormats)('%s rolls over at Los Angeles midnight', (
      _,
      format,
      december,
      january,
    ) => {
      expect(format('2024-01-01T07:59:59.999Z')).toBe(december);
      expect(format('2024-01-01T08:00:00Z')).toBe(january);
    });

    it.each(companyDateFormats)('%s accepts equivalent ISO strings, Date objects, and timestamps', (
      _,
      format,
      _december,
      _january,
      february,
    ) => {
      const date = new Date(sameInstantUtc);

      expect(format(offsetDate)).toBe(february);
      expect(format(sameInstantUtc)).toBe(february);
      expect(format(date)).toBe(february);
      expect(format(date.getTime())).toBe(february);
    });

    it('interprets a date-only ISO string in the company timezone', () => {
      expect(formatDateCompany('2024-02-29')).toBe('Feb 29, 2024');
    });

    it('accepts an RFC 2822 timestamp with an explicit offset', () => {
      expect(formatDate('Fri, 01 Mar 2024 01:45:01 +0000')).toBe('Feb-29-24');
    });

    it('formats the Unix epoch in the company helpers that accept zero', () => {
      expect(formatDate(0)).toBe('Dec-31-69');
      expect(formatDateYYYYMMDD(0)).toBe('1969-12-31');
      expect(formatDateMMDDYYYY(0)).toBe('12/31/1969');
    });
  });

  describe('formatDateUtcYYYYMMDD', () => {
    it.each([
      ['2024-02-29T23:59:59.999Z', '2024-02-29'],
      ['2024-03-01T00:00:00Z', '2024-03-01'],
      ['2024-01-01T00:15:00+01:00', '2023-12-31'],
      [offsetDate, '2024-03-01'],
      [new Date(sameInstantUtc), '2024-03-01'],
      ['1970-01-01T00:00:00Z', '1970-01-01'],
    ])('formats %s using its UTC calendar date', (date, expected) => {
      expect(formatDateUtcYYYYMMDD(date)).toBe(expected);
    });

    it('converts a date-only ISO string from local midnight to its UTC calendar day', () => {
      const utcDateAtLocalMidnight = new Date(2024, 1, 29).toISOString().slice(0, 10);

      expect(formatDateUtcYYYYMMDD('2024-02-29')).toBe(utcDateAtLocalMidnight);
    });
  });

  describe('getDayOfWeekStringFromUTC', () => {
    it.each([
      ['2024-01-01T07:59:59Z', 0],
      ['2024-01-01T08:00:00Z', 1],
      [offsetDate, 4],
      [new Date(sameInstantUtc), 4],
      [Date.parse(sameInstantUtc), 4],
      [0, 3],
    ])('returns the numeric Los Angeles weekday for %s', (date, expected) => {
      expect(getDayOfWeekStringFromUTC(date)).toBe(expected);
    });
  });

  describe('formatByTimeZone', () => {
    it.each([
      ['2024-12-31T20:15:00Z', 'Asia/Kolkata', 'Jan 01, 2025, 1:45 AM'],
      ['2024-12-31T20:15:00Z', 'America/Los_Angeles', 'Dec 31, 2024, 12:15 PM'],
      [offsetDate, 'UTC', 'Mar 01, 2024, 1:45 AM'],
      [new Date(sameInstantUtc), 'UTC', 'Mar 01, 2024, 1:45 AM'],
      [Date.parse(sameInstantUtc), 'UTC', 'Mar 01, 2024, 1:45 AM'],
    ])('formats %s in %s', (date, timezone, expected) => {
      expect(formatByTimeZone(date, timezone)).toBe(expected);
    });

    it.each([
      ['2024-03-10T09:59:00Z', 'Mar 10, 2024, 1:59 AM'],
      ['2024-03-10T10:00:00Z', 'Mar 10, 2024, 3:00 AM'],
      ['2024-11-03T08:30:00Z', 'Nov 03, 2024, 1:30 AM'],
      ['2024-11-03T09:30:00Z', 'Nov 03, 2024, 1:30 AM'],
    ])('applies Los Angeles daylight saving time at %s', (date, expected) => {
      expect(formatByTimeZone(date, COMPANY_TZ)).toBe(expected);
    });

    it.each([null, undefined, '', 0, false])('returns Invalid Date for a falsy date (%j)', date => {
      expect(formatByTimeZone(date, 'UTC')).toBe('Invalid Date');
    });

    it.each([null, undefined, ''])('returns Invalid Date for a missing timezone (%j)', timezone => {
      expect(formatByTimeZone(sameInstantUtc, timezone)).toBe('Invalid Date');
    });

    it('throws for a truthy non-string timezone', () => {
      expect(() => formatByTimeZone(sameInstantUtc, 7)).toThrow(/time zone name must be a string/i);
    });

    describe('with an unknown timezone name', () => {
      let consoleError;

      beforeEach(() => {
        consoleError = testRunner.spyOn(console, 'error').mockImplementation(() => {});
      });

      afterEach(() => {
        consoleError.mockRestore();
      });

      it('reports the unknown zone and formats the instant in local time', () => {
        const date = new Date(2024, 0, 1, 13, 23, 45).toISOString();

        expect(formatByTimeZone(date, 'Mars/Olympus')).toBe('Jan 01, 2024, 1:23 PM');
        expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('Mars/Olympus'));
      });
    });
  });

  describe('invalid and missing values', () => {
    it.each([
      ['malformed text', 'not a date'],
      ['a non-leap February 29', '2023-02-29'],
      ['an invalid Date object', new Date(NaN)],
      ['a boolean', true],
    ])('rejects %s', (_, value) => {
      const stringFormatters = [
        ...localFormats,
        ...companyDateFormats,
        ['formatDateUtcYYYYMMDD', formatDateUtcYYYYMMDD],
      ];
      const results = stringFormatters.map(([name, format]) => [name, format(value)]);
      const expected = stringFormatters.map(([name]) => [name, invalidDate]);

      expect(results).toEqual(expected);
      expect(formatByTimeZone(value, 'UTC')).toBe(invalidDate);
      expect(getDayOfWeekStringFromUTC(value)).toBeNaN();
    });

    it.each([null, undefined, '', 0, false])('returns empty text for a falsy input (%j)', value => {
      expect(formatDateLocal(value)).toBe('');
      expect(formatDateTimeLocal(value)).toBe('');
      expect(formatDateUtcYYYYMMDD(value)).toBe('');
      expect(formatDateCompany(value)).toBe('');
    });

    it.each([
      ['non-ISO date text', '02/29/2024'],
      ['a millisecond timestamp', Date.parse(sameInstantUtc)],
      ['an empty object', {}],
      ['an empty array', []],
    ])('rejects %s in the strict ISO helpers', (_, value) => {
      strictIsoFormatters.forEach(format => expect(format(value)).toBe(invalidDate));
    });

    it.each([null, ''])('treats %j as invalid in the unguarded helpers', value => {
      expect(convertDateFormatToMMMDDYY(value)).toBe(invalidDate);
      expect(formatDateAndTime(value)).toBe(invalidDate);
      expect(formatCreatedDate(value)).toBe(invalidDate);
      expect(formattedAmPmTime(value)).toBe(invalidDate);
      expect(formatDate(value)).toBe(invalidDate);
      expect(formatDateYYYYMMDD(value)).toBe(invalidDate);
      expect(formatDateMMDDYYYY(value)).toBe(invalidDate);
      expect(getDayOfWeekStringFromUTC(value)).toBeNaN();
    });

    it('throws a TypeError for Symbol inputs', () => {
      const value = Symbol('invalid date');

      expect(() => formatDateLocal(value)).toThrow(TypeError);
      expect(() => formatDate(value)).toThrow(TypeError);
    });
  });

  describe('inputs interpreted as the current time', () => {
    const now = new Date('2024-03-01T07:05:06Z');

    beforeEach(() => {
      testRunner.useFakeTimers();
      testRunner.setSystemTime(now);
    });

    afterEach(() => {
      testRunner.useRealTimers();
    });

    it('formats an omitted argument as the current date and time', () => {
      expect(convertDateFormatToMMMDDYY()).toBe(convertDateFormatToMMMDDYY(now));
      expect(formatDateAndTime()).toBe(formatDateAndTime(now));
      expect(formatCreatedDate()).toBe(formatCreatedDate(now));
      expect(formattedAmPmTime()).toBe(formattedAmPmTime(now));
      expect(formatDate()).toBe('Feb-29-24');
      expect(formatDateYYYYMMDD()).toBe('2024-02-29');
      expect(formatDateMMDDYYYY()).toBe('02/29/2024');
      const utcDayIndex = getDayOfWeekStringFromUTC();
    expect(utcDayIndex).toBe(4);
    });

    it.each([['object', {}], ['array', []]])('uses the current time for an empty %s', (_, value) => {
      expect(formatDate(value)).toBe('Feb-29-24');
      expect(formatDateCompany(value)).toBe('Feb 29, 2024');
      expect(formatByTimeZone(value, 'UTC')).toBe('Mar 01, 2024, 7:05 AM');
    });
  });
});
