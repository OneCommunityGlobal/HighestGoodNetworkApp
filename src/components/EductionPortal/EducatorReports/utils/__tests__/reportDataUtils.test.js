import {
  buildClassReportViewModel,
  buildStudentReportViewModel,
  buildStudentSubjectPerformance,
  buildStudentTrend,
  formatHours,
} from '../reportDataUtils';

const NOW = new Date('2026-06-30T12:00:00Z');
const daysAgo = days => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000).toISOString();

const studentReport = {
  studentInfo: { id: 's1', firstName: 'Sarah', lastName: 'Williams', grade: '5A' },
  taskPerformance: { totalHoursLogged: 24.5 },
  progressMetrics: { averageScore: '3.00' },
  overallPerformanceSummary: {
    totalTasksAssigned: 10,
    totalTasksCompleted: 8,
    completionPercentage: 80,
  },
  lessonCompletionSummary: [
    { theme: 'Math', completionPercentage: 100 },
    { theme: 'Math', completionPercentage: 50 },
    { theme: 'English', completionPercentage: 60 },
  ],
  timeline: [
    { status: 'completed', date: daysAgo(1) },
    { status: 'graded', date: daysAgo(9) },
    { status: 'assigned', date: daysAgo(2) },
    { status: 'completed', date: daysAgo(200) },
  ],
};

describe('student report view model', () => {
  it('averages lesson completion per theme', () => {
    expect(buildStudentSubjectPerformance(studentReport.lessonCompletionSummary)).toEqual([
      { subject: 'English', performance: 60 },
      { subject: 'Math', performance: 75 },
    ]);
  });

  it('makes the average score the mean of the table rows', () => {
    const vm = buildStudentReportViewModel(studentReport, NOW);
    expect(vm.metrics.averageScore).toBe(67.5);
    expect(vm.metrics.lessonsCompleted).toBe(8);
    expect(vm.metrics.timeSpent).toBe('24h 30min');
    expect(vm.student.name).toBe('Sarah Williams');
  });

  it('computes the insight from the numbers', () => {
    const vm = buildStudentReportViewModel(studentReport, NOW);
    expect(vm.insights[0]).toMatchObject({ type: 'warning', title: 'Needs Improvement' });
    expect(vm.insights[1].message).toContain('Consider focusing extra effort on English');
  });

  it('falls back to the assessment score and flags empty reports', () => {
    const vm = buildStudentReportViewModel(
      {
        studentInfo: { id: 's2' },
        progressMetrics: { averageScore: '2.00' },
        overallPerformanceSummary: { totalTasksAssigned: 0 },
      },
      NOW,
    );
    expect(vm.metrics.averageScore).toBe(50);
    expect(vm.isEmpty).toBe(true);
    expect(vm.insights[0].title).toBe('No activity yet');
  });

  it('buckets completed activity into the last four weeks', () => {
    const trend = buildStudentTrend(studentReport.timeline, NOW);
    expect(trend.labels).toEqual(['3w ago', '2w ago', '1w ago', 'This week']);
    expect(trend.datasets[0].data).toEqual([0, 0, 1, 1]);
  });

  it('formats hours', () => {
    expect(formatHours(0)).toBe('0h 00min');
    expect(formatHours(undefined)).toBe('0h 00min');
  });
});

describe('class report view model', () => {
  const report = {
    className: 'Grade 5A',
    totalStudents: 3,
    classPerformance: 74.123,
    students: [
      {
        studentId: 'a',
        score: 90,
        performance: 'Excellent',
        metrics: { engagementRate: 80 },
        progressSummary: { totalCompleted: 5, totalAtoms: 10 },
        subjects: [{ name: 'Math', score: 90 }],
      },
      {
        studentId: 'b',
        score: 50,
        performance: 'Needs Improvement',
        metrics: { engagementRate: 60 },
        progressSummary: { totalCompleted: 10, totalAtoms: 10 },
        subjects: { Math: 50, Art: 70 },
      },
      { studentId: 'c', score: null, performance: 'Needs Improvement' },
    ],
  };

  it('uses the API class average and derives the other cards from the students', () => {
    const vm = buildClassReportViewModel(report, { a: 'Ann' });
    expect(vm.classAverage).toBe(74.1);
    expect(vm.metrics).toEqual({ completionRate: 75, engagementRate: 70, activeLearners: 2 });
    expect(vm.studentRows.map(row => row.name)).toEqual(['Ann', 'Student b', 'Student c']);
  });

  it('aggregates subjects from array and map shapes', () => {
    const vm = buildClassReportViewModel(report);
    expect(vm.subjectPerformance).toEqual([
      { subject: 'Art', performance: 70 },
      { subject: 'Math', performance: 70 },
    ]);
  });

  it('builds insights from the data', () => {
    const vm = buildClassReportViewModel(report);
    expect(vm.insights[0].title).toBe('Class average: 74.1%');
    expect(vm.insights[1].message).toBe('1 of 3 students are in the Needs Improvement range.');
  });

  it('reports no data instead of 0 when the class has no score', () => {
    const vm = buildClassReportViewModel({
      className: 'New',
      classPerformance: null,
      students: [{ studentId: 'a', score: null, performance: 'Needs Improvement' }],
    });
    expect(vm.classAverage).toBeNull();
    expect(vm.insights[0].title).toBe('Class average: No data');
    expect(vm.insights).toHaveLength(1);
  });

  it('handles an empty class', () => {
    const vm = buildClassReportViewModel({ className: 'Empty', classPerformance: 0, students: [] });
    expect(vm.insights[0].title).toBe('No students');
  });

  it('handles many students', () => {
    const students = Array.from({ length: 500 }, (_, i) => ({
      studentId: `s${i}`,
      score: i % 100,
      performance: 'Satisfactory',
    }));
    const vm = buildClassReportViewModel({ classPerformance: 50, students });
    expect(vm.studentRows).toHaveLength(500);
    expect(vm.studentRows[0].score).toBe(99);
  });
});
