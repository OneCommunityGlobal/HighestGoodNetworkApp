import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import TotalContributorsReport from '../TotalContributorsReport';
import useContributorsData from '../useContributorsData';

vi.mock('../useContributorsData');
vi.mock('~/actions/information', () => ({
  getInfoCollections: () => () => Promise.resolve(),
}));

const mockStore = configureMockStore([thunk]);

const buildMockReportData = (totalHours, count, barPrefix) => ({
  loading: false,
  totalTangibleTime: totalHours,
  contributors: Array.from({ length: count }, (_, idx) => ({
    userId: `${barPrefix}-${idx}`,
    name: `Contributor ${idx + 1}`,
    tangibleTime: idx === 0 ? totalHours : 0,
    hours: idx === 0 ? Math.floor(totalHours) : 0,
    minutes: 0,
  })),
  showMonthly: true,
  showYearly: true,
  contributorsInMonth: [
    { label: `${barPrefix}-01`, value: 123 },
    { label: `${barPrefix}-02`, value: 106 },
    { label: `${barPrefix}-03`, value: 96 },
  ],
  contributorsInYear: [
    { label: '2024', value: 145 },
    { label: '2025', value: 92 },
  ],
});

const renderReport = (darkMode = false) => {
  const store = mockStore({
    theme: { darkMode },
    infoCollections: { infos: [], loading: false },
  });
  return render(
    <Provider store={store}>
      <TotalContributorsReport
        startDate={new Date('2024-01-01T00:00:00')}
        endDate={new Date('2025-12-31T00:00:00')}
        userProfiles={[]}
        darkMode={darkMode}
        userRole="Owner"
      />
    </Provider>,
  );
};

describe('TotalContributorsReport', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useContributorsData.mockImplementation(({ enabled }) =>
      enabled
        ? buildMockReportData(58526.37, 249, '2024')
        : buildMockReportData(0, 0, '2023'),
    );
  });

  it('renders large total tangible hours alongside descriptive copy in single-period mode', () => {
    renderReport(false);

    expect(screen.getByText('Contributors Report')).toBeInTheDocument();
    expect(screen.getByText('249')).toBeInTheDocument();
    expect(screen.getByText('58526.37')).toBeInTheDocument();
    expect(screen.getByText('Members have contributed more than 10 Hours.')).toBeInTheDocument();
    expect(screen.getByText('Hours of tangible time have been logged.')).toBeInTheDocument();
  });

  it('renders side-by-side comparison metrics and separate charts when comparison is enabled', () => {
    useContributorsData.mockImplementation(({ startDate, enabled }) => {
      if (!enabled) {
        return buildMockReportData(0, 0, 'disabled');
      }
      const startYear = startDate.getFullYear();
      if (startYear <= 2023) {
        return buildMockReportData(13880.0, 118, '2023');
      }
      return buildMockReportData(58526.37, 249, '2024');
    });

    renderReport(false);

    const compareCheckbox = screen.getByLabelText('Compare to another period');
    fireEvent.click(compareCheckbox);

    expect(screen.getByText('Selected period')).toBeInTheDocument();
    expect(screen.getByText('Comparison period')).toBeInTheDocument();
    expect(screen.getByLabelText('Compare Start Date')).toBeInTheDocument();
    expect(screen.getByLabelText('Compare End Date')).toBeInTheDocument();
    expect(screen.getByText('58526.37')).toBeInTheDocument();
    expect(screen.getByText('13880.00')).toBeInTheDocument();

    // Both selected and comparison bar graphs render cleanly without overwriting each other.
    expect(screen.getAllByRole('img', { name: 'Bar chart by month' })).toHaveLength(2);
    expect(screen.getAllByRole('img', { name: 'Bar chart by year' })).toHaveLength(2);
  });

  it('applies dark mode styling while preserving readable chart and metric text', () => {
    renderReport(true);

    expect(screen.getByText('Contributors Report')).toBeInTheDocument();
    expect(screen.getByText('58526.37')).toBeInTheDocument();

    const monthTick = screen.getByText('2024-01');
    expect(['#f8fafc', 'rgb(248, 250, 252)']).toContain(monthTick.style.fill);
  });
});
