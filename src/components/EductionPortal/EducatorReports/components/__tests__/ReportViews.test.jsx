import { render, screen } from '@testing-library/react';
import * as reactRedux from 'react-redux';
import IndividualReportView from '../IndividualReportView/IndividualReportView';
import ClassPerformanceView from '../ClassPerformanceView/ClassPerformanceView';
import { getStudentReport, getClassReport } from '../../../../../services/educatorReportsService';

vi.mock('../../../../../services/educatorReportsService', () => ({
  getStudentReport: vi.fn(),
  getClassReport: vi.fn(),
}));
vi.mock('../ReportChart/ReportChart', () => ({ default: () => <div data-testid="chart" /> }));

describe('educator report views', () => {
  beforeEach(() => {
    vi.spyOn(reactRedux, 'useSelector').mockReturnValue(false);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('asks for a student before fetching', () => {
    render(<IndividualReportView filters={{ studentId: null }} />);
    expect(screen.getByText('Select a Student')).toBeInTheDocument();
    expect(getStudentReport).not.toHaveBeenCalled();
  });

  it('shows the student report from the API', async () => {
    getStudentReport.mockResolvedValue({
      studentInfo: { id: 's1', firstName: 'Sarah', lastName: 'Williams' },
      overallPerformanceSummary: {
        totalTasksAssigned: 2,
        totalTasksCompleted: 1,
        completionPercentage: 50,
      },
      lessonCompletionSummary: [{ theme: 'Math', completionPercentage: 90 }],
      timeline: [],
    });
    render(<IndividualReportView filters={{ studentId: 's1' }} />);
    expect(await screen.findByText('90%', { selector: 'span' })).toBeInTheDocument();
    expect(getStudentReport).toHaveBeenCalledWith('s1');
    expect(screen.getByText('Excellent', { selector: 'span' })).toBeInTheDocument();
  });

  it('shows loading, not a crash, when an id is picked after mounting without one', async () => {
    getClassReport.mockResolvedValue({
      className: 'Grade 5A',
      totalStudents: 1,
      classPerformance: 80,
      students: [{ studentId: 'a', score: 80, performance: 'Good' }],
    });
    const { rerender } = render(<ClassPerformanceView filters={{ classId: null }} />);
    rerender(<ClassPerformanceView filters={{ classId: 'c1' }} />);
    expect(await screen.findByText('Student a')).toBeInTheDocument();
    expect(getClassReport).toHaveBeenCalledWith('c1');
  });

  it('shows an error when the student report fails', async () => {
    getStudentReport.mockRejectedValue({ response: { data: { error: 'Student not found' } } });
    render(<IndividualReportView filters={{ studentId: 'bad' }} />);
    expect(await screen.findByText('Student not found')).toBeInTheDocument();
  });

  it('shows an empty state for a student with no data', async () => {
    getStudentReport.mockResolvedValue({
      studentInfo: { id: 's2', firstName: 'New', lastName: 'Kid' },
      overallPerformanceSummary: { totalTasksAssigned: 0 },
    });
    render(<IndividualReportView filters={{ studentId: 's2' }} />);
    expect(await screen.findByText('No report data yet')).toBeInTheDocument();
  });

  it('shows class metrics that match the student table', async () => {
    getClassReport.mockResolvedValue({
      className: 'Grade 5A',
      totalStudents: 2,
      classPerformance: 74.1,
      students: [
        { studentId: 'a', score: 90, performance: 'Excellent', metrics: { engagementRate: 80 } },
        { studentId: 'b', score: 58.2, performance: 'Needs Improvement' },
      ],
    });
    render(<ClassPerformanceView filters={{ classId: 'c1' }} studentNameById={{ a: 'Ann' }} />);
    expect(await screen.findByText('Ann')).toBeInTheDocument();
    expect(screen.getByText('74.1')).toBeInTheDocument();
    expect(screen.getByText('58.2%')).toBeInTheDocument();
  });

  it('shows an error when the class report fails', async () => {
    getClassReport.mockRejectedValue(new Error('network'));
    render(<ClassPerformanceView filters={{ classId: 'c1' }} />);
    expect(await screen.findByText('Could not load report')).toBeInTheDocument();
  });

  it('shows an empty state for a class with no students', async () => {
    getClassReport.mockResolvedValue({ className: 'Empty', classPerformance: 0, students: [] });
    render(<ClassPerformanceView filters={{ classId: 'c2' }} />);
    expect(await screen.findByText('No students in Empty')).toBeInTheDocument();
  });
});
