const startOfDay = date => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

const addDays = (date, days) => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};

/**
 * Parse a date input into local midnight of that calendar day.
 * A plain "YYYY-MM-DD" string (what <input type="date"> gives) is read as a local date —
 * `new Date('2026-11-28')` would be UTC midnight, i.e. the previous day in US timezones.
 */
export function toLocalDay(dateInput) {
  if (!dateInput) return null;
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    const [year, month, day] = dateInput.split('-').map(Number);
    return new Date(year, month - 1, day);
  }
  const d = new Date(dateInput);
  return Number.isNaN(d.getTime()) ? null : startOfDay(d);
}

export function isSameLocalDay(date1, date2) {
  const d1 = toLocalDay(date1);
  const d2 = toLocalDay(date2);
  return Boolean(d1 && d2 && d1.getTime() === d2.getTime());
}

export function isTomorrow(dateString, now = new Date()) {
  return isSameLocalDay(dateString, addDays(startOfDay(now), 1));
}

/**
 * True if the event falls on the current weekend (when today is Saturday or Sunday)
 * or the upcoming one (Monday–Friday).
 */
export function isComingWeekend(dateString, now = new Date()) {
  const eventDay = toLocalDay(dateString);
  if (!eventDay) return false;
  const today = startOfDay(now);
  const day = today.getDay(); // 0 = Sunday, 6 = Saturday
  const saturday = addDays(today, day === 0 ? -1 : 6 - day);
  const sunday = addDays(saturday, 1);
  return eventDay >= saturday && eventDay <= sunday;
}
