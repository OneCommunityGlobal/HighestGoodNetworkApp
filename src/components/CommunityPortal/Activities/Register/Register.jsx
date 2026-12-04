import { useState, useEffect, useMemo } from 'react';
import { useHistory, useLocation, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import CalendarWidget from 'react-calendar';
import 'react-calendar/dist/Calendar.css';
import axios from 'axios';

import styles from './Register.module.css';
import { ENDPOINTS } from '../../../../utils/URL';

import EventDescription from './EventDescription';
import ShareAvailability from './ShareAvailability';
import RegistrationPopup from '../../RegistrationConfirmation/RegistrationPopup';

/* =========================
   FALLBACK MOCK DATA (OFFLINE DEV)
========================= */

const MOCK_ACTIVITIES = [
  {
    id: 1,
    name: 'Yoga Class',
    rating: 4,
    type: 'Fitness',
    date: '03-10-2025',
    time: '10:00 AM',
    organizer: 'Alex Brian',
    location: 'Community Center',
    capacity: 10,
    image: 'https://cdn.pixabay.com/photo/2024/06/21/07/46/yoga-8843808_1280.jpg',
    description: 'A relaxing yoga session to improve flexibility and mindfulness.',
    _isMock: true,
  },
  {
    id: 2,
    name: 'Book Club',
    rating: 5,
    type: 'Social',
    date: '03-15-2025',
    time: '5:00 PM',
    organizer: 'Bob',
    location: 'Library',
    capacity: 5,
    image: 'https://cdn.pixabay.com/photo/2019/01/30/08/30/book-3964050_1280.jpg',
    description: 'A book club discussion on the latest bestsellers.',
    _isMock: true,
  },
];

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

const formatDateOnly = value => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
};

const formatTimeOnly = value => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const formatTimeRange = raw => {
  if (raw?.time) return raw.time;
  const startRaw = raw?.startTime || raw?.startDate || raw?.date;
  const startFormatted = formatTimeOnly(startRaw);
  if (!raw?.endTime) return startFormatted;
  const endFormatted = formatTimeOnly(raw.endTime);
  if (startFormatted && endFormatted) {
    return `${startFormatted} - ${endFormatted}`;
  }
  return startFormatted;
};

