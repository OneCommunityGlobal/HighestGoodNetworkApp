// Activity List Component
import { useState, useEffect, useMemo, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { Link, useHistory } from 'react-router-dom';
import { Modal, ModalHeader, ModalBody, ModalFooter, Button } from 'reactstrap';
import styles from './ActivityList.module.css';
import {
  FaTag,
  FaCalendarAlt,
  FaMapMarkerAlt,
  FaDumbbell,
  FaUsers,
  FaGraduationCap,
  FaPalette,
} from 'react-icons/fa';
import { fuzzySearch } from '../../../utils/fuzzySearch';
import { getCommunityEvents } from '~/actions/eventActions';
import { eventRegistrationPath, eventStart, formatEventTime } from '../Event/eventDetails';
import { eventRequestError } from '../Event/useEventRegistration';

// Builds YYYY-MM-DD from LOCAL date parts (toISOString() uses UTC and can be off by a day)
const getLocalDateString = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

function ActivityList() {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const darkMode = useSelector(state => state.theme.darkMode);
  const history = useHistory();

  const [filter, setFilter] = useState({
    type: '',
    date: '',
    location: '',
  });
  const [locationSuggestions, setLocationSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [dateError, setDateError] = useState('');
  const todayDate = getLocalDateString();
  const [sortOrder, setSortOrder] = useState('earliest');
  const [showPastEvents, setShowPastEvents] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Dark mode body class
  useEffect(() => {
    if (darkMode) {
      document.body.classList.add('activity-list-dark-body');
    } else {
      document.body.classList.remove('activity-list-dark-body');
    }

    return () => {
      document.body.classList.remove('activity-list-dark-body');
    };
  }, [darkMode]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    getCommunityEvents(signal)
      .then(({ data }) => {
        if (signal.aborted) return;
        setActivities(
          data.events.map(event => {
            const start = eventStart(event);
            return {
              ...event,
              id: event._id,
              name: event.title,
              date: getLocalDateString(start),
              time: formatEventTime(start),
              _dateObj: new Date(start.getFullYear(), start.getMonth(), start.getDate()),
            };
          }),
        );
      })
      .catch(err => {
        if (!signal.aborted) setError(eventRequestError(err, 'Could not load activities.'));
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  // Reset pagination on filter/sort change
  useEffect(() => {
    setCurrentPage(1);
  }, [filter, sortOrder, showPastEvents]);

  // Unique locations matching the typed text
  const getLocationSuggestions = useCallback(
    query => {
      const normalizedQuery = query.trim().toLowerCase();
      if (!normalizedQuery) return [];
      const uniqueLocations = Array.from(new Set(activities.map(a => a.location).filter(Boolean)));
      const prefixMatches = uniqueLocations.filter(location =>
        location.toLowerCase().startsWith(normalizedQuery),
      );
      // Keep typo tolerance as a fallback without mixing unrelated matches into prefix results.
      const matches = prefixMatches.length
        ? prefixMatches
        : uniqueLocations.filter(location => fuzzySearch(location, normalizedQuery, 0.5));
      return matches.slice(0, 10);
    },
    [activities],
  );

  const handleSuggestionClick = location => {
    setFilter(prev => ({ ...prev, location }));
    setLocationSuggestions([]);
    setShowSuggestions(false);
  };

  const handleFilterChange = e => {
    const { name, value } = e.target;

    if (name === 'date') {
      if (value) {
        const [year, month, day] = value.split('-').map(Number);
        const selectedDate = new Date(year, month - 1, day);

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (selectedDate < today) {
          setDateError(
            'Past Activity Date Lookup is not supported. Please select today or a future date',
          );
        } else {
          setDateError('');
        }
      } else {
        setDateError('');
      }
    }

    if (name === 'location') {
      const suggestions = getLocationSuggestions(value);
      setLocationSuggestions(suggestions);
      setShowSuggestions(suggestions.length > 0);
    }

    setFilter(prev => ({ ...prev, [name]: value }));
  };

  const handleSortChange = e => {
    setSortOrder(e.target.value);
  };

  const handleClearFilters = () => {
    setFilter({
      type: '',
      date: '',
      location: '',
    });
    setLocationSuggestions([]);
    setShowSuggestions(false);
    setDateError('');
    setShowPastEvents(false);
    setCurrentPage(1);
  };

  const handleActivityClick = activity => {
    setSelectedActivity(activity);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
  };

  const goToReschedule = useCallback(
    (event, activity) => {
      event.stopPropagation();

      const activityId = activity._id || activity.id;

      history.push({
        pathname: `/communityportal/activities/${activityId}/manage`,
        state: { activity },
      });
    },
    [history],
  );

  const getTypeIcon = type => {
    switch (type) {
      case 'Fitness':
        return <FaDumbbell className={styles.activityIcon} />;
      case 'Social':
        return <FaUsers className={styles.activityIcon} />;
      case 'Educational':
        return <FaGraduationCap className={styles.activityIcon} />;
      case 'Art':
        return <FaPalette className={styles.activityIcon} />;
      default:
        return <FaTag className={styles.activityIcon} />;
    }
  };

  const startOfToday = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const filteredActivities = useMemo(
    () =>
      activities
        .filter(activity => showPastEvents || activity._dateObj >= startOfToday)
        .filter(
          activity =>
            (!filter.type || fuzzySearch(activity.type, filter.type, 0.5)) &&
            (!filter.date || activity.date === filter.date) &&
            (!filter.location || fuzzySearch(activity.location, filter.location, 0.5)),
        )
        .sort((a, b) =>
          sortOrder === 'earliest' ? a._dateObj - b._dateObj : b._dateObj - a._dateObj,
        ),
    [activities, showPastEvents, startOfToday, filter, sortOrder],
  );

  // Pagination
  const totalPages = Math.ceil(filteredActivities.length / itemsPerPage);
  const safePage = Math.min(currentPage, totalPages || 1);
  const startIndex = (safePage - 1) * itemsPerPage;

  const paginatedActivities = filteredActivities.slice(startIndex, startIndex + itemsPerPage);
  const hasActivities = paginatedActivities.length > 0;

  return (
    <div
      className={`${styles.activityListContainer} ${
        darkMode ? styles.activityListContainerDark : ''
      }`}
    >
      <h1 className={`${styles.heading} ${darkMode ? 'text-light' : ''}`}>Activity List</h1>

      <div className={`${styles.filters} ${darkMode ? styles.darkModeFilters : ''}`}>
        <div className={styles.filterInputsRow}>
          <label className={darkMode ? 'text-light' : ''}>
            Type:
            <input
              type="text"
              name="type"
              value={filter.type}
              onChange={handleFilterChange}
              placeholder="Enter type"
              className={darkMode ? styles.darkModeInput : ''}
            />
          </label>

          <label className={darkMode ? 'text-light' : ''}>
            Date:
            <input
              type="date"
              name="date"
              value={filter.date}
              onChange={handleFilterChange}
              min={todayDate}
              className={darkMode ? styles.darkModeInput : ''}
            />
          </label>

          <label className={darkMode ? 'text-light' : ''}>
            Location:
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                name="location"
                value={filter.location}
                onChange={handleFilterChange}
                onFocus={() => {
                  if (filter.location) {
                    const suggestions = getLocationSuggestions(filter.location);
                    setLocationSuggestions(suggestions);
                    setShowSuggestions(suggestions.length > 0);
                  }
                }}
                onBlur={() => {
                  setTimeout(() => setShowSuggestions(false), 200);
                }}
                placeholder="Enter location"
                autoComplete="off"
                className={darkMode ? styles.darkModeInput : ''}
              />

              {showSuggestions && locationSuggestions.length > 0 && (
                <select
                  defaultValue=""
                  size={Math.max(2, Math.min(locationSuggestions.length, 5))}
                  className={`${styles.suggestions} ${darkMode ? styles.darkSuggestions : ''}`}
                  aria-label="Location suggestions"
                  onChange={e => handleSuggestionClick(e.target.value)}
                  style={{ position: 'absolute', width: '100%', zIndex: 10 }}
                >
                  <option value="" disabled hidden>
                    Choose a location
                  </option>
                  {locationSuggestions.map(location => (
                    <option key={location} value={location}>
                      {location}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </label>

          <label className={darkMode ? 'text-light' : ''}>
            Sort By:
            <select
              value={sortOrder}
              onChange={handleSortChange}
              className={darkMode ? styles.darkModeInput : ''}
            >
              <option value="earliest">Start Time: Earliest to Latest</option>
              <option value="latest">Start Time: Latest to Earliest</option>
            </select>
          </label>

          <label
            className={`${styles.showPastToggle} ${darkMode ? styles.darkShowPastToggle : ''}`}
          >
            Show Past Events:
            <input
              type="checkbox"
              checked={showPastEvents}
              onChange={e => setShowPastEvents(e.target.checked)}
            />
          </label>

          <div className={styles.clearButtonWrapper}>
            <button
              type="button"
              onClick={handleClearFilters}
              disabled={!filter.type && !filter.date && !filter.location && !showPastEvents}
              className={styles.clearButton}
            >
              Clear All
            </button>
          </div>
        </div>

        <div className={styles.errorContainer}>
          {dateError && (
            <div className={styles.errorRow}>
              <p className={styles.errorMessage}>{dateError}</p>
            </div>
          )}
        </div>
      </div>

      {/* Activity List */}
      <div className={`${styles.activityList} ${darkMode ? styles.darkModeList : ''}`}>
        {loading && (
          <p role="status" className={darkMode ? 'text-light' : ''}>
            Loading activities...
          </p>
        )}
        {error && <p role="alert">{error}</p>}

        {!loading && hasActivities && (
          <ul>
            {paginatedActivities.map(activity => (
              <li
                key={activity.id}
                className={`${styles.activityItem} ${darkMode ? styles.darkModeItem : ''}`}
              >
                <button
                  type="button"
                  className={styles.activityItemButton}
                  onClick={() => handleActivityClick(activity)}
                  aria-label={`View details for ${activity.name}`}
                >
                  <strong>{activity.name}</strong>

                  {/* Type */}
                  <span className={styles.altypeRow}>
                    {getTypeIcon(activity.type)}
                    <span className={styles.altypeText}>{activity.type}</span>
                  </span>

                  {/* Location + Date */}
                  <span className={styles.allocationDateRow}>
                    <span className={styles.allocation}>
                      <FaMapMarkerAlt className={styles.alactivityIcon} />
                      <span>{activity.location}</span>
                    </span>

                    <span className={styles.aldate}>
                      <FaCalendarAlt className={styles.alactivityIcon} />
                      <span>{activity.date}</span>
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={event => goToReschedule(event, activity)}
                  className="btn btn-primary btn-sm mt-2"
                  aria-label={`Reschedule ${activity.name}`}
                >
                  Reschedule
                </button>
              </li>
            ))}
          </ul>
        )}

        {!loading && !error && !hasActivities && (
          <p className={darkMode ? 'text-light' : ''}>No activities found</p>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className={styles.pagination}>
          <Button onClick={() => setCurrentPage(p => p - 1)} disabled={safePage === 1}>
            Prev
          </Button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
            <Button
              key={page}
              onClick={() => setCurrentPage(page)}
              className={page === safePage ? styles.activePage : ''}
            >
              {page}
            </Button>
          ))}

          <Button onClick={() => setCurrentPage(p => p + 1)} disabled={safePage === totalPages}>
            Next
          </Button>
        </div>
      )}

      {/* Modal */}
      <Modal
        isOpen={modalOpen}
        toggle={handleCloseModal}
        contentClassName={darkMode ? 'bg-dark text-light' : ''}
      >
        <ModalHeader toggle={handleCloseModal}>{selectedActivity?.name}</ModalHeader>
        <ModalBody>
          {selectedActivity && (
            <div>
              <p>
                <strong>Type:</strong> {selectedActivity.type}
              </p>
              <p>
                <strong>Date:</strong> {selectedActivity.date}
              </p>
              <p>
                <strong>Time:</strong> {selectedActivity.time}
              </p>
              <p>
                <strong>Location:</strong> {selectedActivity.location}
              </p>
              <p>
                <strong>Description:</strong> {selectedActivity.description}
              </p>
            </div>
          )}
        </ModalBody>
        <ModalFooter>
          {selectedActivity && (
            <Button tag={Link} color="primary" to={eventRegistrationPath(selectedActivity._id)}>
              Registration Details
            </Button>
          )}
          <Button color="secondary" onClick={handleCloseModal}>
            Close
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}

export default ActivityList;
