/** Returns the requested weekday occurrence in a zero-based month at local midnight. */
function nthWeekday(year, month, weekday, occurrence) {
  const first = new Date(year, month, 1);
  return new Date(year, month, 1 + ((weekday - first.getDay() + 7) % 7) + 7 * (occurrence - 1));
}

/** Returns the last requested weekday in a zero-based month at local midnight. */
function lastWeekday(year, month, weekday) {
  const last = new Date(year, month + 1, 0);
  last.setDate(last.getDate() - ((last.getDay() - weekday + 7) % 7));
  return last;
}

/** Generates the seven supported holidays for a year with local dates and year-specific IDs. */
export default function getGovernmentHolidays(year) {
  return [
    { id: 'holiday-new-year', title: "New Year's Day", date: new Date(year, 0, 1) },
    {
      id: 'holiday-mlk',
      title: 'Martin Luther King Jr. Day',
      date: nthWeekday(year, 0, 1, 3),
    },
    { id: 'holiday-memorial', title: 'Memorial Day', date: lastWeekday(year, 4, 1) },
    { id: 'holiday-independence', title: 'Independence Day', date: new Date(year, 6, 4) },
    { id: 'holiday-labor', title: 'Labor Day', date: nthWeekday(year, 8, 1, 1) },
    { id: 'holiday-thanksgiving', title: 'Thanksgiving', date: nthWeekday(year, 10, 4, 4) },
    { id: 'holiday-christmas', title: 'Christmas Day', date: new Date(year, 11, 25) },
  ].map(holiday => ({ ...holiday, id: `${holiday.id}-${year}` }));
}
