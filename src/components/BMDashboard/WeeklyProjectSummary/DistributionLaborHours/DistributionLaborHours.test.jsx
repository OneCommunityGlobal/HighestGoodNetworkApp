import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useSelector } from 'react-redux';
import httpService from '../../../../services/httpService';
import DistributionLaborHours from './DistributionLaborHours';

vi.mock('react-redux', () => ({ useSelector: vi.fn() }));
vi.mock('../../../../services/httpService', () => ({ default: { get: vi.fn() } }));
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }) => <div>{children}</div>,
  PieChart: () => <div>Labor chart</div>,
  Pie: () => null,
  Cell: () => null,
  Tooltip: () => null,
}));

const changeDate = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

beforeEach(() => {
  vi.clearAllMocks();
  useSelector.mockImplementation(selector => selector({ theme: { darkMode: false } }));
  httpService.get.mockResolvedValue({ data: { distribution: [{ task: 'Building', hours: 10 }] } });
});

it.each([false, true])(
  'preserves reversed dates, blocks requests and restores submission (dark: %s)',
  async darkMode => {
    useSelector.mockImplementation(selector => selector({ theme: { darkMode } }));
    render(<DistributionLaborHours />);
    await screen.findByText('Labor chart');
    submit();
    await screen.findByText('Filters applied');
    changeDate('From', '2026-05-20');
    changeDate('To', '2026-05-10');
    expect(screen.getByLabelText('From')).toHaveValue('2026-05-20');
    expect(screen.getByLabelText('To')).toHaveValue('2026-05-10');
    expect(screen.getByLabelText('From')).not.toHaveAttribute('max');
    expect(screen.getByLabelText('To')).not.toHaveAttribute('min');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Invalid date range. End date cannot be earlier than Start date.',
    );
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    expect(screen.queryByText('Labor chart')).not.toBeInTheDocument();
    expect(screen.queryByText('Building: 10 hrs')).not.toBeInTheDocument();
    expect(screen.queryByText('Filters applied')).not.toBeInTheDocument();
    httpService.get.mockClear();
    submit();
    expect(httpService.get).not.toHaveBeenCalled();
    changeDate('From', '2026-05-25');
    expect(screen.getByLabelText('To')).toHaveValue('2026-05-10');
    changeDate('To', '2026-05-26');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
    submit();
    await screen.findByText('Filters applied');
    expect(httpService.get).toHaveBeenLastCalledWith(
      expect.stringContaining('?start_date=2026-05-25&end_date=2026-05-26'),
    );
  },
);

it('allows same-day and empty-date submissions with the existing query behavior', async () => {
  render(<DistributionLaborHours />);
  await screen.findByText('Labor chart');
  expect(httpService.get).toHaveBeenLastCalledWith(
    expect.stringMatching(/\/labor-hours\/distribution$/),
  );
  changeDate('From', '2026-05-20');
  changeDate('To', '2026-05-20');
  submit();
  await screen.findByText('Filters applied');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(httpService.get).toHaveBeenLastCalledWith(
    expect.stringContaining('?start_date=2026-05-20&end_date=2026-05-20'),
  );
  changeDate('To', '');
  submit();
  await screen.findByText('Filters applied');
  expect(httpService.get).toHaveBeenLastCalledWith(
    expect.stringMatching(/\/labor-hours\/distribution$/),
  );
});

it('hides empty results while invalid and restores them when a date is cleared', async () => {
  httpService.get.mockResolvedValue({ data: { distribution: [] } });
  render(<DistributionLaborHours />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled());
  changeDate('From', '2026-05-20');
  changeDate('To', '2026-05-10');
  expect(
    screen.queryByText('No labor-hour data found for the selected filters.'),
  ).not.toBeInTheDocument();
  changeDate('From', '');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(
    screen.getByText('No labor-hour data found for the selected filters.'),
  ).toBeInTheDocument();
});
