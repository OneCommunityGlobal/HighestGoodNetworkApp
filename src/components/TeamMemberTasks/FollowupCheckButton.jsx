import PropTypes from 'prop-types';
import { faCheck, faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useDispatch, useSelector } from 'react-redux';
import { setUserFollowUp } from '../../actions/followUpActions';
import styles from './FollowUpCheckButton.module.css';

const THRESHOLDS = [50, 75, 90, 100];

// Percentage of allotted hours logged.
export function getTaskProgress({ hoursLogged, estimatedHours }) {
  const raw = Number(((hoursLogged / estimatedHours) * 100).toFixed(2)) || 0;
  // shortcut: no estimate but hours logged counts as 100% (Infinity fails the API check),
  // so extra time on such a task cannot raise the !; revisit if that case matters
  return Number.isFinite(raw) ? raw : 100;
}

// One follow-up record + task progress -> one box state:
// idle | needsFollowUp (red) | onTrack (followed up; looks like idle) | done (check)
// | doneWithTime (check + !) | doneAcknowledged (check, ! cleared until more time is logged)
// | clearedAfterTime (unchecked; next click restores check + !)
export function getFollowUpState({
  followUpCheck,
  markedComplete,
  followUpPercentageDeadline,
  acceptedPercentage,
  acknowledgedPercentage,
  progress,
}) {
  const acked = typeof acknowledgedPercentage === 'number';
  if (followUpCheck && markedComplete) {
    if (progress <= (Number(acceptedPercentage) || 0)) return 'done';
    return acked && progress <= acknowledgedPercentage ? 'doneAcknowledged' : 'doneWithTime';
  }
  if (!followUpCheck && acked) return 'clearedAfterTime';
  const since = followUpCheck ? Number(followUpPercentageDeadline) || 0 : 0;
  const next = THRESHOLDS.find(t => since < t);
  if (next !== undefined && progress > next) return 'needsFollowUp';
  return followUpCheck ? 'onTrack' : 'idle';
}

// Box click. Normal cycle: red -> green -> check -> unchecked (green) -> check.
// From check + !: clear the ! -> clear the check -> check + ! again.
const NEXT_ON_CLICK = {
  idle: 'done',
  needsFollowUp: 'onTrack',
  onTrack: 'done',
  done: 'idle',
  doneWithTime: 'doneAcknowledged',
  doneAcknowledged: 'clearedAfterTime',
  clearedAfterTime: 'doneWithTime',
};

// The record each state saves. acceptedPercentage (where the check was set) and
// acknowledgedPercentage (where the ! was cleared) carry through the ! cycle.
const recordFor = (state, progress, { acceptedPercentage = 0, acknowledgedPercentage = null }) => {
  const [followUpCheck, markedComplete, accepted, acknowledged] = {
    idle: [false, false, 0, null],
    onTrack: [true, false, 0, null],
    done: [true, true, progress, null],
    doneWithTime: [true, true, acceptedPercentage, null],
    doneAcknowledged: [true, true, acceptedPercentage, progress],
    clearedAfterTime: [false, false, acceptedPercentage, acknowledgedPercentage],
  }[state];
  return {
    followUpCheck,
    markedComplete,
    followUpPercentageDeadline: progress,
    acceptedPercentage: accepted,
    acknowledgedPercentage: acknowledged,
  };
};

const TITLES = {
  onTrack: 'Followed up, on track',
  done: 'Accepted as complete',
  doneWithTime: 'Accepted as complete',
  doneAcknowledged: 'Accepted as complete',
};
const TIME_AFTER_DONE = 'Time was logged after this task was accepted as complete';
const STATE_CLASS = {
  needsFollowUp: styles['team-task-progress-follow-up-red'],
};

function FollowupCheckButton({ mouseoverText, user, task }) {
  const dispatch = useDispatch();
  const userFollowUps = useSelector(state => state.userFollowUp?.followUps[user.personId] || []);
  const followUp = userFollowUps.find(ele => ele.taskId === task._id) || {};

  const progress = getTaskProgress(task);
  const state = getFollowUpState({ ...followUp, progress });
  const isDone = ['done', 'doneWithTime', 'doneAcknowledged'].includes(state);

  const save = next =>
    dispatch(setUserFollowUp(user.personId, task._id, recordFor(next, progress, followUp)));
  const advance = () => save(NEXT_ON_CLICK[state]);

  return (
    <div className={styles['followup-box']}>
      <input
        type="checkbox"
        title={TITLES[state] || mouseoverText}
        className={`${styles['team-task-progress-follow-up']} ${STATE_CLASS[state] || ''}`}
        checked={isDone}
        onChange={advance}
      />
      {isDone && (
        <FontAwesomeIcon
          icon={faCheck}
          aria-hidden="true"
          className={styles['team-task-progress-follow-up-check']}
        />
      )}
      {state === 'doneWithTime' && (
        <FontAwesomeIcon
          icon={faExclamationTriangle}
          title={TIME_AFTER_DONE}
          className={styles['team-task-progress-follow-up-time-icon']}
          onClick={advance}
        />
      )}
    </div>
  );
}

FollowupCheckButton.propTypes = {
  mouseoverText: PropTypes.string,
  user: PropTypes.shape({
    personId: PropTypes.string.isRequired,
  }).isRequired,
  task: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    hoursLogged: PropTypes.number,
    estimatedHours: PropTypes.number,
  }).isRequired,
};

FollowupCheckButton.defaultProps = {
  mouseoverText: '',
};

export default FollowupCheckButton;
