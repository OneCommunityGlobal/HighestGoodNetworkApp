import { toFullEventDatetime } from '~/utils/timezoneUtils';

export const eventRegistrationPath = eventId => `/communityportal/Activities/Register/${eventId}`;

export function eventStart(event) {
  const start = toFullEventDatetime(event.date, event.startTime);
  return new Date(start && Number.isFinite(Date.parse(start)) ? start : event.date);
}

export const eventEnd = event =>
  event.endTime ? new Date(toFullEventDatetime(event.date, event.endTime)) : null;

export const formatEventTime = date =>
  date && Number.isFinite(date.getTime())
    ? date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    : '';

export function calendarEventUrl(event) {
  const start = eventStart(event);
  const end = eventEnd(event);
  if (!Number.isFinite(start.getTime()) || !end || !Number.isFinite(end.getTime())) return null;
  const format = date =>
    date
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}/, '');
  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${format(start)}/${format(end)}`,
    details: event.description || '',
    location: event.location || '',
  });
  return `https://www.google.com/calendar/render?${query}`;
}
