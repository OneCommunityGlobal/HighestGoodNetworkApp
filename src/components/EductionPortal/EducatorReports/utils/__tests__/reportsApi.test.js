import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import { fetchEducatorStudents, fetchStudentReport } from '../reportsApi';

vi.mock('axios');

beforeEach(() => {
  axios.get.mockReset();
});

describe('reportsApi', () => {
  it('loads students sorted by name', async () => {
    axios.get.mockResolvedValue({
      data: [
        { _id: 'b', firstName: 'Shravya', lastName: 'student' },
        { _id: 'a', firstName: 'John', lastName: 'Doe' },
      ],
    });
    await expect(fetchEducatorStudents()).resolves.toEqual([
      { id: 'a', name: 'John Doe' },
      { id: 'b', name: 'Shravya student' },
    ]);
  });

  it('loads and maps a student report, passing the date range', async () => {
    axios.get.mockResolvedValue({
      data: { studentInfo: { id: 'a', firstName: 'John', lastName: 'Doe' } },
    });
    const data = await fetchStudentReport('a', { startDate: '2026-01-01', endDate: '2026-12-31' });
    expect(axios.get.mock.calls[0][0]).toContain('/educator/report/student/a');
    expect(axios.get.mock.calls[0][1]).toEqual({
      params: { startDate: '2026-01-01', endDate: '2026-12-31' },
    });
    expect(data.student.name).toBe('John Doe');
  });
});

describe('reportsApi classes', () => {
  it('loads the classes for the dropdown', async () => {
    axios.get.mockResolvedValue({ data: [{ classId: 'c1', className: 'Math', totalStudents: 2 }] });
    const { fetchReportClasses } = await import('../reportsApi');
    await expect(fetchReportClasses()).resolves.toEqual([{ id: 'c1', name: 'Math (2 students)' }]);
  });

  it('loads a class report and names students from the student list', async () => {
    axios.get.mockImplementation(url =>
      Promise.resolve(
        url.includes('/reports/class/')
          ? {
              data: {
                classId: 'c1',
                className: 'Math',
                totalStudents: 1,
                students: [{ studentId: 'a', score: 70 }],
              },
            }
          : { data: [{ _id: 'a', firstName: 'John', lastName: 'Doe' }] },
      ),
    );
    const { fetchClassReport } = await import('../reportsApi');
    const data = await fetchClassReport('c1');
    expect(data.subjectPerformance[0]).toMatchObject({ subject: 'John Doe', performance: 70 });
  });
});
