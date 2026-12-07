import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { faCheck, faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useDispatch, useSelector } from 'react-redux';
import { setUserFollowUp } from '../../actions/followUpActions';
import styles from './FollowUpCheckButton.module.css';

// Box states: unchecked -> green (followed up) -> purple (said complete) -> green -> purple ...
// A purple box with the warning triangle is still purple, so a click turns it green.
export function getNextFollowUp({ isChecked, isComplete, needFollowUp, progress }) {
  if (isChecked && !isComplete && !needFollowUp) {
    return {
      followUpCheck: true,
      markedComplete: true,
      followUpPercentageDeadline: progress,
      acceptedPercentage: progress,
    };
  }
  return {
    followUpCheck: true,
    markedComplete: false,
    followUpPercentageDeadline: progress,
    acceptedPercentage: 0,
  };
}

function FollowupCheckButton({ mouseoverText, user, task }) {
  const dispatch = useDispatch();
  const userFollowUps = useSelector(state => state.userFollowUp?.followUps[user.personId] || []);
  const userFollowUpTask = userFollowUps.filter(ele => ele.taskId === task._id);
  const isChecked = userFollowUpTask[0]?.followUpCheck || false;
  const isComplete = isChecked && Boolean(userFollowUpTask[0]?.markedComplete);
  const followUpPercentageDeadline = userFollowUpTask[0]?.followUpPercentageDeadline || 0;
  const acceptedPercentage = userFollowUpTask[0]?.acceptedPercentage || 0;
  const [needFollowUp, setNeedFollowUp] = useState(false);

  const rawPercentage = Number(((task.hoursLogged / task.estimatedHours) * 100).toFixed(2)) || 0;
  // shortcut: no estimate but hours logged counts as 100% (Infinity fails the API check),
  // so extra time on such a task cannot raise the triangle; revisit if that case matters
  const currentPercentage = Number.isFinite(rawPercentage) ? rawPercentage : 100;

  // Marked complete (purple) but more time was logged afterwards
  const violatedAfterAcceptance = isComplete && currentPercentage > acceptedPercentage;

  const checkNeedFollowUp = () => {
    const taskProgressPercentage = currentPercentage;

    // A purple box waits to be cleared; extra time shows the triangle instead of resetting it
    if (isComplete) {
      setNeedFollowUp(false);
      return;
    }

    if (userFollowUpTask.length > 0) {
      const followUp = userFollowUpTask[0];
      const followUpPercentageDeadlineNumber = Number(followUp.followUpPercentageDeadline) || 0;

      if (followUpPercentageDeadlineNumber < 50 && taskProgressPercentage > 50) {
        setNeedFollowUp(true);
        return;
      }
      if (
        followUpPercentageDeadlineNumber >= 50 &&
        followUpPercentageDeadlineNumber < 75 &&
        taskProgressPercentage > 75
      ) {
        setNeedFollowUp(true);
        return;
      }
      if (
        followUpPercentageDeadlineNumber >= 75 &&
        followUpPercentageDeadlineNumber < 90 &&
        taskProgressPercentage > 90
      ) {
        setNeedFollowUp(true);
        return;
      }
      if (followUpPercentageDeadlineNumber < 90 && taskProgressPercentage > 90) {
        setNeedFollowUp(true);
        return;
      }
    } else if (taskProgressPercentage > 50) {
      setNeedFollowUp(true);
      return;
    }
    setNeedFollowUp(false);
  };

  useEffect(() => {
    checkNeedFollowUp();
  }, [followUpPercentageDeadline, userFollowUpTask.length, task.hoursLogged, isComplete]);

  const handleCheckboxFollowUp = () => {
    const data = getNextFollowUp({
      isChecked,
      isComplete,
      needFollowUp,
      progress: currentPercentage,
    });
    dispatch(setUserFollowUp(user.personId, task._id, data));
  };

  let boxTitle = mouseoverText;
  if (violatedAfterAcceptance) {
    boxTitle = '⚠️ Time was logged after this task was accepted as complete!';
  } else if (isComplete) {
    boxTitle = 'Communicated as complete, waiting to be cleared';
  }

  return (
    <div className={styles['followup-box']}>
      <input
        type="checkbox"
        title={boxTitle}
        className={`${styles['team-task-progress-follow-up']} ${
          needFollowUp ? styles['team-task-progress-follow-up-red'] : ''
        } ${isComplete ? styles['team-task-progress-follow-up-complete'] : ''} ${
          violatedAfterAcceptance ? styles['team-task-progress-follow-up-violated'] : ''
        }`}
        checked={isChecked && !needFollowUp}
        onChange={handleCheckboxFollowUp}
      />
      {isChecked && !needFollowUp && !violatedAfterAcceptance && (
        <FontAwesomeIcon
          icon={faCheck}
          title={isComplete ? 'Communicated as complete, waiting to be cleared' : 'Followed up'}
          className={`${styles['team-task-progress-follow-up-check']} ${
            isComplete ? styles['team-task-progress-follow-up-check-complete'] : ''
          }`}
          onClick={handleCheckboxFollowUp}
        />
      )}
      {violatedAfterAcceptance && (
        <FontAwesomeIcon
          icon={faExclamationTriangle}
          title="⚠️ Time was logged after this task was accepted as complete!"
          className={styles['team-task-progress-follow-up-violated-icon']}
          onClick={handleCheckboxFollowUp}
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
