import PropTypes from 'prop-types';
import { faCheck, faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useDispatch, useSelector } from 'react-redux';
import { setUserFollowUp } from '../../actions/followUpActions';
import styles from './FollowUpCheckButton.module.css';

const THRESHOLDS = [50, 75, 90, 100];

// One follow-up record + task progress -> one box state:
// idle | needsFollowUp (red) | onTrack (green) | done (check) | doneWithTime (check + !)
export function getFollowUpState({
  followUpCheck,
  markedComplete,
  followUpPercentageDeadline,
  acceptedPercentage,
  progress,
}) {
  if (followUpCheck && markedComplete) {
    return progress > (Number(acceptedPercentage) || 0) ? 'doneWithTime' : 'done';
  }
  const since = followUpCheck ? Number(followUpPercentageDeadline) || 0 : 0;
  const next = THRESHOLDS.find(t => since < t);
  if (next !== undefined && progress > next) return 'needsFollowUp';
  return followUpCheck ? 'onTrack' : 'idle';
}

// Box click: unchecked or red -> green -> check -> unchecked. Clicking the ! re-saves 'done'.
const NEXT_ON_CLICK = {
  idle: 'onTrack',
  needsFollowUp: 'onTrack',
  onTrack: 'done',
  done: 'idle',
  doneWithTime: 'idle',
};

const recordFor = (state, progress) => ({
  followUpCheck: state !== 'idle',
  markedComplete: state === 'done',
  followUpPercentageDeadline: progress,
  acceptedPercentage: state === 'done' ? progress : 0,
});

const TITLES = {
  onTrack: 'Followed up, on track',
  done: 'Accepted as complete',
  doneWithTime: 'Accepted as complete',
};
const TIME_AFTER_DONE = 'Time was logged after this task was accepted as complete';
const STATE_CLASS = {
  needsFollowUp: styles['team-task-progress-follow-up-red'],
  onTrack: styles['team-task-progress-follow-up-on-track'],
};

function FollowupCheckButton({ mouseoverText, user, task }) {
  const dispatch = useDispatch();
  const userFollowUps = useSelector(state => state.userFollowUp?.followUps[user.personId] || []);
  const followUp = userFollowUps.find(ele => ele.taskId === task._id) || {};

  const rawPercentage = Number(((task.hoursLogged / task.estimatedHours) * 100).toFixed(2)) || 0;
  // shortcut: no estimate but hours logged counts as 100% (Infinity fails the API check),
  // so extra time on such a task cannot raise the !; revisit if that case matters
  const progress = Number.isFinite(rawPercentage) ? rawPercentage : 100;
  const state = getFollowUpState({ ...followUp, progress });
  const isDone = state === 'done' || state === 'doneWithTime';

  const save = next =>
    dispatch(setUserFollowUp(user.personId, task._id, recordFor(next, progress)));

  return (
    <div className={styles['followup-box']}>
      <input
        type="checkbox"
        title={TITLES[state] || mouseoverText}
        className={`${styles['team-task-progress-follow-up']} ${STATE_CLASS[state] || ''}`}
        checked={isDone}
        onChange={() => save(NEXT_ON_CLICK[state])}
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
          onClick={() => save('done')}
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
