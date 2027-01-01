import { useState, useMemo, useCallback, useEffect } from 'react';
import { useSelector } from 'react-redux';
import ReactCalendar from 'react-calendar';
import 'react-calendar/dist/Calendar.css';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faUsers,
  faCalendarDays,
  faTableCellsLarge,
  faList,
  faClock,
} from '@fortawesome/free-solid-svg-icons';
import styles from './MyCases.module.css';
import { getEvents } from '../../../../actions/eventActions';
import CreateEventModal from './CreateEventModal';
import { filterEventsByDate } from './FilterByDate';

const formatEventSchedule = (eventDate, startTime, endTime) => {
  const start = new Date(startTime || Number.NaN);
  const end = new Date(endTime || Number.NaN);
  const hasStart = !Number.isNaN(start.getTime());
  const date = hasStart ? start : new Date(eventDate || Number.NaN);
  if (Number.isNaN(date.getTime())) return '';

  const dateOptions = { month: 'short', day: 'numeric', year: 'numeric' };
  const timeOptions = { hour: 'numeric', minute: '2-digit' };
  const dateLabel = date.toLocaleDateString(undefined, dateOptions);
  if (!hasStart) return dateLabel;

  const startLabel = start.toLocaleTimeString(undefined, timeOptions);
  if (Number.isNaN(end.getTime())) return `${dateLabel}, ${startLabel}`;

  const endLabel =
    start.toDateString() === end.toDateString()
      ? end.toLocaleTimeString(undefined, timeOptions)
      : end.toLocaleString(undefined, { ...dateOptions, ...timeOptions });

  return `${dateLabel}, ${startLabel} – ${endLabel}`;
};

