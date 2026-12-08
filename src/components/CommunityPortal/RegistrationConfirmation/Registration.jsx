import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useLocation, useParams } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import { ENDPOINTS } from '../../../utils/URL';
import styles from './Registration.module.css';
import RegistrationPopup from './RegistrationPopup';

const getResolvedTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const ISO_OR_DATE_REGEX = /^\d{4}-\d{2}-\d{2}(?:T|$)/;

const formatDisplayDate = event => {
  const timeZone = getResolvedTimeZone();
  const raw = event?.startTime || event?.startDate || event?.date;
  if (!raw) return 'Date TBD';
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    const [year, month, day] = raw
      .trim()
      .split('-')
      .map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return event?.date || 'Date TBD';
  return parsed.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone,
  });
};

const formatDisplayTime = event => {
  const timeZone = getResolvedTimeZone();
  const startRaw = event?.startTime || event?.startDate;
  if (!startRaw) return event?.time || 'Time TBD';
  const start = new Date(startRaw);
  if (Number.isNaN(start.getTime())) return event?.time || 'Time TBD';
  const fmt = d =>
    d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone,
    });
  if (event?.endTime) {
    const end = new Date(event.endTime);
    if (!Number.isNaN(end.getTime()) && end > start) {
      return `${fmt(start)} - ${fmt(end)}`;
    }
  }
  return fmt(start);
};

const isRawDateValue = value => typeof value === 'string' && ISO_OR_DATE_REGEX.test(value.trim());

const buildPopupActivity = event => ({
  _id: event?._id,
  id: event?._id || event?.id || '',
  name: event?.title || event?.name || 'Activity',
  title: event?.title || event?.name || 'Activity',
  date:
    event?.date && !isRawDateValue(event.date) && !event?.startTime && !event?.startDate
      ? event.date
      : formatDisplayDate(event),
  time: formatDisplayTime(event),
  startTime: event?.startTime || event?.startDate || event?.date,
  endTime: event?.endTime,
  location: event?.location || event?.venue || 'Location TBD',
  description: event?.description,
});

const loadRegistrationEvents = async targetActivityId => {
  if (targetActivityId) {
    const response = await axios.get(ENDPOINTS.EVENTS_BY_ID(targetActivityId));
    const eventData = response.data?.event || response.data;
    return eventData ? [eventData] : [];
  }
  const response = await axios.get(ENDPOINTS.EVENTS);
  return Array.isArray(response.data) ? response.data : response.data?.events || [];
};

const mergeRegisteredEvent = (selectedEvent, returnedEvent, userId, displayName) => {
  if (returnedEvent && (returnedEvent._id || returnedEvent.id || returnedEvent.title)) {
    return { ...selectedEvent, ...returnedEvent };
  }
  return {
    ...selectedEvent,
    currentAttendees: (selectedEvent.currentAttendees || 0) + 1,
    resources: [
      ...(selectedEvent.resources || []),
      {
        userID: userId,
        name: displayName,
        profilePic: '',
        location: selectedEvent.location || selectedEvent.venue || 'TBD',
      },
    ],
  };
};

const notifyRegistrationError = err => {
  if (err?.response?.status === 409) {
    toast.info('You are already registered for this activity.');
    return;
  }
  const message = err?.response?.data?.error || err?.response?.data?.message;
  toast.error(message || 'Failed to register for this activity. Please try again.');
};

