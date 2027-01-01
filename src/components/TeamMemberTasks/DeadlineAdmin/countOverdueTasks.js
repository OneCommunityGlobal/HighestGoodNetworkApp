import { collectUniqueTasks, isTaskComplete } from './taskCountHelpers';

// Overdue: logged hours are beyond allotted hours, and the task is not complete.
export default function countOverdueTasks(usersWithTasks) {
  return collectUniqueTasks(usersWithTasks).filter(task => {
    if (isTaskComplete(task)) return false;
    const logged = Number(task.hoursLogged);
    const allotted = Number(task.estimatedHours);
    if (!Number.isFinite(logged) || !Number.isFinite(allotted)) return false;
    return logged > allotted;
  }).length;
}
