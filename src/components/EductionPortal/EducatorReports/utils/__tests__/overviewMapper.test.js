import { describe, it, expect } from 'vitest';
import { buildOverview } from '../overviewMapper';

describe('buildOverview', () => {
  it('summarises classes, ranks them and flags empty ones', () => {
    const data = buildOverview([
      {
        classId: 'a',
        className: 'Math',
        totalStudents: 2,
        classPerformance: 64.2,
        performanceCategory: 'Satisfactory',
      },
      {
        classId: 'b',
        className: 'Science',
        totalStudents: 0,
        classPerformance: 0,
        performanceCategory: 'Needs Improvement',
      },
      {
        classId: 'c',
        className: 'Art',
        totalStudents: 3,
        classPerformance: 40,
        performanceCategory: 'Needs Improvement',
      },
    ]);
    expect(data.metrics).toEqual({
      classes: 3,
      students: 5,
      averageScore: 52,
      classesWithStudents: 2,
    });
    expect(data.rows.map(r => r.name)).toEqual(['Math', 'Art', 'Science']);
    expect(data.rows[2].category).toBe('No students');
    expect(data.insights.map(i => i.title)).toEqual([
      'Strongest class',
      'Needs attention',
      'Empty classes',
    ]);
  });

  it('handles no classes and classes without students', () => {
    expect(buildOverview([]).insights[0].title).toBe('No classes yet');
    expect(
      buildOverview([{ classId: 'b', className: 'Science', totalStudents: 0 }]).insights[0].title,
    ).toBe('No students yet');
  });

  it('shows classes whose students have no data as "No data", outside the average and insights', () => {
    const result = buildOverview([
      {
        classId: 'a',
        className: 'Grade 7A',
        totalStudents: 12,
        classPerformance: 75,
        performanceCategory: 'Satisfactory',
      },
      {
        classId: 'b',
        className: 'test2',
        totalStudents: 3,
        classPerformance: null,
        performanceCategory: 'No data',
      },
    ]);
    const test2 = result.rows.find(r => r.name === 'test2');
    expect(test2.score).toBeNull();
    expect(test2.category).toBe('No data');
    expect(result.rows[0].name).toBe('Grade 7A');
    expect(result.metrics.averageScore).toBe(75);
    expect(result.insights.map(i => i.title)).not.toContain('Needs attention');
  });
});
