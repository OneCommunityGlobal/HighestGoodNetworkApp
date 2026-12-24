import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import isEmail from 'validator/lib/isEmail';
import { fetchListingAvailability } from '../../../actions/lbdashboard/listOverviewAction';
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

export default function ListingAvailability({
  listingId,
  hostEmail,
  availability,
  loading,
  error,
  onClose,
}) {
  const dispatch = useDispatch();
  const darkMode = useSelector(state => state.theme.darkMode);
  const cx = base => {
    const darkClass = darkMode ? styles[`${base}--dark`] : '';
    return `${styles[base]} ${darkClass}`;
  };

  const [month, setMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [contactOpen, setContactOpen] = useState(false);
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' });
  const [copyStatus, setCopyStatus] = useState('');
  const canContact = typeof hostEmail === 'string' && isEmail(hostEmail);

  useEffect(() => {
    if (listingId) {
      dispatch(fetchListingAvailability(listingId));
    }
  }, [listingId, dispatch]);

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

  function handleContactSubmit(e) {
    e.preventDefault();
    if (!canContact) return;
    const recipient = encodeURIComponent(hostEmail).replace('%40', '@');
    const subject = encodeURIComponent('Inquiry about Listing');
    const body = [
      `Name: ${contactForm.name}`,
      `Email: ${contactForm.email}`,
      contactForm.message.replace(/\r?\n/g, '\r\n'),
    ].join('\r\n');
    window.location.href = `mailto:${recipient}?subject=${subject}&body=${encodeURIComponent(
      body,
    )}`;
  }

  async function handleCopyEmail() {
    if (!canContact) return;
    try {
      await navigator.clipboard.writeText(hostEmail);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('manual');
    }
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
      <div className={`${styles.contactHostSection}`}>
        <button
          type="button"
          disabled={!canContact}
          aria-describedby={canContact ? undefined : 'host-contact-unavailable'}
          onClick={() => setContactOpen(true)}
          className={cx('contactHostBtn')}
        >
          Contact Host
        </button>
        {!canContact && (
          <p id="host-contact-unavailable" className={styles.contactNote}>
            Host contact information is currently unavailable.
          </p>
        )}
        {canContact && contactOpen && (
          <form className={cx('contactForm')} onSubmit={handleContactSubmit}>
            <input
              type="text"
              aria-label="Your Name"
              placeholder="Your Name"
              value={contactForm.name}
              onChange={e => setContactForm({ ...contactForm, name: e.target.value })}
              required
            />
            <input
              type="email"
              aria-label="Your Email"
              placeholder="Your Email"
              value={contactForm.email}
              onChange={e => setContactForm({ ...contactForm, email: e.target.value })}
              required
            />
            <textarea
              aria-label="Message"
              placeholder="Message"
              value={contactForm.message}
              onChange={e => setContactForm({ ...contactForm, message: e.target.value })}
              required
            />
            <p className={styles.contactNote}>Send opens a draft in your email app.</p>
            <div className={styles.contactActions}>
              <button type="submit" className={`${styles.contactHostBtn} ${cx('sendInfoBtn')}`}>
                Send
              </button>
              <button type="button" className={cx('contactHostBtn')} onClick={handleCopyEmail}>
                Copy host email
              </button>
              <button
                type="button"
                className={`${styles.contactHostBtn} ${cx('cancelInfoBtn')}`}
                onClick={() => {
                  setContactOpen(false);
                  setCopyStatus('');
                }}
              >
                Cancel
              </button>
            </div>
            <div role="status" className={styles.contactNote}>
              {copyStatus === 'copied' && 'Host email copied.'}
              {copyStatus === 'manual' && (
                <>
                  Select and copy the address below.
                  <span className={styles.hostEmail}>{hostEmail}</span>
                </>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