const buildPopupActivity = (raw, fallbackId) => {
  const id = raw?._id || raw?.id || fallbackId || '';
  const name = raw?.title || raw?.name || 'Activity';
  const dateSource = raw?.startTime || raw?.startDate || raw?.date;
  return {
    _id: raw?._id,
    id,
    name,
    title: name,
    date: raw?.date || formatDateOnly(dateSource),
    time: formatTimeRange(raw),
    startTime: raw?.startTime || raw?.startDate || raw?.date,
    endTime: raw?.endTime,
    location: raw?.location || raw?.venue || 'Location TBD',
    description: raw?.description,
  };
};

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
  const [markedAlreadyRegistered, setMarkedAlreadyRegistered] = useState(false);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);
  const [popupActivity, setPopupActivity] = useState(null);

  const effectiveActivityId = requestedActivityId || activity?._id || activity?.id || 'default';
  const storageKey = useMemo(() => `activity-${effectiveActivityId}-registrants`, [
    effectiveActivityId,
  ]);

  /* =========================
     LOCAL STORAGE
  ========================= */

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

  /* =========================
     FETCH ACTIVITY
  ========================= */

  useEffect(() => {
    let mounted = true;
    const fetchActivity = async () => {
      setLoading(true);
      setError(null);

      try {
        if (requestedActivityId) {
          const res = await axios.get(ENDPOINTS.EVENTS_BY_ID(requestedActivityId));
          const raw = res.data?.event || res.data;
          if (!mounted) return;
          if (raw) {
            setActivity(raw);
          } else {
            setError('Activity not found');
          }
        } else {
          const res = await axios.get(ENDPOINTS.EVENTS);
          const list = Array.isArray(res.data) ? res.data : res.data?.events || [];
          if (!mounted) return;
          if (list.length > 0) {
            setActivity(list[0]);
          } else {
            setError('Activity not found');
          }
        }
      } catch {
        if (!mounted) return;
        const mock = requestedActivityId
          ? MOCK_ACTIVITIES.find(a => String(a.id) === String(requestedActivityId))
          : MOCK_ACTIVITIES[0];

        if (mock) setActivity(mock);
        else setError('Activity not found');
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchActivity();
    return () => {
      mounted = false;
    };
  }, [requestedActivityId]);

  /* =========================
     AVAILABILITY
  ========================= */

  useEffect(() => {
    if (!activity) return;

    if (activity.maxAttendees !== undefined && activity.currentAttendees !== undefined) {
      const remaining = Number(activity.maxAttendees) - Number(activity.currentAttendees);
      setAvailability(Math.max(0, remaining));
      return;
    }

    const capacity = Number(activity.capacity ?? 0);
    const used = registrants.length;
    setAvailability(Math.max(0, capacity - used));
  }, [activity, registrants]);

  /* =========================
     CALENDAR
  ========================= */

  const isDateBooked = date =>
    MOCK_BOOKED_DATES.some(
      d =>
        d.getDate() === date.getDate() &&
        d.getMonth() === date.getMonth() &&
        d.getFullYear() === date.getFullYear(),
    );

  const isDateAvailable = date =>
    MOCK_AVAILABLE_DATES.some(
      d =>
        d.getDate() === date.getDate() &&
        d.getMonth() === date.getMonth() &&
        d.getFullYear() === date.getFullYear(),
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

  /* =========================
     USER RESOLUTION
  ========================= */

  const resolveUserId = () => authUser?.userid || authUser?._id || userProfile?._id || null;

  const resolveUserName = () => {
    const first = userProfile?.firstName || authUser?.firstName;
    const last = userProfile?.lastName || authUser?.lastName;

    if (first && last) return `${first} ${last}`.trim();
    if (first) return first.trim();
    return authUser?.email || 'Participant';
  };

  const isAlreadyRegistered = useMemo(() => {
    if (markedAlreadyRegistered) return true;
    const userId = resolveUserId();
    const displayNameLower = resolveUserName().toLowerCase();

    const inApiResources = Boolean(
      activity?.resources?.some(resource =>
        userId
          ? String(resource?.userID?._id ?? resource?.userID ?? '') === String(userId)
          : resource?.name?.toLowerCase() === displayNameLower,
      ),
    );

    const inLocalRegistrants = Boolean(
      activity?._isMock &&
        registrants.some(reg =>
          userId ? reg.userId === userId : reg.name?.toLowerCase() === displayNameLower,
        ),
    );

    return inApiResources || inLocalRegistrants;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activity, registrants, markedAlreadyRegistered, authUser, userProfile]);

  /* =========================
     REGISTER
  ========================= */

  const handleRegister = async () => {
    if (!activity || isRegistering) return;
    if (availability === 0) {
      toast.error('No spots available');
      return;
    }
    if (isAlreadyRegistered) {
      toast.info('You have already registered for this event.');
      return;
    }

    const userId = resolveUserId();
    const displayName = resolveUserName();
    const targetId = activity._id || activity.id || requestedActivityId;

    setIsRegistering(true);
    try {
      if (!activity._isMock && targetId) {
        const response = await axios.post(ENDPOINTS.REGISTER_FOR_EVENT(targetId), {
          userId,
          name: displayName,
          profilePic: null,
          location: activity.location || activity.venue || 'TBD',
        });

        if (response.status === 200 || response.status === 201) {
          const returned = response.data?.activity || response.data;
          const updatedActivity =
            returned && (returned._id || returned.id || returned.title)
              ? { ...activity, ...returned }
              : {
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

          setActivity(updatedActivity);
          setMarkedAlreadyRegistered(true);
          setRegistrants(prev => [
            ...prev,
            {
              userId,
              name: displayName,
              registeredAt: new Date().toISOString(),
            },
          ]);
          setPopupActivity(buildPopupActivity(updatedActivity, targetId));
          toast.success('Registered!');
          setShowSuccessPopup(true);
        }
      } else {
        setRegistrants(prev => [
          ...prev,
          {
            userId,
            name: displayName,
            registeredAt: new Date().toISOString(),
          },
        ]);
        setMarkedAlreadyRegistered(true);
        setPopupActivity(buildPopupActivity(activity, targetId));
        toast.success('Registered!');
        setShowSuccessPopup(true);
      }
    } catch (err) {
      if (err?.response?.status === 409) {
        setMarkedAlreadyRegistered(true);
        toast.info('You have already registered for this event.');
      } else {
        const serverMessage = err?.response?.data?.error || err?.response?.data?.message;
        toast.error(serverMessage || 'Failed to register for activity. Please try again.');
      }
    } finally {
      setIsRegistering(false);
    }
  };

  /* =========================
     LOADING / ERROR
  ========================= */

  if (loading) return <div className={styles['main-container']}>Loading...</div>;

  if (error || !activity) {
    return <div className={styles['main-container']}>{error || 'Activity not found'}</div>;
  }

  const resolvedId = activity._id || activity.id || requestedActivityId;
  const displayTitle = activity.title || activity.name;
  const displayImage = activity.coverImage || activity.image;
  const formattedActivity = buildPopupActivity(activity, resolvedId);

  let registerButtonLabel = 'Register';
  if (isRegistering) registerButtonLabel = 'Registering...';
  else if (isAlreadyRegistered) registerButtonLabel = 'Registered';
  else if (availability === 0) registerButtonLabel = 'Event Full';

  /* =========================
     RENDER
  ========================= */

  return (
    <div
      className={`${styles['main-container']} ${darkMode ? styles['dark-mode'] : ''}`}
      data-testid="register-page-wrapper"
    >
      <div className={styles['register-container']}>
        {/* LEFT */}
        <div className={styles['left-column']}>
          <img src={displayImage} alt={displayTitle} className={styles['event-image']} />

          <button
            type="button"
            className={styles['register-button']}
            onClick={handleRegister}
            disabled={availability === 0 || isRegistering || isAlreadyRegistered}
          >
            {registerButtonLabel}
          </button>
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

        {/* MIDDLE */}
        <div className={styles['middle-column']}>
          <h1>{displayTitle}</h1>
          <p>{activity.description}</p>
        </div>

        {/* RIGHT */}
        <div className={styles['right-column']}>
          <div className={styles['calendar-container']}>
            <CalendarWidget
              onChange={setSelectedDate}
              value={selectedDate}
              tileClassName={tileClassName}
              tileContent={tileContent}
            />
          </div>
        </div>
      </div>

      <EventDescription activity={activity} registrants={registrants} />

      {showSuccessPopup && (
        <RegistrationPopup
          onClose={() => setShowSuccessPopup(false)}
          activity={popupActivity || formattedActivity}
          userName={resolveUserName()}
          userEmail={authUser?.email || userProfile?.email || ''}
        />
      )}
    </div>
  );
}

export default Register;
