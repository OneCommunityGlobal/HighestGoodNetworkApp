import { getFollowUpState, getTaskProgress } from '../FollowupCheckButton';

// Highest first, so find() returns the highest band reached.
export const THRESHOLD_BANDS = [
  { key: 'ninetyPlus', label: '90% or more', min: 90 },
  { key: 'seventyFive', label: '75–89%', min: 75 },
  { key: 'fifty', label: '50–74%', min: 50 },
];

export const getThresholdBand = progress =>
  THRESHOLD_BANDS.find(band => progress >= band.min)?.key ?? null;

const CHECKED = new Set(['done', 'doneWithTime', 'doneAcknowledged']);
const COMPLETE = new Set(['Complete', 'Completed', 'Closed']);

export default function countThresholdBands(usersWithTasks = [], followUps = {}) {
  const tasksById = new Map();

  usersWithTasks.forEach(user => {
    (user.tasks || []).forEach(task => {
      if (!task?._id || task.hoursLogged == null || task.estimatedHours == null) return;
      const progress = getTaskProgress(task);
      const followUp = (followUps[user.personId] || []).find(f => f.taskId === task._id) || {};
      const finished =
        COMPLETE.has(task.status) ||
        (task.resources || []).some(r => r.userID === user.personId && r.completedTask) ||
        CHECKED.has(getFollowUpState({ ...followUp, progress }));

      // A shared task counts once, and is finished only when every assignee's is.
      const prev = tasksById.get(task._id);
      tasksById.set(task._id, {
        progress: Math.max(prev?.progress ?? 0, progress),
        finished: (prev?.finished ?? true) && finished,
      });
    });
  });

  const counts = { fifty: 0, seventyFive: 0, ninetyPlus: 0 };
  tasksById.forEach(({ progress, finished }) => {
    const band = getThresholdBand(progress);
    if (!finished && band) counts[band] += 1;
  });
  return counts;
}