function MyCases() {
  const [events, setEvents] = useState([]);
  const [view, setView] = useState('card');
  const [filter, setFilter] = useState('This Week');
  const [expanded, setExpanded] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());

  const isExporting =
    typeof document !== 'undefined' && document.documentElement?.dataset?.exporting === 'true';

  const now = new Date();

  const darkMode = useSelector(state => state.theme.darkMode);
  const loadEvents = useCallback(async () => {
    try {
      const response = await getEvents({
        page: 1,
        limit: 200,
        sortBy: 'date',
        sortOrder: 'desc',
      });

      if (response?.status && response.status >= 400) {
        throw new Error(response.message || 'Failed to fetch events');
      }

      const backendEvents = response?.data?.events || [];

      const formattedEvents = backendEvents.map(event => ({
        id: event._id,
        eventName: event.title,
        eventType: event.type,
        eventDate: event.startTime || event.date,
        startTime: event.startTime,
        eventTime: formatEventSchedule(event.date, event.startTime, event.endTime),
        attendees: event.currentAttendees || 0,
        image: event.coverImage,
      }));

      setEvents(formattedEvents);
    } catch (error) {
      console.error('loadEvents error:', error);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const filteredEvents = filterEventsByDate(events, filter).filter(
    event => new Date(event.eventDate).getTime() >= now.getTime(),
  );

  const handleEventCreated = createdEvent => {
    if (!createdEvent) return;

    const eventDate = createdEvent.startTime || createdEvent.date || Date.now();

    setEvents(prev => [
      {
        id: createdEvent._id || createdEvent.id || `local-${Date.now()}`,
        isNew: true,
        eventType: createdEvent.type || 'all',
        eventDate: new Date(eventDate).toISOString(),
        startTime: eventDate,
        eventTime: formatEventSchedule(
          createdEvent.date,
          createdEvent.startTime,
          createdEvent.endTime,
        ),
        eventName: createdEvent.title,
        attendees: 0,
        location: createdEvent.location,
        image: createdEvent.coverImage,
      },
      ...prev,
    ]);
  };

  let visibleEvents = filteredEvents;

  if (!isExporting) {
    visibleEvents = expanded ? filteredEvents : filteredEvents.slice(0, 10);
  }

  const FALLBACK_IMG =
    'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=600&q=60';

  // Memoized event cache by date for calendar
  const eventCacheByDate = useMemo(() => {
    const cache = new Map();
    events.forEach(event => {
      const eventDate = new Date(event.startTime || event.eventDate);
      if (Number.isNaN(eventDate.getTime())) return;
      const dateKey = eventDate.toDateString();
      if (!cache.has(dateKey)) {
        cache.set(dateKey, []);
      }
      cache.get(dateKey).push(event);
    });
    return cache;
  }, [events]);

  // Get events for selected date
  const selectedDateEvents = useMemo(() => {
    const dateKey = selectedDate.toDateString();
    return eventCacheByDate.get(dateKey) || [];
  }, [selectedDate, eventCacheByDate]);

  // Handle date selection in calendar
  const handleDateSelect = useCallback(date => {
    setSelectedDate(date);
  }, []);

  // Handle Create New button
  // Get event image or fallback
  const getEventImage = useCallback(event => {
    // Check if event has image property, otherwise use fallback
    return event.image || event.imageUrl || FALLBACK_IMG;
  }, []);

  const isEventToday = dateString => {
    const eventDate = new Date(dateString);
    const now = new Date();

    return (
      eventDate.getDate() === now.getDate() &&
      eventDate.getMonth() === now.getMonth() &&
      eventDate.getFullYear() === now.getFullYear()
    );
  };

  const renderCardView = () => {
    if (visibleEvents.length === 0) {
      return <div className={styles.noEventsMessage}>No upcoming events.</div>;
    }

    return (
      <div className={`${styles.caseCards} ${expanded || isExporting ? styles.expanded : ''}`}>
        {visibleEvents.map(event => (
          <div
            className={`${styles.caseCard} ${darkMode ? styles.caseCardDark : ''}`}
            key={event.id}
          >
            <div className={styles.eventImageContainer}>
              <img
                src={getEventImage(event)}
                alt={event.eventName}
                className={styles.eventImage}
                onError={e => {
                  if (e.currentTarget.src !== FALLBACK_IMG) {
                    e.currentTarget.src = FALLBACK_IMG;
                  }
                }}
              />
            </div>
            <div className={styles.cardDetails}>
              <span className={styles.eventBadge} data-type={event.eventType}>
                {event.eventType}
              </span>

              <span className={`${styles.eventTime} ${darkMode ? styles.eventTimeDark : ''}`}>
                {event.eventTime}
              </span>

              <span className={`${styles.eventName} ${darkMode ? styles.eventNameDark : ''}`}>
                {isEventToday(event.eventDate) ? "Today's " : ''}
                {event.eventName}
              </span>

              <div
                className={`${styles.attendeesInfo} ${darkMode ? styles.attendeesInfoDark : ''}`}
              >
                <div className={styles.avatars}>
                  <img
                    alt="profile img"
                    src="/pfp-default-header.png"
                    width="24"
                    height="24"
                    crossOrigin="anonymous"
                    loading="lazy"
                    onError={e => {
                      e.currentTarget.src = FALLBACK_IMG;
                    }}
                  />
                </div>

                <span
                  className={`${styles.attendeesCount} ${
                    darkMode ? styles.attendeesCountDark : ''
                  }`}
                  title="Number of members who attended this event"
                  data-tooltip="Members Attended"
                >
                  <FontAwesomeIcon icon={faUsers} className="me-2" />
                  {event.attendees} Attendees
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderListView = () => {
    if (visibleEvents.length === 0) {
      return <div className={styles.noEventsMessage}>No upcoming events.</div>;
    }

    return (
      <ul className={`${styles.caseList} ${expanded || isExporting ? styles.expanded : ''}`}>
        {visibleEvents.map(event => (
          <li
            className={`${styles.caseListItem} ${darkMode ? styles.caseListItemDark : ''}`}
            key={event.id}
          >
            <span className={`${styles.eventType} ${darkMode ? styles.eventTypeDark : ''}`}>
              {event.eventType}
            </span>
            <span className={`${styles.eventTime} ${darkMode ? styles.eventTimeDark : ''}`}>
              {event.eventTime}
            </span>
            <span className={`${styles.eventName} ${darkMode ? styles.eventNameDark : ''}`}>
              {event.eventName}
            </span>

            <span
              className={`${styles.attendeesCount} ${darkMode ? styles.attendeesCountDark : ''}`}
              title="Number of members who attended this event"
              data-tooltip="Members Attended"
            >
              <FontAwesomeIcon icon={faUsers} className="me-2" />
              {event.attendees} Attendees
            </span>
          </li>
        ))}
      </ul>
    );
  };

  // Memoized tile content for calendar
  const tileContent = useCallback(
    ({ date, view }) => {
      if (view === 'month') {
        const dateKey = date.toDateString();
        const eventsForDate = eventCacheByDate.get(dateKey) || [];
        if (eventsForDate.length > 0) {
          return (
            <div className={styles.calendarEventIndicator}>
              {eventsForDate.length > 3 ? (
                <span className={styles.eventCountBadge}>+{eventsForDate.length}</span>
              ) : (
                eventsForDate.slice(0, 3).map((event, idx) => {
                  const eventTypeClass = styles[`eventType${idx}`];
                  return (
                    <div
                      key={event.id}
                      className={`${styles.calendarEventDot} ${eventTypeClass}`}
                      title={event.eventName}
                    />
                  );
                })
              )}
            </div>
          );
        }
      }
      return null;
    },
    [eventCacheByDate],
  );

  // Memoized tile class name
  const tileClassName = useCallback(
    ({ date, view }) => {
      if (view === 'month') {
        const dateKey = date.toDateString();
        const classes = [];
        if (eventCacheByDate.has(dateKey)) {
          classes.push(styles.hasEvents);
        }
        if (date.toDateString() === selectedDate.toDateString()) {
          classes.push(styles.selectedDate);
        }
        return classes.join(' ');
      }
      return null;
    },
    [eventCacheByDate, selectedDate],
  );

  const renderCalendarView = () => (
    <div className={`${styles.calendarView} ${darkMode ? styles.calendarViewDark : ''}`}>
      <div className={styles.calendarContainer}>
        <ReactCalendar
          onChange={handleDateSelect}
          value={selectedDate}
          tileContent={tileContent}
          tileClassName={tileClassName}
          className={darkMode ? styles.calendarDark : styles.calendar}
        />
      </div>
      {selectedDateEvents.length > 0 && (
        <div className={styles.selectedDateEvents}>
          <h3
            className={`${styles.selectedDateTitle} ${
              darkMode ? styles.selectedDateTitleDark : ''
            }`}
          >
            Events on{' '}
            {selectedDate.toLocaleDateString('en-US', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </h3>
          <div className={styles.selectedEventsList}>
            {selectedDateEvents.map(event => (
              <div
                key={event.id}
                className={`${styles.selectedEventCard} ${
                  darkMode ? styles.selectedEventCardDark : ''
                }`}
              >
                <span className={styles.eventBadge} data-type={event.eventType}>
                  {event.eventType}
                </span>
                <h4
                  className={`${styles.selectedEventName} ${
                    darkMode ? styles.selectedEventNameDark : ''
                  }`}
                >
                  {event.eventName}
                </h4>
                <p
                  className={`${styles.selectedEventTime} ${
                    darkMode ? styles.selectedEventTimeDark : ''
                  }`}
                >
                  {event.eventTime}
                </p>
                <p
                  className={`${styles.selectedEventAttendees} ${
                    darkMode ? styles.selectedEventAttendeesDark : ''
                  }`}
                >
                  {event.attendees} attendees
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
      {selectedDateEvents.length === 0 && (
        <div className={styles.noEventsMessage}>
          <p>No events scheduled for this date.</p>
        </div>
      )}
    </div>
  );

  return (
    <div className={`${styles.myCasesPage} ${darkMode ? styles.myCasesPageDark : ''}`}>
      <header className={styles.header}>
        <h2 className={`${styles.sectionTitle} ${darkMode ? styles.sectionTitleDark : ''}`}>
          Upcoming Events
        </h2>

        <div className={styles.headerActions}>
          <div className={`${styles.viewSwitcher} ${darkMode ? styles.viewSwitcherDarkMode : ''}`}>
            <button
              type="button"
              className={view === 'calendar' ? styles.active : ''}
              aria-pressed={view === 'calendar'}
              onClick={() => setView('calendar')}
            >
              <FontAwesomeIcon icon={faCalendarDays} className={styles.viewIcon} />
              Calendar
            </button>

            <button
              type="button"
              className={view === 'card' ? styles.active : ''}
              aria-pressed={view === 'card'}
              onClick={() => setView('card')}
            >
              <FontAwesomeIcon icon={faTableCellsLarge} className={styles.viewIcon} />
              Card
            </button>

            <button
              type="button"
              className={view === 'list' ? styles.active : ''}
              aria-pressed={view === 'list'}
              onClick={() => setView('list')}
            >
              <FontAwesomeIcon icon={faList} className={styles.viewIcon} />
              List
            </button>
          </div>

          <div className={`${styles.filterWrapper} ${styles.filterWithIcon}`}>
            <FontAwesomeIcon icon={faClock} className={styles.filterIcon} />
            <select
              className={`${styles.filterDropdown} ${
                darkMode ? styles.filterDropdownDarkMode : ''
              } ${styles.filterDropdownWithIcon}`}
              aria-label="Filter events by time"
              value={filter}
              onChange={e => setFilter(e.target.value)}
            >
              <option value="All Time">All Time</option>
              <option value="Today">Today</option>
              <option value="This Week">This Week</option>
              <option value="This Month">This Month</option>
            </select>
          </div>

          <button
            type="button"
            className={`${styles.createNew} ${darkMode ? styles.createNewDarkMode : ''}`}
            onClick={() => setIsCreateModalOpen(true)}
          >
            + Create New
          </button>

          {filteredEvents.length > 10 && !isExporting && (
            <button type="button" className={styles.moreBtn} onClick={() => setExpanded(!expanded)}>
              {expanded ? 'Show Less' : 'More'}
            </button>
          )}
        </div>
      </header>

      <main className={styles.content}>
        {view === 'card' && renderCardView()}
        {view === 'list' && renderListView()}
        {view === 'calendar' && renderCalendarView()}
      </main>

      <CreateEventModal
        isOpen={isCreateModalOpen}
        toggle={() => setIsCreateModalOpen(!isCreateModalOpen)}
        onEventCreated={handleEventCreated}
      />
    </div>
  );
}

export default MyCases;
