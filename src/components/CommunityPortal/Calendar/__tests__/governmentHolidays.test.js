import getGovernmentHolidays from '../governmentHolidays';

const expectedDates = [
  [
    2026,
    [
      [1, 1],
      [1, 19],
      [5, 25],
      [7, 4],
      [9, 7],
      [11, 26],
      [12, 25],
    ],
  ],
  [
    2027,
    [
      [1, 1],
      [1, 18],
      [5, 31],
      [7, 4],
      [9, 6],
      [11, 25],
      [12, 25],
    ],
  ],
];

test.each(expectedDates)('generates all seven local-midnight holidays for %s', (year, dates) => {
  const holidays = getGovernmentHolidays(year);
  expect(holidays.map(holiday => holiday.title)).toEqual([
    "New Year's Day",
    'Martin Luther King Jr. Day',
    'Memorial Day',
    'Independence Day',
    'Labor Day',
    'Thanksgiving',
    'Christmas Day',
  ]);
  expect(holidays.map(({ date }) => [date.getMonth() + 1, date.getDate()])).toEqual(dates);
  holidays.forEach(({ date }) => {
    expect(date.getFullYear()).toBe(year);
    expect([
      date.getHours(),
      date.getMinutes(),
      date.getSeconds(),
      date.getMilliseconds(),
    ]).toEqual([0, 0, 0, 0]);
  });
});

test.each([2024, 2026, 2027, 2028, 2032])('preserves fixed and weekday rules for %s', year => {
  const [
    newYear,
    mlk,
    memorial,
    independence,
    labor,
    thanksgiving,
    christmas,
  ] = getGovernmentHolidays(year);
  expect([newYear.date.getMonth(), newYear.date.getDate()]).toEqual([0, 1]);
  expect([independence.date.getMonth(), independence.date.getDate()]).toEqual([6, 4]);
  expect([christmas.date.getMonth(), christmas.date.getDate()]).toEqual([11, 25]);
  for (const [holiday, month, weekday, min, max] of [
    [mlk, 0, 1, 15, 21],
    [memorial, 4, 1, 25, 31],
    [labor, 8, 1, 1, 7],
    [thanksgiving, 10, 4, 22, 28],
  ]) {
    expect(holiday.date.getMonth()).toBe(month);
    expect(holiday.date.getDay()).toBe(weekday);
    expect(holiday.date.getDate()).toBeGreaterThanOrEqual(min);
    expect(holiday.date.getDate()).toBeLessThanOrEqual(max);
  }
});

test('uses stable IDs that are unique across years', () => {
  const holidays = [2026, 2027].flatMap(getGovernmentHolidays);
  expect(new Set(holidays.map(({ id }) => id)).size).toBe(14);
  expect(getGovernmentHolidays(2026)).toEqual(getGovernmentHolidays(2026));
});
