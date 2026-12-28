import { calculateComparisonDates } from '../comparisonDateUtils';

const lengthInDays = ({ comparisonStartDate, comparisonEndDate }) =>
  (Date.parse(comparisonEndDate) - Date.parse(comparisonStartDate)) / (24 * 60 * 60 * 1000) + 1;

describe('calculateComparisonDates', () => {
  it('returns no comparison dates for No Comparison or a missing range', () => {
    const empty = { comparisonStartDate: null, comparisonEndDate: null };
    expect(calculateComparisonDates('No Comparison', '2026-12-06', '2026-12-12')).toEqual(empty);
    expect(calculateComparisonDates('Month Over Month', null, '2026-12-12')).toEqual(empty);
    expect(calculateComparisonDates('Unknown', '2026-12-06', '2026-12-12')).toEqual(empty);
  });

  describe('Month Over Month', () => {
    it('compares a week with the same week one month earlier, not the whole month', () => {
      expect(calculateComparisonDates('Month Over Month', '2026-12-06', '2026-12-12')).toEqual({
        comparisonStartDate: '2026-11-06',
        comparisonEndDate: '2026-11-12',
      });
    });

    it.each([
      // [current start, current end, expected comparison start, expected comparison end]
      ['2026-03-29', '2026-04-04', '2026-02-28', '2026-03-06'],
      ['2026-10-25', '2026-10-31', '2026-09-25', '2026-10-01'],
      ['2026-05-31', '2026-06-06', '2026-04-30', '2026-05-06'],
      ['2027-01-03', '2027-01-09', '2026-12-03', '2026-12-09'],
      ['2028-03-29', '2028-04-04', '2028-02-29', '2028-03-06'],
    ])('keeps %s to %s the same length (%s to %s)', (start, end, compStart, compEnd) => {
      const result = calculateComparisonDates('Month Over Month', start, end);
      expect(result).toEqual({ comparisonStartDate: compStart, comparisonEndDate: compEnd });
      expect(lengthInDays(result)).toBe(7);
    });
  });

  describe('Year Over Year', () => {
    it('compares with the same dates one year earlier', () => {
      expect(calculateComparisonDates('Year Over Year', '2026-12-06', '2026-12-12')).toEqual({
        comparisonStartDate: '2025-12-06',
        comparisonEndDate: '2025-12-12',
      });
    });

    it('keeps a range starting on a leap day the same length', () => {
      const result = calculateComparisonDates('Year Over Year', '2028-02-29', '2028-03-06');
      expect(result).toEqual({
        comparisonStartDate: '2027-02-28',
        comparisonEndDate: '2027-03-06',
      });
      expect(lengthInDays(result)).toBe(7);
    });
  });

  describe('Week Over Week', () => {
    it.each([
      ['2026-12-06', '2026-12-12', '2026-11-29', '2026-12-05'],
      ['2027-01-03', '2027-01-09', '2026-12-27', '2027-01-02'],
    ])('compares %s to %s with the week before', (start, end, compStart, compEnd) => {
      expect(calculateComparisonDates('Week Over Week', start, end)).toEqual({
        comparisonStartDate: compStart,
        comparisonEndDate: compEnd,
      });
    });
  });
});
