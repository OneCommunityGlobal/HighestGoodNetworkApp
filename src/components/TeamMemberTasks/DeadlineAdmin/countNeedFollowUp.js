import { getFollowUpState, getTaskProgress } from '../FollowupCheckButton';

// Red box, or a check mark with a warning sign (time logged after it was accepted as complete).
const NEEDS_ADMIN = new Set(['needsFollowUp', 'doneWithTime']);

// Counts follow-up boxes, so a task shared by two volunteers can count twice.
export default function countNeedFollowUp(usersWithTasks, followUps) {
  return usersWithTasks.reduce((total, user) => {
    const userFollowUps = followUps[user.personId] || [];
    const flagged = (user.tasks || []).filter(task => {
      const finished = task.resources?.some(
        resource => resource.userID === user.personId && resource.completedTask,
      );
      if (finished || task.hoursLogged == null || task.estimatedHours == null) return false;
      const followUp = userFollowUps.find(item => item.taskId === task._id) || {};
      return NEEDS_ADMIN.has(getFollowUpState({ ...followUp, progress: getTaskProgress(task) }));
    });
    return total + flagged.length;
  }, 0);
}
