import React from 'react';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import '@testing-library/jest-dom/extend-expect';
import InjuryTrendChart from '../InjuryTrendChart';

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }) => <div>{children}</div>,
  LineChart: ({ data }) => <div data-testid="trend-data">{JSON.stringify(data)}</div>,
  Line: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  LabelList: () => null,
}));

vi.mock('../../../../actions/bmdashboard/injuryActions', () => ({
  fetchInjuryProjects: vi.fn(() => ({ type: 'FETCH_PROJECTS_TEST' })),
  fetchInjuryTrend: vi.fn(() => ({ type: 'FETCH_TREND_TEST' })),
}));

const mockStore = configureMockStore([]);

const renderChart = (overrides = {}) =>
  render(
    <Provider
      store={mockStore({
        bmInjury: {
          projects: [],
          loading: false,
          error: null,
          trend: {
            months: ['2026-12'],
            serious: [1],
            medium: [2],
            low: [3],
          },
          ...overrides,
        },
        theme: { darkMode: false },
      })}
    >
      <InjuryTrendChart />
    </Provider>,
  );

describe('InjuryTrendChart', () => {
  test('renders actual API injury counts', () => {
    renderChart();

    expect(JSON.parse(screen.getByTestId('trend-data').textContent)).toEqual([
      { month: '2026-12', serious: 1, medium: 2, low: 3 },
    ]);
  });

  test('shows loading instead of stale chart data', () => {
    renderChart({ loading: true });

    expect(screen.getByText('Loading injury data...')).toBeInTheDocument();
    expect(screen.queryByTestId('trend-data')).not.toBeInTheDocument();
  });

  test('shows an error when the request fails', () => {
    renderChart({ error: 'Request failed' });

    expect(screen.getByText('Unable to load injury data.')).toBeInTheDocument();
    expect(screen.queryByTestId('trend-data')).not.toBeInTheDocument();
  });

  test('shows an empty state without generating dummy data', () => {
    renderChart({
      trend: { months: [], serious: [], medium: [], low: [] },
    });

    expect(screen.getByText('No injuries recorded for the selected filters.')).toBeInTheDocument();

    expect(screen.queryByTestId('trend-data')).not.toBeInTheDocument();
  });
});
