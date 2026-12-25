import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import TotalContributorsReport from '../TotalContributorsReport';
import useContributorsData from '../useContributorsData';

vi.mock('../useContributorsData', () => ({
  default: vi.fn(),
}));

vi.mock('../../../common/Loading', () => ({
  default: ({ darkMode }) => <div data-testid="loading">{darkMode ? 'dark' : 'light'}</div>,
}));

vi.mock('../../../UserProfile/EditableModal/EditableInfoModal', () => ({
  default: ({ areaName }) => <div data-testid={`info-${areaName}`} />,
}));

vi.mock('../TotalReportBarGraph', () => ({
  default: ({ barData, range, idSuffix }) => (
    <div data-testid={`chart-${range}${idSuffix}`}>{barData.length}</div>
  ),
}));

vi.mock('react-datepicker', () => ({
  default: ({ id, selected, onChange }) => (
    <div>
      <input aria-label={id} data-testid={id} value={selected.toISOString()} readOnly />
      {['valid', 'invalid'].map(action => {
        const dates = id.includes('start')
          ? { valid: new Date('2022-06-01'), invalid: new Date('2030-01-01') }
          : { valid: new Date('2023-06-01'), invalid: new Date('2010-01-01') };
        return (
          <button
            key={action}
            type="button"
            data-testid={`${id}-${action}`}
            onClick={() => onChange(dates[action])}
          >
            Set {action} date
          </button>
        );
      })}
    </div>
  ),
}));

const primaryData = {
  loading: false,
  contributors: [{ userId: 'one' }, { userId: 'two' }],
  totalTangibleTime: 12.345,
  showMonthly: true,
  showYearly: true,
  contributorsInMonth: [{ label: '2023-01', value: 2 }],
  contributorsInYear: [{ label: '2023', value: 2 }],
};

const comparisonData = {
  ...primaryData,
  contributors: [{ userId: 'comparison' }],
  totalTangibleTime: 8,
};

const defaultProps = {
  startDate: new Date('2023-01-01'),
  endDate: new Date('2024-01-01'),
  userProfiles: [{ _id: 'one' }],
  darkMode: false,
  userRole: 'Owner',
};

const comparisonDates = {
  start: {
    initial: new Date('2022-01-01'),
    valid: new Date('2022-06-01'),
  },
  end: {
    initial: new Date('2023-01-01'),
    valid: new Date('2023-06-01'),
  },
};

const toISOString = date => date.toISOString();

const expectDateInput = (id, date) => {
  expect(screen.getByTestId(id)).toHaveValue(toISOString(date));
};

function configureHook({ comparisonLoading = false } = {}) {
  useContributorsData.mockImplementation(({ startDate, enabled }) => {
    if (startDate.getTime() === defaultProps.startDate.getTime()) {
      return primaryData;
    }

    return enabled ? { ...comparisonData, loading: comparisonLoading } : comparisonData;
  });
}

describe('TotalContributorsReport', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    configureHook();
  });

  it('shows the loading state for the primary report', () => {
    useContributorsData.mockReturnValueOnce({ loading: true }).mockReturnValueOnce(comparisonData);

    render(<TotalContributorsReport {...defaultProps} darkMode />);

    expect(screen.getByTestId('loading')).toHaveTextContent('dark');
    expect(screen.queryByText('Contributors Report')).not.toBeInTheDocument();
  });

  it('renders the report metrics and available monthly and yearly charts', () => {
    render(<TotalContributorsReport {...defaultProps} />);

    expect(screen.getByText('Contributors Report')).toBeInTheDocument();
    expect(screen.getByTestId('info-contributorsReportInfo')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('12.35')).toBeInTheDocument();
    expect(screen.getByText('Members have contributed more than 10 Hours.')).toBeInTheDocument();
    expect(screen.getByTestId('chart-month-primary')).toHaveTextContent('1');
    expect(screen.getByTestId('chart-year-primary')).toHaveTextContent('1');
    expect(useContributorsData).toHaveBeenCalledWith({
      startDate: defaultProps.startDate,
      endDate: defaultProps.endDate,
      userProfiles: defaultProps.userProfiles,
      enabled: true,
    });
  });

  it('shows and updates the comparison period controls', () => {
    configureHook({ comparisonLoading: true });

    const view = render(<TotalContributorsReport {...defaultProps} />);
    fireEvent.click(screen.getByRole('checkbox', { name: /compare to another period/i }));

    expect(screen.getByText('Selected period')).toBeInTheDocument();
    expect(screen.queryByText('Comparison period')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('loading')).toHaveLength(1);
    expectDateInput('contributors-compare-start', comparisonDates.start.initial);
    expectDateInput('contributors-compare-end', comparisonDates.end.initial);

    fireEvent.click(screen.getByTestId('contributors-compare-start-invalid'));
    expectDateInput('contributors-compare-start', comparisonDates.start.initial);
    fireEvent.click(screen.getByTestId('contributors-compare-start-valid'));
    expectDateInput('contributors-compare-start', comparisonDates.start.valid);
    fireEvent.click(screen.getByTestId('contributors-compare-end-invalid'));
    expectDateInput('contributors-compare-end', comparisonDates.end.initial);
    fireEvent.click(screen.getByTestId('contributors-compare-end-valid'));
    expectDateInput('contributors-compare-end', comparisonDates.end.valid);

    configureHook({ comparisonLoading: false });
    view.rerender(<TotalContributorsReport {...defaultProps} />);

    expect(screen.getByText('Comparison period')).toBeInTheDocument();
    expect(screen.getByTestId('chart-month-compare')).toHaveTextContent('1');
    expect(screen.getByTestId('chart-year-compare')).toHaveTextContent('1');
    expect(screen.getAllByText('8.00')).toHaveLength(1);
  });

  it('does not show empty charts when the data flags or chart data are empty', () => {
    useContributorsData.mockReturnValue({
      ...primaryData,
      showMonthly: false,
      showYearly: false,
      contributorsInMonth: [],
      contributorsInYear: [],
    });

    render(<TotalContributorsReport {...defaultProps} />);

    expect(screen.queryByTestId('chart-month-primary')).not.toBeInTheDocument();
    expect(screen.queryByTestId('chart-year-primary')).not.toBeInTheDocument();
  });
});
