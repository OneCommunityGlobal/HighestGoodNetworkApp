import moment from 'moment-timezone';
import { COMPANY_TZ } from './formatDate';

/**
 * Summarizes dated task logs in HGN's current Sunday-to-Sunday Pacific week.
 * @param {Array<Object>} tasks - Flat student task list.
 * @param {Date|string} [referenceDate=new Date()] - Reference instant for the current week.
 * @returns {{ hours: number, logEntries: number }} Weekly hours and dated-entry count.
 */
export const getWeeklyTaskLogSummary = (tasks = [], referenceDate = new Date()) => {
  const weekStart = moment(referenceDate).tz(COMPANY_TZ).startOf('week');
  // Calendar-week arithmetic keeps the next local midnight correct across DST changes.
  const nextWeekStart = weekStart.clone().add(1, 'week');
  const entries = tasks
    .flatMap(task => (Array.isArray(task.timeLogEntries) ? task.timeLogEntries : []))
    .filter(entry => {
      if (!entry || entry.loggedAt == null || !Number.isFinite(entry.hours)) return false;
      const loggedAt = moment(entry.loggedAt);
      return (
        loggedAt.isValid() &&
        loggedAt.isSameOrAfter(weekStart) &&
        loggedAt.isBefore(nextWeekStart)
      );
    });

  return {
    hours: entries.reduce((sum, entry) => sum + entry.hours, 0),
    logEntries: entries.length,
  };
};
