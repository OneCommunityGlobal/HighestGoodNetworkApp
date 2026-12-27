import { useEffect } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useHistory } from 'react-router-dom';
import { toast } from 'react-toastify';
import styles from './RegistrationPopup.module.css';

const DEFAULT_EVENT_DURATION_MS = 60 * 60 * 1000;

const parseActivityDate = raw => {
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const MDY_DATE_REGEX = /^(\d{2})-(\d{2})-(\d{4})$/;
const TZ_SUFFIX_REGEX = /\b(AM|PM)\b.*$/i;

const normalizeDateString = dateStr => {
  const cleaned = String(dateStr)
    .replaceAll(/\b(\d+)(st|nd|rd|th)\b/gi, '$1')
    .trim();
  const mdy = MDY_DATE_REGEX.exec(cleaned);
  return mdy ? `${mdy[3]}-${mdy[1]}-${mdy[2]}` : cleaned;
};

const extractTimeCandidates = timeStr => {
  if (!timeStr) return [];
  const rawTimePart = String(timeStr)
    .split('-')[0]
    .trim();
  if (!rawTimePart) return [];
  const strippedTz = rawTimePart.replace(TZ_SUFFIX_REGEX, '$1').trim();
  return strippedTz && strippedTz !== rawTimePart ? [rawTimePart, strippedTz] : [rawTimePart];
};

const parseFromFormattedDateAndTime = (dateStr, timeStr) => {
  if (!dateStr) return null;
  const normalizedDate = normalizeDateString(dateStr);
  const candidates = extractTimeCandidates(timeStr);
  for (const candidate of candidates) {
    const parsed = parseActivityDate(`${normalizedDate} ${candidate}`);
    if (parsed) return parsed;
  }
  return parseActivityDate(normalizedDate);
};

const formatIcsTimestamp = date => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null;
  return `${
    date
      .toISOString()
      .replaceAll(/[-:]/g, '')
      .split('.')[0]
  }Z`;
};

const escapeIcsText = value =>
  String(value ?? '')
    .replaceAll('\\', '\\\\')
    .replaceAll(';', String.raw`\;`)
    .replaceAll(',', String.raw`\,`)
    .replaceAll(/\r?\n/g, String.raw`\n`);

const resolveCalendarRange = activity => {
  let start =
    parseActivityDate(activity?.startTime) ||
    parseActivityDate(activity?.startDate) ||
    parseFromFormattedDateAndTime(activity?.date, activity?.time);

  if (!start) {
    start = new Date();
  }

  let end = parseActivityDate(activity?.endTime);
  if (!end && activity?.date && activity?.time && String(activity.time).includes('-')) {
    const [, endPart] = String(activity.time).split('-');
    end = parseFromFormattedDateAndTime(activity.date, endPart);
  }
  if (!end || end <= start) {
    end = new Date(start.getTime() + DEFAULT_EVENT_DURATION_MS);
  }

  return {
    dtStart: formatIcsTimestamp(start),
    dtEnd: formatIcsTimestamp(end),
  };
};

const getResolvedTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const ISO_OR_DATE_REGEX = /^\d{4}-\d{2}-\d{2}(?:T|$)/;

const formatDisplayDate = activity => {
  if (activity?.date && !ISO_OR_DATE_REGEX.test(String(activity.date).trim())) {
    return activity.date;
  }
  const timeZone = getResolvedTimeZone();
  const parsed = parseActivityDate(activity?.startTime || activity?.startDate || activity?.date);
  if (!parsed) return 'Date TBD';
  return parsed.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone,
  });
};

const formatTimePart = (date, timeZone = getResolvedTimeZone()) =>
  date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
  });

const formatDisplayTime = activity => {
  if (activity?.time) return activity.time;
  const timeZone = getResolvedTimeZone();
  const start = parseActivityDate(activity?.startTime || activity?.startDate);
  if (!start) return 'Time TBD';
  const end = parseActivityDate(activity?.endTime);
  if (end && end > start) {
    return `${formatTimePart(start, timeZone)} - ${formatTimePart(end, timeZone)}`;
  }
  return formatTimePart(start, timeZone);
};

