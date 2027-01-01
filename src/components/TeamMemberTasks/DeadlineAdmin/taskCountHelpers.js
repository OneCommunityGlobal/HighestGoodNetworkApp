const COMPLETE_STATUSES = new Set(['Complete', 'Completed', 'Closed']);

const hasSubmittedReview = task =>
  (task.resources || []).some(resource => resource.reviewStatus === 'Submitted');

// Same task can appear under more than one volunteer; count each task once.
// Logging time updates only the logger's copy, so keep the highest hoursLogged
// and keep a Submitted review if any copy has one.
export function collectUniqueTasks(usersWithTasks = []) {
  const tasksById = new Map();
  usersWithTasks.forEach(user => {
    (user.tasks || []).forEach(task => {
      if (!task?._id) return;
      const id = String(task._id);
      const existing = tasksById.get(id);
      if (!existing) {
        tasksById.set(id, task);
        return;
      }
      const existingHours = Number(existing.hoursLogged);
      const nextHours = Number(task.hoursLogged);
      const hoursLogged =
        Number.isFinite(nextHours) && (!Number.isFinite(existingHours) || nextHours > existingHours)
          ? task.hoursLogged
          : existing.hoursLogged;
      tasksById.set(id, {
        ...existing,
        hoursLogged,
        resources:
          hasSubmittedReview(task) && !hasSubmittedReview(existing)
            ? task.resources
            : existing.resources,
      });
    });
  });
  return [...tasksById.values()];
}

export function isTaskComplete(task) {
  if (!task) return false;
  if (COMPLETE_STATUSES.has(task.status)) return true;
  const resources = task.resources || [];
  return resources.length > 0 && resources.every(resource => resource.completedTask);
}
