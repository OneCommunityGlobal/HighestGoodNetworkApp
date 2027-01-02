import { useState } from 'react';
import { useSelector } from 'react-redux';
import styles from './Participation.module.css';
import { ArrowUpDown, ArrowUp, ArrowDown, User, Users, X } from 'lucide-react';
import { Modal } from 'reactstrap';
import getListStyles from './GetListButton.module.css';
import listStyles from './NoShowList.module.css';
import iconStyles from './DropOffTracking.module.css';
import mockEvents from './mockData';
import { filterEventsByDate } from './FilterByDate';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCalendarCheck, faClock } from '@fortawesome/free-solid-svg-icons';

export function TrendIndicator({ value, metricLabel, comparisonLabel = 'Last week' }) {
  const numericValue = value;
  const available = Number.isFinite(numericValue);
  let direction = 'unchanged';
  let symbol = 'â€”';
  let trendClass = styles.trendNeutral;

  if (available && numericValue > 0) {
    direction = 'increased';
    symbol = 'â–²';
    trendClass = styles.trendIncrease;
  } else if (available && numericValue < 0) {
    direction = 'decreased';
    symbol = 'â–¼';
    trendClass = styles.trendDecrease;
  }

  const prefix = available && numericValue > 0 ? '+' : '';
  const formattedValue = available ? `${prefix}${numericValue}%` : 'N/A';
  let description = 'trend unavailable';
  if (available) {
    description =
      numericValue === 0 ? 'unchanged' : `${direction} by ${Math.abs(numericValue)} percent`;
  }

  return (
    <p
      className={styles.trendRow}
      aria-label={`${metricLabel} ${description} compared with ${comparisonLabel}`}
    >
      <span className={`${styles.trendBadge} ${trendClass}`}>
        {available && <span aria-hidden="true">{symbol}</span>}
        <span>{formattedValue}</span>
      </span>
      <span className={styles.trendComparison}>{comparisonLabel}</span>
    </p>
  );
}

