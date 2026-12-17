import { useState } from 'react';
import { useHistory, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import CalendarWidget from 'react-calendar';
import 'react-calendar/dist/Calendar.css';
import PropTypes from 'prop-types';
import EventRegistrationControls from '../../Event/EventRegistrationControls';
import useEventRegistration from '../../Event/useEventRegistration';
import { eventEnd, eventStart, formatEventTime } from '../../Event/eventDetails';
import RegistrationPopup from '../../RegistrationConfirmation/RegistrationPopup';
import styles from './Register.module.css';
import EventDescription from './EventDescription';
import ShareAvailability from './ShareAvailability';

const themed = (darkMode, base, dark) => `${styles[base]} ${darkMode ? styles[dark] : ''}`;

function RegistrationPage({ activityId }) {
  const history = useHistory();
  const darkMode = useSelector(state => state.theme?.darkMode);
  const registration = useEventRegistration(activityId);
  const { event: activity, loadError, confirmation, dismissConfirmation } = registration;
  const [selectedDate, setSelectedDate] = useState(null);

  if (!activity && !loadError) {
    return (
      <div className={themed(darkMode, 'main-container', 'bg-oxford-blue')}>
        <div className={themed(darkMode, 'register-container', 'dark-mode')}>
          <div className={styles['loading-container']}>
            <div className={themed(darkMode, 'loading-spinner', 'loading-spinner-dark')} />
            <p role="status" className={themed(darkMode, 'loading-text', 'loading-text-dark')}>
              Loading activity details...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !activity) {
    return (
      <div className={themed(darkMode, 'main-container', 'bg-oxford-blue')}>
        <div className={themed(darkMode, 'register-container', 'dark-mode')}>
          <div className={styles['error-container']}>
            <div className={styles['error-icon']}>❌</div>
            <p role="alert" className={themed(darkMode, 'error-text', 'error-text-dark')}>
              {loadError || 'Activity not found'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const availability = activity.availableSeats;
  const displayTitle = activity.title;
  const displayImage = activity.coverImage;
  const start = eventStart(activity);
  const displayDate = start.toLocaleDateString();
  const displayStartTime = formatEventTime(start);
  const displayEndTime = formatEventTime(eventEnd(activity));
  const displayTime = [displayStartTime, displayEndTime].filter(Boolean).join(' - ');
  const registeredCount = activity.currentAttendees;
  const calendarDate = selectedDate || start;
  const isEventDate = ({ date, view }) =>
    view === 'month' && date.toDateString() === start.toDateString();
  const tileClass = activity.isActive && availability > 0 ? 'available' : 'booked';
  const shareActivity = { ...activity, name: displayTitle, date: displayDate, time: displayTime };

  return (
    <div className={themed(darkMode, 'main-container', 'bg-oxford-blue')}>
      <div className={themed(darkMode, 'register-container', 'dark-mode')}>
        {/* Left Column: Image + Register Button */}
        <div className={styles['left-column']}>
          {displayImage && (
            <img src={displayImage} alt={displayTitle} className={styles['event-image']} />
          )}
          <EventRegistrationControls
            registration={registration}
            buttonClass={styles['register-button']}
          />
          <button
            type="button"
            className={styles['register-button']}
            onClick={() => history.push(`/communityportal/activity/${activityId}/attendance`)}
          >
            Attendance
          </button>
          <ShareAvailability
            activity={shareActivity}
            availability={availability}
            activityId={activityId}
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
                <strong>Date:</strong> {displayDate}
              </p>
              <p>
                <strong>Time:</strong> {displayTime}
              </p>
              <p>
                <strong>Organizer:</strong> {activity.organizer || 'Not Specified'}
              </p>
            </div>
            <div className={styles['details-row']}>
              <p>
                <strong>Availability:</strong> {availability} spots left
              </p>
              <p>
                <strong>Status:</strong>{' '}
                {activity.isActive ? activity.status : 'Registration Closed'}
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
              {/* wrapped in a span so the flex container doesn't drop the space after the number */}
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
              value={calendarDate}
              tileClassName={tile => (isEventDate(tile) ? `${tileClass}-date` : null)}
              tileContent={tile =>
                isEventDate(tile) ? (
                  <div className={styles[`${tileClass}-indicator`]}>&bull;</div>
                ) : null
              }
            />
          </div>
          <p className={styles['selected-date']}>Selected Date: {calendarDate.toDateString()}</p>
          <div className={styles['calendar-legend']}>
            <div className={styles['legend-item']}>
              <span
                className={
                  darkMode
                    ? styles['indicator-available-dark']
                    : `${styles['legend-indicator']} ${styles['available']}`
                }
              >
                ●
              </span>
              <span className={styles['legend-text']}>Available</span>
            </div>
            <div className={styles['legend-item']}>
              <span
                className={
                  darkMode
                    ? styles['indicator-booked-dark']
                    : `${styles['legend-indicator']} ${styles['booked']}`
                }
              >
                ●
              </span>
              <span className={styles['legend-text']}>Booked/Unavailable</span>
            </div>
            <div className={styles['legend-item']}>
              <span
                className={
                  darkMode
                    ? styles['indicator-today-dark']
                    : `${styles['legend-indicator']} ${styles['today']}`
                }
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
        <EventDescription activity={activity} />
      </div>
      {confirmation && <RegistrationPopup event={confirmation} onClose={dismissConfirmation} />}
    </div>
  );
}

RegistrationPage.propTypes = { activityId: PropTypes.string.isRequired };

function Register() {
  const { activityId } = useParams();
  return <RegistrationPage key={activityId} activityId={activityId} />;
}

export default Register;
