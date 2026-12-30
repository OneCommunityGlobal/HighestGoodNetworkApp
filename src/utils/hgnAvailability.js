export const AVAILABILITY_DAYS = ['Monday', 'Tuesday', 'Wednesday'];

// Keep these strings exactly as they are: the form uses them as the keys
// of the stored availability object.
export const AVAILABILITY_TIMES = [
  'N/A',
  ' 5AM- 6AM',
  ' 6AM- 7AM',
  ' 7AM- 8AM',
  ' 8AM- 9AM',
  '9AM-10AM',
  '10AM-11AM',
  '11AM-12PM',
  '12PM-1PM',
  '1PM-2PM',
  '2PM-3PM',
  '3PM-4PM',
  '4PM-5PM',
  '5PM-6PM',
  '6PM-7PM',
  '7PM-8PM',
];

export const formatTimeLabel = time => {
  const m = /^(\d+)(AM|PM)\s*-\s*(\d+)(AM|PM)$/.exec(time.trim());
  if (!m) return time;
  const [, start, startPeriod, end, endPeriod] = m;
  return startPeriod === endPeriod
    ? `${start}-${end} ${endPeriod}`
    : `${start}${startPeriod}-${end} ${endPeriod}`;
};
// ---------------------------------------------------------------------------
// Normalization helpers.
// AVAILABILITY_TIMES keeps padded strings (' 5AM- 6AM') for the form, while
// stored availability is unpadded ('5AM-6AM, 8AM-9AM'). Always compare slots
// through normalizeSlot / parse helpers below, never with the raw strings.
// ---------------------------------------------------------------------------

const HOURS_PER_PERIOD = 12;
const RANGE_PATTERN = /(\d{1,2})\s*(AM|PM)\s*-\s*(\d{1,2})\s*(AM|PM)/gi;

export const toHour24 = (hour, period) => {
  const base = Number(hour) % HOURS_PER_PERIOD;
  return period.toUpperCase() === 'PM' ? base + HOURS_PER_PERIOD : base;
};

const toHourLabel = hour24 => {
  const period = hour24 >= HOURS_PER_PERIOD ? 'PM' : 'AM';
  return `${hour24 % HOURS_PER_PERIOD || HOURS_PER_PERIOD}${period}`;
};

// ' 5AM- 6AM' -> '5AM-6AM'
export const normalizeSlot = time =>
  typeof time === 'string' ? time.replace(/\s+/g, '').toUpperCase() : '';

export const getSlotStartHour = time => {
  const match = /(\d{1,2})\s*(AM|PM)/i.exec(String(time));
  return match ? toHour24(match[1], match[2]) : null;
};

export const isMarkedNA = value =>
  typeof value === 'string' && value.trim().toUpperCase() === 'N/A';

// Set of 24h start hours covered by a stored day value such as '8AM-9AM, 5AM-6AM'.
export const getSelectedHours = value => {
  const hours = new Set();
  if (typeof value !== 'string') return hours;
  [...value.matchAll(RANGE_PATTERN)].forEach(([, startH, startP, endH, endP]) => {
    const start = toHour24(startH, startP);
    const end = toHour24(endH, endP);
    for (let h = start; h < end; h += 1) hours.add(h);
  });
  return hours;
};

// Bookable call slots in canonical form: ['5AM-6AM', ..., '7PM-8PM'].
export const CALL_TIME_SLOTS = AVAILABILITY_TIMES.filter(time => time !== 'N/A').map(
  normalizeSlot,
);

export const CALL_TIME_ZONE = 'PT';

export const DAY_ABBREVIATIONS = { Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed' };

// '8AM-9AM, 5AM-6AM, 6AM-7AM' -> [{ start: 5, end: 7 }, { start: 8, end: 9 }]
const getHourRanges = value => {
  const ranges = [];
  [...getSelectedHours(value)]
    .sort((a, b) => a - b)
    .forEach(hour => {
      const last = ranges.at(-1);
      if (last && last.end === hour) last.end = hour + 1;
      else ranges.push({ start: hour, end: hour + 1 });
    });
  return ranges;
};

// '8AM-9AM, 5AM-6AM, 6AM-7AM' -> '5AM-7AM, 8AM' (sorted, adjacent slots merged).
export const formatDayAvailability = value => {
  if (isMarkedNA(value)) return 'N/A';
  return getHourRanges(value)
    .map(({ start, end }) =>
      end - start === 1 ? toHourLabel(start) : `${toHourLabel(start)}-${toHourLabel(end)}`,
    )
    .join(', ');
};

// Turns one day of form checkboxes into the text that is stored:
// { ' 5AM- 6AM': true, ' 6AM- 7AM': true, '5PM-6PM': true } -> '5AM-7AM, 5PM-6PM'
export const serializeDaySelection = (selection = {}) => {
  const selectedSlots = Object.keys(selection).filter(time => selection[time]);
  const ranges = getHourRanges(selectedSlots.join(', '));
  if (!ranges.length) return 'N/A';
  return ranges.map(({ start, end }) => `${toHourLabel(start)}-${toHourLabel(end)}`).join(', ');
};

// { Monday: '5AM-6AM', Tuesday: '8AM-9AM, 5AM-6AM', Wednesday: 'N/A' }
//   -> ['Mon: 5AM', 'Tue: 5AM, 8AM', 'Wed: N/A']
export const formatAvailabilityLines = availability => {
  if (!availability || typeof availability !== 'object') return [];
  return AVAILABILITY_DAYS.map(day => {
    const text = formatDayAvailability(availability[day]);
    return text ? `${DAY_ABBREVIATIONS[day]}: ${text}` : null;
  }).filter(Boolean);
};

// { day: 'Monday', slot: '5AM-6AM' } -> 'Mon 5-6 AM PT'
export const formatCallTime = callTime => {
  if (!callTime?.day || !callTime?.slot) return '';
  const day = DAY_ABBREVIATIONS[callTime.day] || callTime.day;
  return `${day} ${formatTimeLabel(callTime.slot)} ${CALL_TIME_ZONE}`;
};
export const matchesAvailabilityFilter = (availability, filters) =>
  Object.entries(filters).every(([day, selectedSlots]) => {
    const dayValue = availability?.[day];
    const selectedHours = getSelectedHours(dayValue);

    return Object.entries(selectedSlots).every(([time, checked]) => {
      if (!checked) return true;

      if (time === 'N/A') {
        return isMarkedNA(dayValue);
      }

      return selectedHours.has(getSlotStartHour(time));
    });
  });