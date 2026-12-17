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
  const m = time.trim().match(/^(\d+)(AM|PM)\s*-\s*(\d+)(AM|PM)$/);
  if (!m) return time;
  const [, start, startPeriod, end, endPeriod] = m;
  return startPeriod === endPeriod
    ? `${start}-${end} ${endPeriod}`
    : `${start}${startPeriod}-${end} ${endPeriod}`;
};