import PropTypes from 'prop-types';

function getAction(event, allowRegistration, registerLabel) {
  if (event.isRegistered) return ['cancel', 'Cancel Registration'];
  if (event.userWaitlistPosition) return ['leave', 'Leave Waitlist'];
  if (!event.isActive || !allowRegistration) return [null, 'Registration Closed'];
  if (event.waitlistEnabled) return ['join', 'Join Waitlist'];
  return ['register', registerLabel];
}

const pendingLabels = {
  register: 'Registering...',
  cancel: 'Cancelling...',
  join: 'Joining waitlist...',
  leave: 'Leaving waitlist...',
};

export default function EventRegistrationControls({
  registration,
  buttonClass,
  allowRegistration = true,
  registerLabel = 'Register',
  showCounts = false,
}) {
  const { event, loadError, actionError, pending, userId, changeRegistration } = registration;
  if (loadError) return <p role="alert">{loadError}</p>;
  if (!event) return <p role="status">Loading event availability...</p>;

  const [action, label] = getAction(event, allowRegistration, registerLabel);
  return (
    <div>
      {showCounts && (
        <p>
          {event.currentAttendees} / {event.maxAttendees} registered · {event.availableSeats} spots
          left
        </p>
      )}
      {event.isRegistered && <p role="status">Registered</p>}
      {event.userWaitlistPosition && (
        <p role="status">Waitlist position #{event.userWaitlistPosition}</p>
      )}
      {actionError && <p role="alert">{actionError}</p>}
      <button
        type="button"
        className={buttonClass}
        disabled={!userId || Boolean(pending) || !action}
        onClick={() => changeRegistration(action)}
      >
        {pending ? pendingLabels[pending] : label}
      </button>
    </div>
  );
}

EventRegistrationControls.propTypes = {
  registration: PropTypes.shape({
    event: PropTypes.shape({
      isRegistered: PropTypes.bool,
      userWaitlistPosition: PropTypes.number,
      isActive: PropTypes.bool,
      waitlistEnabled: PropTypes.bool,
      currentAttendees: PropTypes.number,
      maxAttendees: PropTypes.number,
      availableSeats: PropTypes.number,
    }),
    loadError: PropTypes.string,
    actionError: PropTypes.string,
    pending: PropTypes.string,
    userId: PropTypes.string,
    changeRegistration: PropTypes.func.isRequired,
  }).isRequired,
  buttonClass: PropTypes.string,
  allowRegistration: PropTypes.bool,
  registerLabel: PropTypes.string,
  showCounts: PropTypes.bool,
};
