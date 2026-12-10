import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { Bar, BarChart, Tooltip } from 'recharts';
import httpService from '../../../../services/httpService';
import IssuesBreakdownChart from '../IssuesBreakdownChart';

vi.mock('../../../../services/httpService', () => ({ default: { get: vi.fn() } }));

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }) => <div>{children}</div>,
  BarChart: vi.fn(({ children }) => <div data-testid="issue-chart">{children}</div>),
  Bar: vi.fn(() => null),
  Tooltip: vi.fn(() => null),
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  LabelList: () => null,
}));

const projectId = '65419e61105441587e2dec99';
const issueCounts = {
  Safety: 1,
  'METs quality / functionality': 1,
  Labor: 2,
  Weather: 1,
  Other: 1,
};

const mockStore = configureMockStore([]);
const renderChart = darkMode =>
  render(
    <Provider
      store={mockStore({ theme: { darkMode }, bmProjects: [{ _id: projectId, name: 'Fixture' }] })}
    >
      <IssuesBreakdownChart />
    </Provider>,
  );

describe('IssuesBreakdownChart', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    httpService.get.mockResolvedValue({
      data: [{ projectId, projectName: 'Fixture', ...issueCounts }],
    });
  });

  it.each([false, true])(
    'uses Issue Log labels, counts and filters with darkMode=%s',
    async darkMode => {
      renderChart(darkMode);
      expect(await screen.findByTestId('issue-chart')).toBeInTheDocument();
      const [{ data }] = BarChart.mock.lastCall;
      const series = Bar.mock.calls.map(([{ name, dataKey }]) => [name, data[0][dataKey]]);
      expect(series).toEqual(Object.entries(issueCounts));
      expect(Tooltip.mock.lastCall[0].contentStyle.backgroundColor).toBe(
        darkMode ? '#1b2a41' : '#ffffff',
      );

      Object.keys(issueCounts).forEach(label =>
        expect(screen.getByText(label)).toBeInTheDocument(),
      );
      fireEvent.keyDown(screen.getByRole('combobox', { name: 'Issue Type' }), { key: 'ArrowDown' });
      expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual(
        Object.keys(issueCounts),
      );

      Bar.mockClear();
      fireEvent.click(screen.getByRole('option', { name: 'METs quality / functionality' }));
      expect(Bar.mock.calls.map(([{ name }]) => name)).toEqual(['METs quality / functionality']);

      Bar.mockClear();
      fireEvent.click(screen.getByRole('button', { name: 'Reset Filters' }));
      expect(Bar.mock.calls.map(([{ name }]) => name)).toEqual(Object.keys(issueCounts));
    },
  );

  it('keeps zero counts and displays the empty state when the API returns no projects', async () => {
    httpService.get
      .mockResolvedValueOnce({ data: [{ projectId, projectName: 'Fixture', Safety: 0 }] })
      .mockResolvedValueOnce({ data: [] });
    renderChart(false);
    expect(await screen.findByTestId('issue-chart')).toBeInTheDocument();
    const [{ data }] = BarChart.mock.lastCall;
    expect(Bar.mock.calls.map(([{ dataKey }]) => data[0][dataKey])).toEqual([0, 0, 0, 0, 0]);

    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-11-22' } });
    fireEvent.change(screen.getByLabelText('End date'), { target: { value: '2026-11-26' } });
    expect(await screen.findByText('No data available')).toBeInTheDocument();
    expect(httpService.get).toHaveBeenLastCalledWith(
      expect.stringContaining('/issues/breakdown?startDate=2026-11-22&endDate=2026-11-26'),
      expect.any(Object),
    );
  });
});
