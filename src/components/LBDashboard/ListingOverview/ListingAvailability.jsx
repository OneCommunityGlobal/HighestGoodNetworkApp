import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useHistory } from 'react-router-dom';
import {
  fetchListingAvailability,
  fetchListingById,
} from '../../../actions/lbdashboard/listOverviewAction';
import styles from './Listoverview.module.css';

function getDateStatus(date, availability) {
  const d = date.toISOString().split('T')[0];

  if (
    availability.bookedDates?.some(
      b =>
        d >= new Date(b.from).toISOString().split('T')[0] &&
        d <= new Date(b.to).toISOString().split('T')[0],
    )
  ) {
    return 'booked';
  }

  if (
    availability.blockedOutDates?.some(
      b =>
        d >= new Date(b.from).toISOString().split('T')[0] &&
        d <= new Date(b.to).toISOString().split('T')[0],
    )
  ) {
    return 'blocked';
  }

  return 'available';
}

function getMonthDays(year, month) {
  const lastDay = new Date(year, month + 1, 0);
  const days = [];
  for (let i = 1; i <= lastDay.getDate(); i += 1) {
    days.push(new Date(year, month, i));
  }
  return days;
}

export default function ListingAvailability({ listingId, availability, loading, error, onClose }) {
  const dispatch = useDispatch();
  const history = useHistory();
  const listing = useSelector(state => state.listOverview?.listing);
  const listingLoading = useSelector(state => state.listOverview?.loading);
  const currentUserId = useSelector(state => state.auth?.user?.userid);
  const isThisListing = !!listing && String(listing._id) === String(listingId);
  const hostId = isThisListing ? listing.createdBy?._id : undefined;
  const darkMode = useSelector(state => state.theme.darkMode);
  const cx = base => {
    const darkClass = darkMode ? styles[`${base}--dark`] : '';
    return `${styles[base]} ${darkClass}`;
  };

  const [month, setMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  useEffect(() => {
    if (listingId) {
      dispatch(fetchListingAvailability(listingId));
    }
  }, [listingId, dispatch]);

  // The wishlist availability page has no listing in the store, so load it to learn the host.
  useEffect(() => {
    if (listingId && !isThisListing) {
      dispatch(fetchListingById(listingId));
    }
  }, [listingId, isThisListing, dispatch]);

  function handlePrevMonth() {
    setMonth(m => {
      if (m.month === 0) return { year: m.year - 1, month: 11 };
      return { year: m.year, month: m.month - 1 };
    });
  }
  function handleNextMonth() {
    setMonth(m => {
      if (m.month === 11) return { year: m.year + 1, month: 0 };
      return { year: m.year, month: m.month + 1 };
    });
  }

  function renderContactHost() {
    if (!currentUserId) return <p>Log in to message the host.</p>;
    if (hostId && String(hostId) === String(currentUserId)) return null;
    if (!hostId && !listingLoading) return <p>Host contact is not available for this listing.</p>;
    return (
      <button
        type="button"
        disabled={!hostId}
        onClick={() => history.push(`/lbdashboard/messaging?hostId=${hostId}`)}
        className={cx('contactHostBtn')}
      >
        Contact Host
      </button>
    );
  }

  const days = getMonthDays(month.year, month.month);
  const firstDayOfWeek = new Date(month.year, month.month, 1).getDay();
  const weeks = [];
  let week = Array(firstDayOfWeek).fill(null);
  days.forEach((date, idx) => {
    week.push(date);
    if (week.length === 7 || idx === days.length - 1) {
      weeks.push(week);
      week = [];
    }
  });

  return (
    <div className={cx('availabilityModal')}>
      <button type="button" className={cx('closeBtn')} onClick={onClose}>
        ×
      </button>
      <h2 className={cx('headingCalendar')}>Availability Calendar</h2>
      {loading && <div>Loading...</div>}
      {!loading && error && <div className={cx('availabilityError')}>{error}</div>}
      {!loading && !error && availability && (
        <>
          <div className={cx('calendarNav')}>
            <button type="button" onClick={handlePrevMonth}>
              &lt;
            </button>
            <span>
              {new Date(month.year, month.month).toLocaleString('default', {
                month: 'long',
                year: 'numeric',
              })}
            </span>
            <button type="button" onClick={handleNextMonth}>
              &gt;
            </button>
          </div>
          <table className={cx('simpleCalendar')}>
            <thead>
              <tr>
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                  <th key={d}>{d}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map(w => (
                <tr key={w.map(date => date && date.toISOString()).join('-')}>
                  {w.map(date => {
                    if (!date) return <td key={`empty-${Math.random()}`} />;
                    const status = getDateStatus(date, availability);
                    return (
                      <td
                        key={date.toISOString()}
                        className={`${styles.calendarDay} ${
                          status ? styles[`calendar-${status}`] : ''
                        }`}
                        title={status ? status.charAt(0).toUpperCase() + status.slice(1) : ''}
                      >
                        {date.getDate()}
                        {status && <span className={`${styles.calendarTooltip}`} />}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <div className={cx('calendarLegend')}>
            <span className={`${styles.legendDot} ${styles['legendDot-available']}`} />
            <span>Available</span>
            <span className={`${styles.legendDot} ${styles['legendDot-booked']}`} />
            <span>Booked</span>
            <span className={`${styles.legendDot} ${styles['legendDot-blocked']}`} />
            <span>Blocked</span>
          </div>
        </>
      )}
      <div className={`${styles.contactHostSection}`}>{renderContactHost()}</div>
    </div>
  );
}
