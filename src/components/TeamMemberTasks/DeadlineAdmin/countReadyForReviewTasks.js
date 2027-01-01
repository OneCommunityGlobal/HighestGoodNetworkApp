import { collectUniqueTasks, isTaskComplete } from './taskCountHelpers';

// Ready for Review: a volunteer submitted the task and it is still waiting for feedback.
export default function countReadyForReviewTasks(usersWithTasks) {
  return collectUniqueTasks(usersWithTasks).filter(task => {
    if (isTaskComplete(task)) return false;
    return (task.resources || []).some(resource => resource.reviewStatus === 'Submitted');
  }).length;
}
