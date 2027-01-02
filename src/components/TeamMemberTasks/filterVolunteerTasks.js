import { getFollowUpState, getTaskProgress } from './FollowupCheckButton';

export default function filterVolunteerTasks(user, followUps, warning, threshold) {
  return user.tasks.filter(task => {
    const completed = task.resources?.some(
      resource => resource.userID === user.personId && resource.completedTask,
    );
    if (completed) return false;

    const progress = getTaskProgress(task);
    const followUp = followUps.find(record => record.taskId === task._id);
    const state = getFollowUpState({ ...followUp, progress });
    const matchesWarning =
      warning === 'all' ||
      (warning === 'red' && state === 'needsFollowUp') ||
      (warning === 'warning' && state === 'doneWithTime');
    const allottedHours = Number(task.estimatedHours);
    const matchesThreshold =
      threshold === 'all' ||
      (Number.isFinite(allottedHours) && allottedHours > 0 && progress >= Number(threshold));
    return matchesWarning && matchesThreshold;
  });
}
