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
    expect(data.metrics.completionRate).toBeNull();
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

  it('gives each student row a bar color from its category', () => {
    const data = mapClassReport({
      classId: 'c3',
      className: 'Art',
      totalStudents: 3,
      classPerformance: 70,
      performanceCategory: 'Satisfactory',
      students: [
        { studentId: 'a1', score: 98, performance: 'Excellent' },
        { studentId: 'a2', score: 70, performance: 'Satisfactory' },
        { studentId: 'a3', score: 43, performance: 'Needs Improvement' },
      ],
    });
    expect(data.subjectPerformance.map(row => row.color)).toEqual([
      '#10b981',
      '#3b82f6',
      '#ef4444',
    ]);
  });

  it('shows "No data" instead of 0% for a class without progress data', () => {
    const data = mapClassReport({
      classId: 'c4',
      className: 'test2',
      totalStudents: 2,
      classPerformance: null,
      performanceCategory: 'No data',
      students: [
        { studentId: 'b1', score: null, performance: 'Needs Improvement' },
        { studentId: 'b2', score: null, performance: 'Needs Improvement' },
      ],
    });
    expect(data.metrics.classAverage).toBeNull();
    expect(data.subjectPerformance.every(row => row.performance === null)).toBe(true);
    expect(data.subjectPerformance.every(row => row.category === 'No data')).toBe(true);
    expect(data.insights[0].title).toBe('Class performance: No data');
  });
});