function RegistrationPage() {
  const { activityId: paramActivityId } = useParams();
  const location = useLocation();
  const darkMode = useSelector(state => state.theme?.darkMode);
  const userProfile = useSelector(state => state.userProfile);
  const authUser = useSelector(state => state.auth?.user);

  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [showPopup, setShowPopup] = useState(false);
  const [registeredActivity, setRegisteredActivity] = useState(null);

  const queryActivityId = useMemo(
    () => new URLSearchParams(location?.search || '').get('activityId') || '',
    [location?.search],
  );
  const targetActivityId = paramActivityId || queryActivityId;

  useEffect(() => {
    let mounted = true;
    const fetchActivities = async () => {
      setLoading(true);
      setError('');
      try {
        const list = await loadRegistrationEvents(targetActivityId);
        if (!mounted) return;
        setEvents(list);
        const first = list[0];
        setSelectedEventId(first ? String(first._id || first.id || '') : '');
      } catch {
        if (!mounted) return;
        setError('Unable to load activities. Please try again later.');
        setEvents([]);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void fetchActivities();
    return () => {
      mounted = false;
    };
  }, [targetActivityId]);

  const selectedEvent = useMemo(
    () =>
      events.find(evt => String(evt._id || evt.id || '') === String(selectedEventId)) ||
      events[0] ||
      null,
    [events, selectedEventId],
  );

  const resolveUserId = () => authUser?.userid || authUser?._id || userProfile?._id || null;

  const resolveUserName = () => {
    const first = userProfile?.firstName || authUser?.firstName;
    const last = userProfile?.lastName || authUser?.lastName;
    if (first && last) return `${first} ${last}`.trim();
    if (first) return first.trim();
    if (authUser?.email) return authUser.email;
    return 'Participant';
  };

  const resolveUserEmail = () => authUser?.email || userProfile?.email || '';

  const spotsLeft = useMemo(() => {
    if (!selectedEvent) return null;
    if (selectedEvent.maxAttendees !== undefined && selectedEvent.currentAttendees !== undefined) {
      return Math.max(
        0,
        Number(selectedEvent.maxAttendees) - Number(selectedEvent.currentAttendees),
      );
    }
    if (selectedEvent.capacity !== undefined) {
      return Math.max(0, Number(selectedEvent.capacity));
    }
    return null;
  }, [selectedEvent]);

  const isAlreadyRegistered = useMemo(() => {
    if (!selectedEvent?.resources?.length) return false;
    const userId = resolveUserId();
    const userNameLower = resolveUserName().toLowerCase();
    return selectedEvent.resources.some(resource =>
      userId
        ? String(resource?.userID?._id ?? resource?.userID ?? '') === String(userId)
        : resource?.name?.toLowerCase() === userNameLower,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedEvent, authUser, userProfile]);

  const handleRegisterClick = async () => {
    if (!selectedEvent || isRegistering) return;

    const eventId = !selectedEvent._isMock ? selectedEvent._id || selectedEvent.id : '';
    if (!eventId) {
      toast.error('Unable to register: missing activity ID.');
      return;
    }
    if (spotsLeft === 0) {
      toast.error('No spots available for this activity.');
      return;
    }
    if (isAlreadyRegistered) {
      toast.info('You are already registered for this activity.');
      return;
    }

    const userId = resolveUserId();
    const displayName = resolveUserName();
    setIsRegistering(true);

    try {
      const response = await axios.post(ENDPOINTS.REGISTER_FOR_EVENT(eventId), {
        userId,
        name: displayName,
        profilePic: null,
        location: selectedEvent.location || selectedEvent.venue || 'TBD',
      });

      if (response.status === 200 || response.status === 201) {
        const returnedEvent = response.data?.activity || response.data;
        const updatedEvent = mergeRegisteredEvent(
          selectedEvent,
          returnedEvent,
          userId,
          displayName,
        );

        setEvents(prev =>
          prev.map(evt => (String(evt._id || evt.id) === String(eventId) ? updatedEvent : evt)),
        );
        setRegisteredActivity(buildPopupActivity(updatedEvent));
        toast.success('Registration successful!');
        setShowPopup(true);
      }
    } catch (err) {
      notifyRegistrationError(err);
    } finally {
      setIsRegistering(false);
    }
  };

  const handleClosePopup = () => {
    setShowPopup(false);
  };

  let registerLabel = 'Register';
  if (isRegistering) registerLabel = 'Registering...';
  else if (isAlreadyRegistered) registerLabel = 'Registered';
  else if (spotsLeft === 0) registerLabel = 'Event Full';

  return (
    <div className={darkMode ? styles.darkMode : ''} data-testid="registration-page-wrapper">
      <div className={styles.container}>
        <div className={styles.card}>
          <h1 className={styles.title}>Activity Registration</h1>

          {loading && <p className={styles.statusText}>Loading activities...</p>}

          {!loading && error && <p className={styles.statusText}>{error}</p>}

          {!loading && !error && !selectedEvent && (
            <p className={styles.statusText}>No activities available for registration right now.</p>
          )}

          {!loading && !error && selectedEvent && (
            <>
              {events.length > 1 && (
                <div className={styles.selectorGroup}>
                  <label htmlFor="activity-select" className={styles.selectorLabel}>
                    Select Activity
                  </label>
                  <select
                    id="activity-select"
                    className={styles.eventSelect}
                    value={String(selectedEvent._id || selectedEvent.id || '')}
                    onChange={e => {
                      setSelectedEventId(e.target.value);
                      setShowPopup(false);
                    }}
                  >
                    {events.map(evt => {
                      const id = String(evt._id || evt.id || '');
                      return (
                        <option key={id || evt.title || evt.name} value={id}>
                          {evt.title || evt.name || 'Untitled Activity'}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              <div className={styles.eventSummary}>
                <h2 className={styles.eventTitle}>
                  {selectedEvent.title || selectedEvent.name || 'Activity'}
                </h2>
                <p className={styles.eventMeta}>
                  <strong>Date:</strong> {formatDisplayDate(selectedEvent)}
                </p>
                <p className={styles.eventMeta}>
                  <strong>Time:</strong> {formatDisplayTime(selectedEvent)}
                </p>
                <p className={styles.eventMeta}>
                  <strong>Location:</strong>{' '}
                  {selectedEvent.location || selectedEvent.venue || 'Location TBD'}
                </p>
                {spotsLeft !== null && (
                  <p className={styles.eventMeta}>
                    <strong>Availability:</strong> {spotsLeft} spots left
                  </p>
                )}
                {selectedEvent.description && (
                  <p className={styles.eventDescription}>{selectedEvent.description}</p>
                )}
              </div>

              <button
                type="button"
                className={styles.registerButton}
                onClick={handleRegisterClick}
                disabled={isRegistering || spotsLeft === 0 || isAlreadyRegistered}
              >
                {registerLabel}
              </button>
            </>
          )}
        </div>

        {showPopup && registeredActivity && (
          <RegistrationPopup
            onClose={handleClosePopup}
            activity={registeredActivity}
            userName={resolveUserName()}
            userEmail={resolveUserEmail()}
          />
        )}
      </div>
    </div>
  );
}

export default RegistrationPage;
