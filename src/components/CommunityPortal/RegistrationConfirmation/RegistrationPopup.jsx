import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Modal } from 'reactstrap';
import PropTypes from 'prop-types';
import {
  calendarEventUrl,
  eventEnd,
  eventRegistrationPath,
  eventStart,
  formatEventTime,
} from '../Event/eventDetails';
import styles from './RegistrationPopup.module.css';

function Popup({ event, onClose }) {
  const darkMode = useSelector(state => state.theme.darkMode);
  const user = useSelector(state => state.auth?.user);
  const [ticketError, setTicketError] = useState('');
  const participant = event.resources.find(
    resource => (resource.userID?._id ?? resource.userID) === user?.userid,
  );

  const start = eventStart(event);
  const date = start.toLocaleDateString(undefined, { dateStyle: 'full' });
  const time = [formatEventTime(start), formatEventTime(eventEnd(event))]
    .filter(Boolean)
    .join(' – ');
  const path = eventRegistrationPath(event._id);
  const eventUrl = new URL(path, globalThis.location.origin).href;
  const calendarUrl = calendarEventUrl(event);

  const details = [event.title, participant?.name, date, time, event.location, eventUrl]
    .filter(Boolean)
    .join('\n');
  const emailUrl = `mailto:${encodeURIComponent(user?.email || '').replace(
    '%40',
    '@',
  )}?subject=${encodeURIComponent(event.title)}&body=${encodeURIComponent(details)}`;

  const downloadTicket = async () => {
    try {
      const { jsPDF } = await import('jspdf');
      const ticket = new jsPDF();
      ticket.setFontSize(18);
      ticket.text('Event registration ticket', 15, 20);
      ticket.setFontSize(12);
      const reference = participant?._id ? `Registration ID ${participant._id}` : '';
      ticket.text(ticket.splitTextToSize(`${details}\n${reference}`, 175), 15, 35);
      ticket.save(`event-${event._id}-ticket.pdf`);
      setTicketError('');
    } catch {
      setTicketError('Could not download the ticket. Please try again.');
    }
  };

  return (
    <Modal
      isOpen
      centered
      fade={false}
      toggle={onClose}
      labelledBy="registration-confirmation-heading"
      contentClassName={styles.popup}
      modalClassName={darkMode ? styles.darkMode : ''}
    >
      <div className={styles.popupHeader}>
        <span>✓ Registration Successful!</span>
        <button
          type="button"
          className={styles.closeBtn}
          onClick={onClose}
          aria-label="Close confirmation"
        >
          ×
        </button>
      </div>
      <h2 id="registration-confirmation-heading">Thank you for Registering!</h2>
      <p>Your space is reserved. See you there!</p>
      <div className={styles.popupContent}>
        <strong>{event.title}</strong>
        <p>
          <Link className={styles.eventDetails} to={path} onClick={onClose}>
            View event details
          </Link>
        </p>
        {event.description && <p>{event.description}</p>}
        <p className={styles.userFullName}>{participant?.name}</p>
        <div className={styles.eventInfo}>
          <span>{date}</span>
          <span>{time}</span>
          <span>{event.location}</span>
        </div>
        {calendarUrl && (
          <a
            href={calendarUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.calendarBtn}
          >
            Add to my calendar
          </a>
        )}
        <div className={styles.popupFooter}>
          <a href={emailUrl} className={styles.emailBtn}>
            View details in Email
          </a>
          <button type="button" className={styles.downloadBtn} onClick={downloadTicket}>
            Download Ticket
          </button>
        </div>
        {ticketError && <p role="alert">{ticketError}</p>}
      </div>
    </Modal>
  );
}

Popup.propTypes = {
  event: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    date: PropTypes.string,
    startTime: PropTypes.string,
    endTime: PropTypes.string,
    description: PropTypes.string,
    location: PropTypes.string,
    resources: PropTypes.arrayOf(
      PropTypes.shape({
        _id: PropTypes.string,
        name: PropTypes.string,
        userID: PropTypes.oneOfType([PropTypes.string, PropTypes.shape({ _id: PropTypes.string })]),
      }),
    ).isRequired,
  }).isRequired,
  onClose: PropTypes.func.isRequired,
};

export default Popup;