function RegistrationPopup({ onClose, activity, userName, userEmail }) {
  const darkMode = useSelector(state => state.theme?.darkMode);
  const history = useHistory();

  const eventName = activity?.name || activity?.title || 'Activity';
  const attendeeName = userName || 'Participant';
  const eventDate = formatDisplayDate(activity);
  const eventTime = formatDisplayTime(activity);
  const eventLocation = activity?.location || activity?.venue || 'Location TBD';
  const eventId = activity?._id || activity?.id || '';

  useEffect(() => {
    const onKeyDown = e => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleDetailsClick = () => {
    if (!eventId) {
      toast.info('Event details are not available for this activity.');
      return;
    }
    history.push(`/communityportal/activity/${eventId}/event`);
    onClose?.();
  };

  const handleAddToCalendar = () => {
    try {
      const now = formatIcsTimestamp(new Date());
      const { dtStart, dtEnd } = resolveCalendarRange(activity);
      const description =
        activity?.description ||
        `Registration confirmation for ${eventName} (${eventDate} ${eventTime})`;
      const ics = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Highest Good Network//Event Confirmation//EN',
        'BEGIN:VEVENT',
        `UID:${Date.now()}@highestgoodnetwork.com`,
        `DTSTAMP:${now}`,
        `DTSTART:${dtStart}`,
        `DTEND:${dtEnd}`,
        `SUMMARY:${escapeIcsText(eventName)}`,
        `DESCRIPTION:${escapeIcsText(description)}`,
        `LOCATION:${escapeIcsText(eventLocation)}`,
        'STATUS:CONFIRMED',
        'END:VEVENT',
        'END:VCALENDAR',
      ].join('\r\n');

      const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      const url = globalThis.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const safeFileName = eventName.replaceAll(/[^a-z0-9]/gi, '_').toLowerCase() || 'event';
      link.download = `${safeFileName}.ics`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      globalThis.URL.revokeObjectURL(url);

      toast.success('Calendar event downloaded!');
    } catch {
      toast.error('Failed to download calendar event');
    }
  };

  const handleViewInEmail = () => {
    const emailNote = userEmail ? ` (${userEmail})` : '';
    toast.info(
      `Email notifications are not available yet${emailNote}. Please download your ticket or add this event to your calendar to save your registration details.`,
    );
  };

  const handleDownloadTicket = () => {
    try {
      const ticketText = [
        '=== EVENT REGISTRATION TICKET ===',
        `Event: ${eventName}`,
        `Attendee: ${attendeeName}`,
        userEmail ? `Email: ${userEmail}` : null,
        `Date: ${eventDate}`,
        `Time: ${eventTime}`,
        `Location: ${eventLocation}`,
        eventId ? `Event ID: ${eventId}` : null,
        'Status: Confirmed',
        '=================================',
      ]
        .filter(Boolean)
        .join('\n');

      const blob = new Blob([ticketText], { type: 'text/plain;charset=utf-8' });
      const url = globalThis.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const safeFileName = eventName.replaceAll(/[^a-z0-9]/gi, '_').toLowerCase() || 'event';
      link.download = `ticket-${safeFileName}.txt`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      globalThis.URL.revokeObjectURL(url);

      toast.success('Ticket downloaded successfully!');
    } catch {
      toast.error('Failed to download ticket');
    }
  };

  return (
    <div className={styles.popupOverlay}>
      <button
        type="button"
        className={styles.backdropButton}
        onClick={onClose}
        aria-label="Dismiss registration dialog"
        tabIndex={-1}
        data-testid="popup-overlay"
      />
      <div
        className={`${styles.popupWrapper} ${darkMode ? styles.darkMode : ''}`}
        data-testid="popup-wrapper"
      >
        <dialog open className={styles.popup} aria-labelledby="registration-popup-title">
          <div className={styles.popupHeader}>
            <span id="registration-popup-title">Registration Successful!</span>
            <button
              type="button"
              className={`${styles.closeBtn} ${darkMode ? styles.closeBtnDark : ''}`}
              onClick={onClose}
              aria-label="Close registration popup"
            >
              ×
            </button>
          </div>

          <div className={styles.popupContent}>
            <h2>Thank you for Registering!</h2>
            <p className={styles.eventName}>
              <strong>{eventName}</strong>
            </p>

            <button type="button" className={styles.eventDetailsBtn} onClick={handleDetailsClick}>
              (Click for more details)
            </button>

            <p className={styles.userFullName}>{attendeeName}</p>

            <div className={styles.eventInfo}>
              <span>{eventDate}</span>
              <span>{eventTime}</span>
              <span>{eventLocation}</span>
            </div>

            <button type="button" className={styles.calendarBtn} onClick={handleAddToCalendar}>
              Add to my calendar
            </button>

            <div className={styles.popupFooter}>
              <button type="button" className={styles.emailBtn} onClick={handleViewInEmail}>
                View details in Email
              </button>
              <button type="button" className={styles.downloadBtn} onClick={handleDownloadTicket}>
                Download Ticket
              </button>
            </div>
          </div>
        </dialog>
      </div>
    </div>
  );
}

RegistrationPopup.propTypes = {
  onClose: PropTypes.func,
  activity: PropTypes.shape({
    _id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    name: PropTypes.string,
    title: PropTypes.string,
    date: PropTypes.string,
    time: PropTypes.string,
    startTime: PropTypes.string,
    endTime: PropTypes.string,
    startDate: PropTypes.string,
    location: PropTypes.string,
    venue: PropTypes.string,
    description: PropTypes.string,
  }),
  userName: PropTypes.string,
  userEmail: PropTypes.string,
};

RegistrationPopup.defaultProps = {
  onClose: () => {},
  activity: null,
  userName: '',
  userEmail: '',
};

export default RegistrationPopup;
