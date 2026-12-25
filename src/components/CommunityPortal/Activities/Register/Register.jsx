import { useState, useEffect, useMemo, useRef } from 'react';
import { useHistory, useLocation, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import CalendarWidget from 'react-calendar';
import 'react-calendar/dist/Calendar.css';
import axios from 'axios';
import { getEventFaqs } from '~/actions/eventFaqActions';

import styles from './Register.module.css';
import { ENDPOINTS } from '../../../../utils/URL';

import EventDescription from './EventDescription';
import ShareAvailability from './ShareAvailability';
import RegistrationPopup from '../../RegistrationConfirmation/RegistrationPopup';

const MOCK_BOOKED_DATES = [
  new Date(2025, 11, 15),
  new Date(2025, 11, 20),
  new Date(2025, 11, 25),
  new Date(2026, 0, 5),
];

const MOCK_AVAILABLE_DATES = [
  new Date(2026, 4, 10),
  new Date(2026, 4, 15),
  new Date(2026, 4, 22),
  new Date(2026, 5, 5),
  new Date(2026, 5, 12),
];

const themed = (darkMode, base, dark) => `${styles[base]} ${darkMode ? styles[dark] : ''}`;

const getResolvedTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

const formatDateInTimeZone = (value, timeZone = getResolvedTimeZone()) => {
  if (!value) return '';
  if (typeof value === 'string') {
    const m = DATE_ONLY_REGEX.exec(value.trim());
    if (m) {
      return new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
      }).format(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    }
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    timeZone,
  }).format(d);
};

const formatTimeInTimeZone = (value, timeZone = getResolvedTimeZone()) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone,
  }).format(d);
};

const formatTimeRange = (raw, timeZone = getResolvedTimeZone()) => {
  const startRaw = raw?.startTime || raw?.startDate;
  if (startRaw) {
    const startFormatted = formatTimeInTimeZone(startRaw, timeZone);
    const endFormatted = raw?.endTime ? formatTimeInTimeZone(raw.endTime, timeZone) : '';
    if (startFormatted && endFormatted) {
      return `${startFormatted} - ${endFormatted}`;
    }
    return startFormatted;
  }
  if (raw?.time) return raw.time;
  return formatTimeInTimeZone(raw?.date, timeZone);
};

const buildPopupActivity = (raw, fallbackId) => {
  const timeZone = getResolvedTimeZone();
  const id = raw?._id || raw?.id || fallbackId || '';
  const name = raw?.title || raw?.name || 'Activity';
  const dateSource = raw?.startTime || raw?.startDate || raw?.date;
  return {
    _id: raw?._id,
    id,
    name,
    title: name,
    date: formatDateInTimeZone(dateSource, timeZone),
    time: formatTimeRange(raw, timeZone),
    startTime: raw?.startTime || raw?.startDate || raw?.date,
    endTime: raw?.endTime,
    location: raw?.location || raw?.venue || 'Location TBD',
    description: raw?.description,
  };
};

const decodeTokenPayload = () => {
  if (typeof globalThis === 'undefined' || typeof globalThis.atob !== 'function') return null;
  try {
    const token = globalThis.localStorage.getItem('token');
    if (!token) return null;
    const segment = token.split('.')[1];
    if (!segment) return null;
    const normalized = segment.replaceAll('-', '+').replaceAll('_', '/');
    const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
    return JSON.parse(globalThis.atob(padded));
  } catch {
    return null;
  }
};

const fetchActivityFromApi = async requestedActivityId => {
  if (requestedActivityId) {
    const res = await axios.get(ENDPOINTS.EVENTS_BY_ID(requestedActivityId));
    return res.data?.event || res.data || null;
  }
  const res = await axios.get(ENDPOINTS.EVENTS);
  const list = Array.isArray(res.data) ? res.data : res.data?.events || [];
  return list[0] || null;
};

const mergeRegisteredActivity = (activity, returned, userId, displayName) => {
  if (returned && (returned._id || returned.id || returned.title)) {
    return { ...activity, ...returned };
  }
  return {
    ...activity,
    currentAttendees: (activity.currentAttendees || 0) + 1,
    resources: [
      ...(activity.resources || []),
      {
        userID: userId,
        name: displayName,
        profilePic: '',
        location: activity.location || activity.venue || 'TBD',
      },
    ],
  };
};

