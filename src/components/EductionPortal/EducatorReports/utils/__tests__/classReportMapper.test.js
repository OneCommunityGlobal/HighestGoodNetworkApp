import { describe, it, expect } from 'vitest';
import { mapClassReport, buildClassInsights } from '../classReportMapper';

const report = {
  classId: 'c1',
  className: 'Math',
  totalStudents: 2,
  classPerformance: 64.2,
  performanceCategory: 'Satisfactory',
  students: [
    {
      studentId: 'aaaa0101',
      progressSummary: { totalCompleted: 16, totalAtoms: 32 },
      metrics: { engagementRate: 90 },
      score: 59.5,
    },
    {
      studentId: 'aaaa0102',
      progressSummary: { totalCompleted: 24, totalAtoms: 32 },
      metrics: { engagementRate: 70 },
      score: 68.9,
    },
  ],
};

describe('classReportMapper', () => {
  it('maps the class report to the page shape', () => {
    const data = mapClassReport(report, new Map([['aaaa0101', 'Ana Lee']]));
    expect(data.class).toEqual({ id: 'c1', name: 'Math' });
    expect(data.metrics).toEqual({
      classAverage: 64,
      completionRate: 63,
      engagementRate: 80,
      activeLearners: 2,
    });
    expect(
      data.subjectPerformance.map(({ subject, performance }) => ({ subject, performance })),
    ).toEqual([
      { subject: 'Student …0102', performance: 69 },
      { subject: 'Ana Lee', performance: 60 },
    ]);
    expect(data.teachingStrategies).toBeNull();
    expect(data.insights[0]).toMatchObject({
      type: 'info',
      title: 'Class performance: Satisfactory',
    });
  });

  it('notes students without progress data', () => {
    const insights = buildClassInsights({
      ...report,
      students: [...report.students, { studentId: 'x', score: null }],
    });
    expect(insights[1]).toMatchObject({ title: 'Missing data' });
    expect(insights[1].message).toContain('1 of 3 students');
  });

  it('handles a class without students', () => {
    const data = mapClassReport({
      classId: 'c2',
      className: 'Science',
      totalStudents: 0,
      students: [],
    });
    expect(data.metrics.completionRate).toBe(0);
    expect(data.subjectPerformance).toEqual([]);
    expect(data.insights[0].title).toBe('No students yet');
  });

  it('shows the backend category for each student, with a matching color', () => {
    const data = mapClassReport({
      ...report,
      students: [{ studentId: 's1', score: 67, performance: 'Satisfactory' }],
    });
    expect(data.subjectPerformance[0]).toMatchObject({ category: 'Satisfactory', statusScore: 75 });
  });
});
