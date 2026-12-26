import { fireEvent, render, screen, within, act } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { getStudents } from '../../../../services/studentGroupsService';
import httpService from '../../../../services/httpService';
import { ENDPOINTS } from '../../../../utils/URL';
import ReportsView from '../ReportsView';

vi.mock('../../../../services/studentGroupsService', () => ({ getStudents: vi.fn() }));
vi.mock('../../../../services/httpService', () => ({ default: { get: vi.fn() } }));
vi.mock('../../AnalyticsDashboard/InsightsWidget', () => ({ default: () => null }));
vi.mock('../components/ReportExportPanel/ReportExportPanel', () => ({ default: () => null }));
vi.mock('../ReportChart', () => ({ default: () => null }));
vi.mock('../components/ReportChart/ReportChart', () => ({ default: () => null }));

const makeStore = configureMockStore([]);
const report = {
  metrics: { averageScore: 82, lessonsCompleted: 5, engagementRate: 90, timeSpent: 2.5 },
  classAverages: { averageScore: 68, lessonsCompleted: 3.5, engagementRate: 80, timeSpent: 1.25 },
  lessonThemes: [{ theme: 'Science', completionPercentage: 82, classAverage: 68 }],
  classNames: ['Grade 8'],
};

const openReport = (darkMode = false) => {
  render(
    <Provider store={makeStore({ theme: { darkMode } })}>
      <ReportsView />
    </Provider>,
  );
  fireEvent.click(screen.getByText('Individual Student Report'));
};

const selectStudent = value => {
  fireEvent.change(screen.getByLabelText(/select student/i), { target: { value } });
};

describe('Individual Student Report', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getStudents.mockResolvedValue([
      { id: 'ada', displayName: 'Ada' },
      { id: 'sam', displayName: 'Sam' },
    ]);
  });

  it('loads the selected student and shows all four comparisons and the theme marker', async () => {
    httpService.get.mockResolvedValue({ data: report });
    openReport(true);
    await screen.findByRole('option', { name: 'Ada' });
    selectStudent('ada');
    expect(await screen.findByText('Grade 8')).toBeInTheDocument();
    expect(httpService.get).toHaveBeenCalledWith(
      ENDPOINTS.EDUCATOR_STUDENT_REPORT('ada'),
      expect.any(Object),
    );
    ['68%', '3.5', '80%', '1h 15min'].forEach(value => {
      expect(screen.getByText(`Class avg ${value}`)).toBeInTheDocument();
    });
    const row = screen.getByRole('row', { name: /Science/ });
    expect(row).toHaveTextContent('82%, class avg 68%');
    expect(within(row).getByTitle('Class avg 68%')).toHaveStyle({ left: '68%' });
    expect(screen.getByTitle('Class avg 80%')).toHaveStyle({ left: '80%' });
  });

  it('distinguishes zero from missing averages and handles an empty report', async () => {
    httpService.get
      .mockResolvedValueOnce({
        data: {
          metrics: { averageScore: 0, engagementRate: 50 },
          classAverages: { averageScore: 0 },
          lessonThemes: [{ theme: 'Math', completionPercentage: 0, classAverage: null }],
        },
      })
      .mockResolvedValueOnce({ data: {} });
    openReport();
    await screen.findByRole('option', { name: 'Ada' });
    selectStudent('ada');
    expect(await screen.findByTitle('Class avg 0%')).toHaveStyle({ left: '0%' });
    expect(screen.getByRole('row', { name: /Math/ })).toHaveTextContent('0%, class avg N/A');
    expect(screen.queryByTitle('Class avg N/A')).toBeNull();
    selectStudent('sam');
    expect(await screen.findByText('No lesson data available.')).toBeInTheDocument();
    expect(screen.getAllByText('Class avg N/A')).toHaveLength(4);
  });

  it('ignores a late response after switching students', async () => {
    let resolveFirst;
    httpService.get
      .mockReturnValueOnce(
        new Promise(resolve => {
          resolveFirst = resolve;
        }),
      )
      .mockResolvedValueOnce({ data: { ...report, classNames: ['Grade 9'] } });
    openReport();
    await screen.findByRole('option', { name: 'Ada' });
    selectStudent('ada');
    selectStudent('sam');
    await screen.findByText('Grade 9');
    await act(async () => resolveFirst({ data: report }));
    expect(screen.queryByText('Grade 8')).toBeNull();
    expect(screen.getByText('Grade 9')).toBeInTheDocument();
  });

  it('shows a report failure and keeps sample comparisons accessible', async () => {
    httpService.get.mockRejectedValue(new Error('network'));
    openReport();
    await screen.findByRole('option', { name: 'Ada' });
    selectStudent('ada');
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the student report');
    selectStudent('1');
    expect(screen.getByText('Class avg 79%')).toBeInTheDocument();
    expect(screen.getByText('Performance Trend by Subject Over Time')).toBeInTheDocument();
    expect(httpService.get).toHaveBeenCalledTimes(1);
  });
});
