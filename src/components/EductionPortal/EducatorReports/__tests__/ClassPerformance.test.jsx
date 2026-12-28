import { act, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import httpService from '../../../../services/httpService';
import { ENDPOINTS } from '../../../../utils/URL';
import ReportsView from '../ReportsView';
import styles from '../components/ClassPerformanceView/ClassPerformanceView.module.css';

vi.mock('../../../../services/httpService', () => ({ default: { get: vi.fn() } }));
vi.mock('../../AnalyticsDashboard/InsightsWidget', () => ({ default: () => null }));
vi.mock('../components/ReportExportPanel/ReportExportPanel', () => ({ default: () => null }));
vi.mock('../ReportChart', () => ({ default: () => null }));
vi.mock('../components/ReportChart/ReportChart', () => ({ default: () => null }));

const store = configureMockStore([]);
const classId = '507f1f77bcf86cd799439011';
const studentId = '507f1f77bcf86cd799439012';
const select = value => fireEvent.change(screen.getByRole('combobox'), { target: { value } });

async function openClass(darkMode = false) {
  render(
    <Provider store={store({ theme: { darkMode } })}>
      <MemoryRouter initialEntries={['/educationportal/reports']}>
        <ReportsView />
      </MemoryRouter>
    </Provider>,
  );
  fireEvent.click(screen.getByText('Class Performance'));
  await screen.findByRole('option', { name: 'Science' });
  expect(screen.getByText('Select a Class')).toBeInTheDocument();
  select(classId);
}

beforeEach(() => {
  httpService.get.mockReset();
  httpService.get.mockResolvedValueOnce({ data: [{ _id: classId, name: 'Science' }] });
});

it('shows every reason in dark mode and opens the correct live student report', async () => {
  httpService.get.mockResolvedValueOnce({
    data: {
      students: [
        { id: studentId, name: 'Sam Lee', completionRate: 50, overdue: 1, lowestScore: 55 },
      ],
    },
  });
  httpService.get.mockResolvedValueOnce({
    data: {
      studentInfo: { id: studentId, firstName: 'Sam', lastName: 'Lee' },
      overallPerformanceSummary: {
        totalTasksAssigned: 2,
        totalTasksCompleted: 1,
        completionPercentage: 50,
      },
    },
  });
  await openClass(true);
  const link = await screen.findByRole('link', { name: 'Sam Lee' });
  expect(link).toHaveAttribute('href', `/educationportal/reports?studentId=${studentId}`);
  const list = screen.getByRole('region', { name: 'Students Who Need Support' });
  expect(within(list).getByRole('listitem')).toHaveTextContent(
    'Low completion rate (50%) · 1 overdue task · Score below 60% (55%)',
  );
  expect(screen.getByRole('region', { name: 'Class Performance' })).toHaveClass(styles.darkMode);
  expect(httpService.get).toHaveBeenCalledWith(ENDPOINTS.EDUCATOR_GROUP_PERFORMANCE(classId));
  fireEvent.click(link);
  expect(await screen.findByRole('heading', { name: 'Sam Lee' })).toBeInTheDocument();
  expect(screen.getByRole('combobox')).toHaveValue(studentId);
  expect(screen.getByText('50%')).toBeInTheDocument();
  expect(httpService.get).toHaveBeenCalledWith(ENDPOINTS.EDUCATOR_STUDENT_REPORT(studentId));
  httpService.get.mockResolvedValueOnce({ data: { students: [] } });
  fireEvent.click(screen.getByText('Class Performance'));
  expect(screen.getByRole('combobox')).toHaveValue(classId);
  expect(
    await screen.findByText('No student performance data available for this class.'),
  ).toBeInTheDocument();
});

it('opens a direct student link and rejects a report for a different student', async () => {
  httpService.get.mockReset();
  httpService.get.mockResolvedValueOnce({
    data: { studentInfo: { id: 'another-student' }, overallPerformanceSummary: {} },
  });
  render(
    <Provider store={store({ theme: { darkMode: false } })}>
      <MemoryRouter initialEntries={[`/educationportal/reports?studentId=${studentId}`]}>
        <ReportsView />
      </MemoryRouter>
    </Provider>,
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the student report.');
  expect(httpService.get).toHaveBeenCalledWith(ENDPOINTS.EDUCATOR_STUDENT_REPORT(studentId));
});

it.each([
  [[], 'No student performance data available for this class.'],
  [
    [{ id: studentId, completionRate: 90, lowestScore: 60 }],
    'No students need support at this time.',
  ],
  [null, 'Could not load class performance.'],
])('handles empty, healthy and missing data', async (students, message) => {
  httpService.get.mockResolvedValueOnce({ data: { students } });
  await openClass();
  expect(await screen.findByText(message)).toBeInTheDocument();
});

it('ignores a late response after changing classes and keeps sample navigation working', async () => {
  let resolve;
  httpService.get.mockReturnValueOnce(
    new Promise(done => {
      resolve = done;
    }),
  );
  await openClass();
  expect(screen.getByText('Loading students...')).toBeInTheDocument();
  select('1');
  await act(async () =>
    resolve({ data: { students: [{ id: studentId, name: 'Sam Lee', overdue: 1 }] } }),
  );
  expect(screen.queryByText('Sam Lee')).toBeNull();
  fireEvent.click(screen.getByRole('link', { name: 'Michael Brown' }));
  expect(screen.getByRole('combobox')).toHaveValue('3');
  expect(await screen.findByText('58%')).toBeInTheDocument();
});
