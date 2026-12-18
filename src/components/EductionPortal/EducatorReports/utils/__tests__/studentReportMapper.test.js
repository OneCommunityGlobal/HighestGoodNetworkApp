import { describe, it, expect } from 'vitest';
import {
  toPercent,
  formatHours,
  buildThemePerformance,
  buildStatusChart,
  buildStudentInsights,
  mapStudentReport,
} from '../studentReportMapper';

const report = {
  studentInfo: { id: 's1', firstName: 'John', lastName: 'Doe', grade: '6' },
  taskPerformance: {
    byStatus: { assigned: 2, in_progress: 1, completed: 3, graded: 4 },
    totalHoursLogged: 32.25,
  },
  progressMetrics: { completionRate: 75 },
  lessonCompletionSummary: [
    { theme: 'Math', title: 'Fractions', totalTasks: 4, completedTasks: 4 },
    { theme: 'Math', title: 'Decimals', totalTasks: 4, completedTasks: 2 },
    { title: 'Plants', totalTasks: 5, completedTasks: 1 },
  ],
  overallPerformanceSummary: {
    totalTasksAssigned: 13,
    totalTasksCompleted: 7,
    completionPercentage: 54,
    averageAssessmentScore: '3.40',
  },
};

describe('studentReportMapper', () => {
  it('converts grade points and hours', () => {
    expect(toPercent('3.40', 4)).toBe(85);
    expect(toPercent(undefined, 4)).toBe(0);
    expect(formatHours(32.25)).toBe('32h 15min');
    expect(formatHours(2)).toBe('2h');
    expect(formatHours(0)).toBe('0h');
  });

  it('groups lessons by theme (title when there is no theme) with completion %', () => {
    expect(buildThemePerformance(report.lessonCompletionSummary)).toEqual([
      { subject: 'Math', performance: 75 },
      { subject: 'Plants', performance: 20 },
    ]);
    expect(buildThemePerformance(undefined)).toEqual([]);
  });

  it('puts tasks with other statuses into "Other" so the total adds up', () => {
    const chart = buildStatusChart({ assigned: 2 }, 366);
    expect(chart.labels).toEqual(['Assigned', 'In progress', 'Completed', 'Graded', 'Other']);
    expect(chart.datasets[0].data).toEqual([2, 0, 0, 0, 364]);
    expect(buildStatusChart(undefined).datasets[0].data).toEqual([0, 0, 0, 0]);
  });

  it('builds insights from the strongest and weakest themes', () => {
    const insights = buildStudentInsights([
      { subject: 'Math', performance: 75 },
      { subject: 'Plants', performance: 20 },
    ]);
    expect(insights[0].message).toContain('Math: 75%');
    expect(insights[1]).toMatchObject({ type: 'warning', title: 'Needs attention' });
  });

  it('says so when nothing is completed or there is no lesson data', () => {
    expect(buildStudentInsights([{ subject: 'Science', performance: 0 }], 366)[0]).toMatchObject({
      title: 'No completed tasks yet',
      message: 'None of the 366 assigned tasks are completed yet.',
    });
    expect(buildStudentInsights([])[0].title).toBe('No lesson data yet');
  });

  it('maps a full report to the page shape', () => {
    const data = mapStudentReport(report);
    expect(data.student).toEqual({ id: 's1', name: 'John Doe', grade: '6' });
    expect(data.metrics).toEqual({
      averageScore: 85,
      lessonsCompleted: 7,
      engagementRate: 75,
      timeSpent: '32h 15min',
    });
    expect(data.changes).toEqual({});
    expect(data.totals).toEqual({ tasksAssigned: 13, completionPercentage: 54 });
    expect(data.performanceTrend.datasets[0].data).toEqual([2, 1, 3, 4, 3]);
  });

  it('handles an empty report', () => {
    const data = mapStudentReport({});
    expect(data.student.name).toBe('Unknown student');
    expect(data.metrics.averageScore).toBe(0);
    expect(data.subjectPerformance).toEqual([]);
  });
});
