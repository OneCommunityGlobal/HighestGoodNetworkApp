import { fireEvent, render, screen } from '@testing-library/react';
import { useDispatch, useSelector } from 'react-redux';
import {
  fetchLongestOpenIssues,
  fetchMostExpensiveIssues,
} from '../../../actions/bmdashboard/issueChartActions';
import IssuesCharts from './LongestOpenIssuesChart';

vi.mock('react-redux', () => ({ useDispatch: vi.fn(), useSelector: vi.fn() }));
vi.mock('../../../actions/bmdashboard/issueChartActions', () => ({
  fetchLongestOpenIssues: vi.fn(params => ({ type: 'longest', params })),
  fetchMostExpensiveIssues: vi.fn(params => ({ type: 'expensive', params })),
}));
vi.mock('react-chartjs-2', () => ({ Bar: () => <div>Issue chart</div> }));
vi.mock('react-datepicker', () => ({
  default: ({ selected, onChange, placeholderText }) => (
    <input
      aria-label={placeholderText}
      value={selected ? selected.toLocaleDateString('en-CA') : ''}
      onChange={event =>
        onChange(event.target.value ? new Date(`${event.target.value}T00:00:00`) : null)
      }
    />
  ),
}));

const warning = 'Invalid date range. End date cannot be earlier than Start date.';
const dispatch = vi.fn();
const changeDate = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  vi.clearAllMocks();
  useDispatch.mockReturnValue(dispatch);
  useSelector.mockImplementation(selector =>
    selector({
      theme: { darkMode: false },
      issue: { longestOpenIssues: [{ title: 'Issue', daysOpen: 5 }], mostExpensiveIssues: [] },
    }),
  );
});

it.each([false, true])(
  'blocks both chart requests and restores corrected ranges (dark: %s)',
  darkMode => {
    useSelector.mockImplementation(selector =>
      selector({
        theme: { darkMode },
        issue: { longestOpenIssues: [{ title: 'Issue', daysOpen: 5 }], mostExpensiveIssues: [] },
      }),
    );
    render(<IssuesCharts />);
    expect(screen.getByText('Issue chart')).toBeInTheDocument();
    changeDate('Start date', '2026-05-20');
    vi.clearAllMocks();
    changeDate('End date', '2026-05-10');
    expect(screen.getByRole('alert')).toHaveTextContent(warning);
    expect(screen.queryByText('Issue chart')).not.toBeInTheDocument();
    expect(screen.queryByText('No issues found.')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Chart type'), { target: { value: 'Most Expensive' } });
    expect(dispatch).not.toHaveBeenCalled();
    expect(fetchLongestOpenIssues).not.toHaveBeenCalled();
    expect(fetchMostExpensiveIssues).not.toHaveBeenCalled();
    expect(screen.queryByText('No issues found.')).not.toBeInTheDocument();
    changeDate('End date', '2026-05-21');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(fetchMostExpensiveIssues).toHaveBeenLastCalledWith({
      projectIds: undefined,
      startDate: new Date('2026-05-20T00:00:00'),
      endDate: new Date('2026-05-21T00:00:00'),
    });
    expect(screen.getByText('No issues found.')).toBeInTheDocument();
  },
);

it('allows same-day ranges and retains empty-date filtering', () => {
  render(<IssuesCharts />);
  expect(fetchLongestOpenIssues).toHaveBeenLastCalledWith({
    projectIds: undefined,
    startDate: undefined,
    endDate: undefined,
  });
  changeDate('Start date', '2026-05-20');
  changeDate('End date', '2026-05-20');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(fetchLongestOpenIssues).toHaveBeenLastCalledWith({
    projectIds: undefined,
    startDate: new Date('2026-05-20T00:00:00'),
    endDate: new Date('2026-05-20T00:00:00'),
  });
  changeDate('Start date', '');
  expect(fetchLongestOpenIssues).toHaveBeenLastCalledWith({
    projectIds: undefined,
    startDate: undefined,
    endDate: new Date('2026-05-20T00:00:00'),
  });
  expect(screen.getByText('Issue chart')).toBeInTheDocument();
});