const submitRegistrationRequest = async ({ activity, targetId, userId, displayName }) => {
  if (!activity || activity._isMock || !targetId) {
    return null;
  }
  const response = await axios.post(ENDPOINTS.REGISTER_FOR_EVENT(targetId), {
    userId,
    name: displayName,
    profilePic: null,
    location: activity.location || activity.venue || 'TBD',
  });
  if (response.status !== 200 && response.status !== 201) {
    return null;
  }
  const returned = response.data?.activity || response.data;
  return mergeRegisteredActivity(activity, returned, userId, displayName);
};

const handleRegistrationFailure = (err, targetId, onAlreadyRegistered) => {
  if (err?.response?.status === 409) {
    if (targetId) onAlreadyRegistered(String(targetId));
    toast.info('You have already confirmed attendance for this event.');
    return;
  }
  const serverMessage = err?.response?.data?.error || err?.response?.data?.message;
  toast.error(serverMessage || 'Failed to confirm attendance. Please try again.');
};

const getRegisterButtonLabel = ({
  canRegisterWithApi,
  isRegistering,
  isAlreadyRegistered,
  availability,
}) => {
  if (!canRegisterWithApi) return 'Registration Unavailable';
  if (isRegistering) return 'Registering...';
  if (isAlreadyRegistered) return 'Registered';
  if (availability === 0) return 'Event Full';
  return 'Register';
};

const resolveLegendIndicatorClass = (darkMode, darkClass, lightClass) =>
  darkMode ? styles[darkClass] : `${styles['legend-indicator']} ${styles[lightClass]}`;

