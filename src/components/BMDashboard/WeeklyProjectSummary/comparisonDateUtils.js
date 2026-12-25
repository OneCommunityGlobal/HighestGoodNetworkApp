import moment from 'moment';

export const COMPARISON_OPTIONS = [
  'No Comparison',
  'Week Over Week',
  'Month Over Month',
  'Year Over Year',
];

// Default: compare the last full Sun–Sat week with the full week before it.
export const DEFAULT_COMPARISON = 'Week Over Week';

export function shiftComparisonDate(date, diffDays, type) {
  if (type === 'Week Over Week') return new Date(date.setUTCDate(date.getUTCDate() - diffDays));
  if (type === 'Month Over Month')
    return moment
      .utc(date)
      .subtract(1, 'month')
      .toDate();
  if (type === 'Year Over Year')
    return moment
      .utc(date)
      .subtract(1, 'year')
      .toDate();
  return null;
}

// The comparison window always has the same number of days as the current one: only its start is
// shifted, so a week is never compared with a longer or shorter period near month ends.
export function calculateComparisonDates(comparisonType, fromDate, toDate) {
  if (comparisonType === 'No Comparison' || !fromDate || !toDate) {
    return {
      comparisonStartDate: null,
      comparisonEndDate: null,
    };
  }

  const start = moment.utc(fromDate);
  const end = moment.utc(toDate);
  const diffDays = Math.abs(end.diff(start, 'days')) + 1;
  const shiftedStart = shiftComparisonDate(start.toDate(), diffDays, comparisonType);

  if (!shiftedStart) {
    return {
      comparisonStartDate: null,
      comparisonEndDate: null,
    };
  }

  const shiftedEnd = moment.utc(shiftedStart).add(diffDays - 1, 'days');

  return {
    comparisonStartDate: moment.utc(shiftedStart).format('YYYY-MM-DD'),
    comparisonEndDate: shiftedEnd.format('YYYY-MM-DD'),
  };
}

export function parseWeeklySummaryDateRange(dateRange) {
  if (!dateRange || typeof dateRange !== 'string') return { startDate: null, endDate: null };

  const [startText, endText] = dateRange.split(' - ');
  if (!startText || !endText) return { startDate: null, endDate: null };

  const normalizeDateText = value => {
    const parsed = moment(value, 'MMM DD, YY');
    return parsed.isValid() ? parsed.format('YYYY-MM-DD') : null;
  };

  return {
    startDate: normalizeDateText(startText),
    endDate: normalizeDateText(endText),
  };
}