function DropOffTracking() {
  const [selectedEvent, setSelectedEvent] = useState('My Event');
  const [selectedTime, setSelectedTime] = useState('All Time');

  const [activeEvent, setActiveEvent] = useState(null);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [sortColumn, setSortColumn] = useState(null);
  const [sortDirection, setSortDirection] = useState('asc');

  const darkMode = useSelector(state => state.theme.darkMode);

  const noShowUsers = mockEvents.slice(0, 8);
  const filteredEvents = filterEventsByDate(mockEvents, selectedTime);

  const filteredEventsByEventType = filteredEvents.filter(event => {
    // Match No-show Insights while event ownership is represented by sample data.
    if (selectedEvent === 'My Event') return event.id % 2 === 0;
    return selectedEvent === 'All Events' || event.eventType === selectedEvent;
  });
  const sortedEvents = sortColumn
    ? filteredEventsByEventType.toSorted((a, b) => {
        const direction = sortDirection === 'asc' ? 1 : -1;
        if (sortColumn === 'eventName') {
          return direction * a.eventName.localeCompare(b.eventName);
        }
        return direction * (Number.parseFloat(a[sortColumn]) - Number.parseFloat(b[sortColumn]));
      })
    : filteredEventsByEventType;

  const handleOpenList = event => {
    setActiveEvent(event);
    setSelectedUsers([]);
  };

  const handleCloseModal = () => {
    setActiveEvent(null);
    setSelectedUsers([]);
  };

  const handleSort = column => {
    if (sortColumn === column) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const sortIndicator = column => {
    if (sortColumn !== column) return <ArrowUpDown size={14} />;
    return sortDirection === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />;
  };

  return (
    <div
      className={`tracking-container-global ${styles.trackingContainer} ${
        darkMode ? styles.trackingContainerDark : ''
      }`}
    >
      <div
        className={`${styles.trackingHeader} ${darkMode ? styles.trackingHeaderDark : ''} ${
          iconStyles.trackingHeaderWrap
        }`}
      >
        <h3>Drop-off and no-show rate tracking</h3>
        <div className={`${styles.trackingFilters} ${iconStyles.trackingFiltersRow}`}>
          <div className={iconStyles.trackingFilterField}>
            <FontAwesomeIcon
              icon={faCalendarCheck}
              className={`${iconStyles.trackingFilterIcon} ${
                darkMode ? iconStyles.trackingFilterIconDark : ''
              }`}
            />
            <select
              className={`${styles.filterDropdown} ${iconStyles.trackingFilterDropdownWithIcon}`}
              aria-label="Filter by event"
              value={selectedEvent}
              onChange={e => setSelectedEvent(e.target.value)}
            >
              <option value="My Event">My Event</option>
              <option value="All Events">All Events</option>
              <option value="Yoga Class">Yoga Class</option>
              <option value="Cooking Workshop">Cooking Workshop</option>
              <option value="Dance Class">Dance Class</option>
              <option value="Fitness Bootcamp">Fitness Bootcamp</option>
            </select>
          </div>
          <div className={iconStyles.trackingFilterField}>
            <FontAwesomeIcon
              icon={faClock}
              className={`${iconStyles.trackingFilterIcon} ${
                darkMode ? iconStyles.trackingFilterIconDark : ''
              }`}
            />
            <select
              className={`${styles.filterDropdown} ${iconStyles.trackingFilterDropdownWithIcon}`}
              aria-label="Filter by time"
              value={selectedTime}
              onChange={e => setSelectedTime(e.target.value)}
            >
              <option value="All Time">All Time</option>
              <option value="Today">Today</option>
              <option value="This Week">This Week</option>
              <option value="This Month">This Month</option>
            </select>
          </div>
        </div>
      </div>

      <p>Showing sample data. My Event uses simulated event ownership.</p>
      <div className={styles.trackingSummary}>
        <div className={`${styles.trackingRate} ${darkMode ? styles.trackingRateDark : ''}`}>
          <TrendIndicator value={5} metricLabel="Drop-off rate" />
          <p className={styles.trackingRateSubheading}>
            <span>
              <b>Drop-off rate</b>
            </span>
          </p>
        </div>
        <div className={`${styles.trackingRate} ${darkMode ? styles.trackingRateDark : ''}`}>
          <TrendIndicator value={-5} metricLabel="No-show rate" />
          <p className={styles.trackingRateSubheading}>
            <span>
              <b>No-show rate</b>
            </span>
          </p>
        </div>
      </div>

      <div
        className={`${styles.trackingListContainer} ${
          darkMode ? styles.trackingListContainerDark : ''
        }`}
      >
        <table
          className={`tracking-table-global ${styles.trackingTable} ${
            darkMode ? `tracking-table-global-dark ${styles.trackingTableDark}` : ''
          }`}
        >
          <thead>
            <tr>
              <th onClick={() => handleSort('eventName')} className={styles.sortableHeader}>
                <span className={styles.sortableHeaderContent}>
                  Event name {sortIndicator('eventName')}
                </span>
              </th>
              <th onClick={() => handleSort('noShowRate')} className={styles.sortableHeader}>
                <span className={styles.sortableHeaderContent}>
                  No-show rate {sortIndicator('noShowRate')}
                </span>
              </th>
              <th onClick={() => handleSort('dropOffRate')} className={styles.sortableHeader}>
                <span className={styles.sortableHeaderContent}>
                  Drop-off rate {sortIndicator('dropOffRate')}
                </span>
              </th>
              <th>Get list</th>
            </tr>
          </thead>

          <tbody>
            {sortedEvents.map(event => (
              <tr key={event.id}>
                <td>{event.eventName}</td>
                <td className={styles.trackingRateGreen}>{event.noShowRate}</td>
                <td className={styles.trackingRateRed}>{event.dropOffRate}</td>
                <td>
                  <button
                    type="button"
                    className={`${getListStyles.getListBtn} ${
                      darkMode ? getListStyles.getListDark : ''
                    }`}
                    aria-label={`Get no-show list for ${event.eventName}`}
                    aria-haspopup="dialog"
                    onClick={() => handleOpenList(event)}
                  >
                    <Users size={20} aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        isOpen={Boolean(activeEvent)}
        toggle={handleCloseModal}
        labelledBy="participation-no-show-title"
        contentClassName={`${listStyles.panel} ${darkMode ? listStyles.panelDark : ''}`}
        fade={false}
        trapFocus
      >
        <div className={listStyles.header}>
          <div>
            <h4 id="participation-no-show-title">No-show list</h4>
            <p>
              {activeEvent?.eventName} | {activeEvent?.eventTime}
            </p>
          </div>
          <button
            type="button"
            className={listStyles.closeBtn}
            aria-label="Close no-show list"
            onClick={handleCloseModal}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className={listStyles.list}>
          <label className={listStyles.selectAll}>
            <input
              type="checkbox"
              checked={selectedUsers.length > 0 && selectedUsers.length === noShowUsers.length}
              onChange={e => setSelectedUsers(e.target.checked ? noShowUsers.map(u => u.id) : [])}
            />
            Select all
          </label>

          {noShowUsers.map(user => (
            <label key={user.id} className={listStyles.userRow}>
              <input
                type="checkbox"
                checked={selectedUsers.includes(user.id)}
                onChange={() =>
                  setSelectedUsers(prev =>
                    prev.includes(user.id) ? prev.filter(id => id !== user.id) : [...prev, user.id],
                  )
                }
              />
              <User size={18} aria-hidden="true" />
              <span className={listStyles.userDetails}>
                <strong>No-show person {user.id}</strong>
                <span>user{user.id}@example.com</span>
              </span>
            </label>
          ))}
        </div>

        <div className={listStyles.footer}>
          <button
            type="button"
            className={listStyles.sendEmailBtn}
            disabled={selectedUsers.length === 0}
            onClick={handleCloseModal}
          >
            Send Email
          </button>
        </div>
      </Modal>
    </div>
  );
}

export default DropOffTracking;