function Register() {
  const { activityId: paramActivityId } = useParams();
  const location = useLocation();
  const queryActivityId = useMemo(
    () => new URLSearchParams(location?.search || '').get('activityId') || '',
    [location?.search],
  );
  const requestedActivityId = paramActivityId || queryActivityId;

  const history = useHistory();
  const darkMode = useSelector(state => state.theme?.darkMode);
  const userProfile = useSelector(state => state.userProfile);
  const authUser = useSelector(state => state.auth?.user);

  const [activity, setActivity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [availability, setAvailability] = useState(0);
  const [isRegistering, setIsRegistering] = useState(false);
  const [registrants, setRegistrants] = useState([]);
  const [registeredEventId, setRegisteredEventId] = useState(null);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);
  const [popupActivity, setPopupActivity] = useState(null);

  const effectiveActivityId = requestedActivityId || activity?._id || activity?.id || 'default';
  const activeEventId = String(requestedActivityId || activity?._id || activity?.id || '');
  const activeEventIdRef = useRef(activeEventId);
  const storageKey = useMemo(() => `activity-${effectiveActivityId}-registrants`, [
    effectiveActivityId,
  ]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const tokenPayload = useMemo(() => decodeTokenPayload(), [authUser?.userid]);

  useEffect(() => {
    activeEventIdRef.current = activeEventId;
  }, [activeEventId]);

  useEffect(
    () => () => {
      activeEventIdRef.current = '';
    },
    [],
  );

  // Reset per-event registration modal state when navigating between events
  useEffect(() => {
    activeEventIdRef.current = String(requestedActivityId || '');
    setIsRegistering(false);
    setRegisteredEventId(null);
    setShowSuccessPopup(false);
    setPopupActivity(null);
  }, [requestedActivityId]);

  useEffect(() => {
    try {
      const stored = globalThis.localStorage.getItem(storageKey);
      const parsed = stored ? JSON.parse(stored) : [];
      setRegistrants(Array.isArray(parsed) ? parsed : []);
    } catch {
      setRegistrants([]);
    }
  }, [storageKey]);

  useEffect(() => {
    try {
      globalThis.localStorage.setItem(storageKey, JSON.stringify(registrants));
    } catch {
      // ignore localStorage write failures
    }
  }, [registrants, storageKey]);

  // Fetch real activity from backend; block registration on failure instead of mocking
  useEffect(() => {
    let mounted = true;
    const fetchActivity = async () => {
      setLoading(true);
      setError(null);
      setActivity(null);
      try {
        const fetched = await fetchActivityFromApi(requestedActivityId);
        if (!mounted) return;
        if (fetched && !fetched._isMock) {
          // FAQs written by this event's organizer (read-only here). An empty list is shown as
          // "no FAQs" rather than falling back to sample questions.
          const faqEventId = fetched._id || fetched.id || requestedActivityId;
          let faqs = [];
          try {
            ({ faqs = [] } = await getEventFaqs(faqEventId));
          } catch {
            faqs = [];
          }
          if (!mounted) return;
          setActivity({ ...fetched, faqs });
        } else {
          setError('Activity not found.');
        }
      } catch (err) {
        if (!mounted) return;
        if (err?.response?.status === 404) {
          setError('Activity not found.');
        } else {
          setError('Failed to load activity details. Please try again.');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void fetchActivity();
    return () => {
      mounted = false;
    };
  }, [requestedActivityId]);

  useEffect(() => {
    if (!activity) return;
    if (activity.maxAttendees !== undefined && activity.currentAttendees !== undefined) {
      setAvailability(
        Math.max(0, Number(activity.maxAttendees) - Number(activity.currentAttendees)),
      );
    } else if (activity.capacity !== undefined) {
      setAvailability(Math.max(0, Number(activity.capacity) - registrants.length));
    }
  }, [activity, registrants]);

  const isDateBooked = date =>
    MOCK_BOOKED_DATES.some(
      b =>
        b.getDate() === date.getDate() &&
        b.getMonth() === date.getMonth() &&
        b.getFullYear() === date.getFullYear(),
    );

  const isDateAvailable = date =>
    MOCK_AVAILABLE_DATES.some(
      a =>
        a.getDate() === date.getDate() &&
        a.getMonth() === date.getMonth() &&
        a.getFullYear() === date.getFullYear(),
    );

  const tileClassName = ({ date, view }) => {
    if (view !== 'month') return null;
    if (isDateBooked(date)) return 'booked-date';
    if (isDateAvailable(date)) return 'available-date';
    return null;
  };

  const tileContent = ({ date, view }) => {
    if (view !== 'month') return null;
    if (isDateBooked(date)) return <div className={styles['booked-indicator']}>●</div>;
    if (isDateAvailable(date)) return <div className={styles['available-indicator']}>●</div>;
    return null;
  };

  const resolveUserId = () =>
    authUser?.userid || authUser?._id || tokenPayload?.userId || tokenPayload?._id || null;

  const resolveNameFromToken = () => {
    if (!tokenPayload) return null;
    const first = tokenPayload.firstName || tokenPayload.firstname || tokenPayload.given_name;
    const last = tokenPayload.lastName || tokenPayload.lastname || tokenPayload.family_name;
    if (first && last) return `${first} ${last}`.trim();
    if (first) return first.trim();
    if (tokenPayload.name) return tokenPayload.name.trim();
    if (tokenPayload.email) {
      const [local] = tokenPayload.email.split('@');
      return local ? local.replaceAll(/[._-]+/gu, ' ').trim() : null;
    }
    return null;
  };

  const getOwnProfile = () => {
    const id = resolveUserId();
    return id && String(userProfile?._id) === String(id) ? userProfile : null;
  };

  const resolveUserName = () => {
    const ownProfile = getOwnProfile();
    const firstName =
      authUser?.firstName ||
      tokenPayload?.firstName ||
      tokenPayload?.firstname ||
      ownProfile?.firstName;
    const lastName =
      authUser?.lastName ||
      tokenPayload?.lastName ||
      tokenPayload?.lastname ||
      ownProfile?.lastName;
    if (firstName && lastName) return `${firstName} ${lastName}`.trim();
    if (firstName) return firstName.trim();
    return resolveNameFromToken() || authUser?.email || 'Participant';
  };

  const resolveJobTitle = () =>
    getOwnProfile()?.jobTitle ||
    tokenPayload?.jobTitle ||
    tokenPayload?.title ||
    tokenPayload?.position ||
    'Participant';

  const targetEventId = activity && !activity._isMock ? activity._id || activity.id || '' : '';
  const canRegisterWithApi = Boolean(targetEventId);

  const isAlreadyRegistered = useMemo(() => {
    if (targetEventId && registeredEventId && String(registeredEventId) === String(targetEventId)) {
      return true;
    }
    const userId = resolveUserId();
    const name = (resolveUserName() || '').toLowerCase();

    return Boolean(
      activity?.resources?.some(p =>
        userId
          ? String(p.userID?._id ?? p.userID ?? '') === String(userId)
          : p.name?.toLowerCase() === name,
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activity, registeredEventId, targetEventId, authUser, userProfile, tokenPayload]);

  const handleRegister = async () => {
    if (!activity || isRegistering) return;
    if (!canRegisterWithApi) {
      toast.error('Registration is unavailable because real activity data could not be loaded.');
      return;
    }
    if (availability === 0) {
      toast.error('Unable to confirm attendance. No spots available.');
      return;
    }
    if (isAlreadyRegistered) {
      toast.info('You have already confirmed attendance for this event.');
      return;
    }

    const userId = resolveUserId();
    const displayName = resolveUserName();
    const jobTitle = resolveJobTitle();
    const submittingEventId = String(targetEventId);

    setIsRegistering(true);
    try {
      const updatedActivity = await submitRegistrationRequest({
        activity,
        targetId: submittingEventId,
        userId,
        displayName,
      });
      if (String(activeEventIdRef.current) !== submittingEventId) {
        return;
      }
      if (!updatedActivity) {
        toast.error('Failed to confirm attendance. Please try again.');
        return;
      }

      setActivity(updatedActivity);
      setRegisteredEventId(submittingEventId);
      setRegistrants(prev => [
        ...prev,
        {
          eventId: submittingEventId,
          userId: userId || `guest-${Date.now()}`,
          name: displayName,
          jobTitle,
          registeredAt: new Date().toISOString(),
        },
      ]);
      setPopupActivity(buildPopupActivity(updatedActivity, submittingEventId));
      toast.success('Registered!');
      setShowSuccessPopup(true);
    } catch (err) {
      if (String(activeEventIdRef.current) !== submittingEventId) {
        return;
      }
      handleRegistrationFailure(err, submittingEventId, setRegisteredEventId);
    } finally {
      if (String(activeEventIdRef.current) === submittingEventId) {
        setIsRegistering(false);
      }
    }
  };

  if (loading) {
    return (
      <div className={themed(darkMode, 'main-container', 'bg-oxford-blue')}>
        <div
          className={themed(darkMode, 'register-container', 'dark-mode')}
          data-testid="register-page-wrapper"
        >
          <div className={styles['loading-container']}>
            <div className={themed(darkMode, 'loading-spinner', 'loading-spinner-dark')} />
            <p className={themed(darkMode, 'loading-text', 'loading-text-dark')}>Loading...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !activity) {
    return (
      <div className={themed(darkMode, 'main-container', 'bg-oxford-blue')}>
        <div
          className={themed(darkMode, 'register-container', 'dark-mode')}
          data-testid="register-page-wrapper"
        >
          <div className={styles['error-container']} role="alert">
            <div className={styles['error-icon']}>❌</div>
            <p className={themed(darkMode, 'error-text', 'error-text-dark')}>
              {error || 'Activity not found.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const resolvedId = activity._id || activity.id || requestedActivityId;
  const displayTitle = activity.title || activity.name;
  const displayImage = activity.coverImage || activity.image;
  const formattedActivity = buildPopupActivity(activity, resolvedId);
  const registeredCount = activity._id ? activity.currentAttendees || 0 : registrants.length;
  const registerButtonLabel = getRegisterButtonLabel({
    canRegisterWithApi,
    isRegistering,
    isAlreadyRegistered,
    availability,
  });

  return (
    <div className={themed(darkMode, 'main-container', 'bg-oxford-blue')}>
      <div
        className={themed(darkMode, 'register-container', 'dark-mode')}
        data-testid="register-page-wrapper"
      >
        {/* Left Column: Image + Register Button */}
        <div className={styles['left-column']}>
          <img src={displayImage} alt={displayTitle} className={styles['event-image']} />
          <button
            type="button"
            className={styles['register-button']}
            onClick={handleRegister}
            disabled={
              !canRegisterWithApi || availability === 0 || isRegistering || isAlreadyRegistered
            }
          >
            {registerButtonLabel}
          </button>
          {!canRegisterWithApi && (
            <output className={`${styles['feedback-message']} ${styles.error}`}>
              Registration is unavailable because real activity data could not be loaded.
            </output>
          )}
          <button
            type="button"
            className={styles['register-button']}
            onClick={() => history.push(`/communityportal/activity/${resolvedId}/attendance`)}
          >
            Attendance
          </button>
          <ShareAvailability
            activity={formattedActivity}
            availability={availability}
            activityId={resolvedId}
          />
        </div>

        {/* Middle Column: Event Details */}
        <div className={styles['middle-column']}>
          <h1>{displayTitle}</h1>
          {(activity.type || activity.status) && (
            <div className={styles['badge-row']}>
              {activity.type && <span className={styles['type-badge']}>{activity.type}</span>}
              {activity.status && <span className={styles['status-badge']}>{activity.status}</span>}
            </div>
          )}
          <div className={styles['details-grid']}>
            <div className={styles['details-row']}>
              <p>
                <strong>Date:</strong> {formattedActivity.date}
              </p>
              <p>
                <strong>Time:</strong> {formattedActivity.time}
              </p>
              <p>
                <strong>Organizer:</strong> {activity.organizer || 'Not Specified'}
              </p>
            </div>
            <div className={styles['details-row']}>
              <p>
                <strong>Availability:</strong> {availability} spots left
              </p>
              {activity.rating !== undefined && (
                <p className={styles['rating-container']}>
                  <strong>Overall Rating:</strong>
                  <span className={styles['star-rating']}>
                    {Array.from({ length: 5 }).map((_, starIndex) => {
                      const key = `star-${activity.id || activity._id}-${starIndex}`;
                      return (
                        <span
                          key={key}
                          className={
                            starIndex < activity.rating
                              ? styles['filled-star']
                              : styles['empty-star']
                          }
                        >
                          {starIndex < activity.rating ? '★' : '☆'}
                        </span>
                      );
                    })}
                  </span>
                </p>
              )}
              <p>
                <strong>Status:</strong>{' '}
                {activity.status || (availability > 0 ? 'Available' : 'Full')}
              </p>
            </div>
            {activity.location && (
              <div className={styles['details-row']}>
                <p>
                  <strong>Location:</strong> {activity.location}
                </p>
              </div>
            )}
          </div>
          {registeredCount > 0 && (
            <div className={styles['registrants-summary']}>
              <span>
                <strong>{registeredCount}</strong> participant{registeredCount === 1 ? '' : 's'}{' '}
                registered
              </span>
            </div>
          )}
        </div>

        {/* Right Column: Calendar */}
        <div className={styles['right-column']}>
          <div className={styles['calendar-container']}>
            <CalendarWidget
              onChange={setSelectedDate}
              value={selectedDate}
              tileClassName={tileClassName}
              tileContent={tileContent}
            />
          </div>
          <p className={styles['selected-date']}>Selected Date: {selectedDate.toDateString()}</p>
          <div className={styles['calendar-legend']}>
            <div className={styles['legend-item']}>
              <span
                className={resolveLegendIndicatorClass(
                  darkMode,
                  'indicator-available-dark',
                  'available',
                )}
              >
                ●
              </span>
              <span className={styles['legend-text']}>Available</span>
            </div>
            <div className={styles['legend-item']}>
              <span
                className={resolveLegendIndicatorClass(darkMode, 'indicator-booked-dark', 'booked')}
              >
                ●
              </span>
              <span className={styles['legend-text']}>Booked/Unavailable</span>
            </div>
            <div className={styles['legend-item']}>
              <span
                className={resolveLegendIndicatorClass(darkMode, 'indicator-today-dark', 'today')}
              >
                ■
              </span>
              <span className={styles['legend-text']}>Today</span>
            </div>
          </div>
        </div>
      </div>

      {/* Description / Tabs Section */}
      <div className={styles['description-section-wrapper']}>
        <EventDescription activity={activity} registrants={registrants} />
      </div>

      {showSuccessPopup && (
        <RegistrationPopup
          onClose={() => setShowSuccessPopup(false)}
          activity={popupActivity || formattedActivity}
          userName={resolveUserName()}
          userEmail={authUser?.email || userProfile?.email || tokenPayload?.email || ''}
        />
      )}
    </div>
  );
}

export default Register;
