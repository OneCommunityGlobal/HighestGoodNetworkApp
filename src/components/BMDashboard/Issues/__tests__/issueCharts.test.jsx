import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { Provider } from 'react-redux';
import IssueChart from '../issueCharts';

// Render the chart's labels and counts as text so the test can read them
vi.mock('react-chartjs-2', () => ({
  // eslint-disable-next-line react/prop-types
  Bar: ({ data }) => (
    <ul data-testid="issue-chart">
      {data.labels.map((label, i) => (
        <li key={label}>{`${label}: ${data.datasets.map(ds => ds.data[i]).join(',')}`}</li>
      ))}
    </ul>
  ),
}));

vi.mock('chart.js/auto', () => ({}));

vi.mock('../../../../actions/bmdashboard/issueChartActions', () => ({
  fetchIssues: () => ({ type: 'TEST_FETCH_ISSUES' }),
}));

const renderChart = issues =>
  render(
    <Provider
      store={{
        getState: () => ({
          theme: { darkMode: false },
          bmissuechart: { loading: false, issues, error: null },
        }),
        subscribe: () => () => {},
        dispatch: vi.fn(),
      }}
    >
      <IssueChart />
    </Provider>,
  );

describe('IssueChart issue types', () => {
  it('charts exactly the five Issue Log form types with their counts', () => {
    renderChart({ Safety: { 2024: 2 }, Other: { 2024: 5 } });

    const bars = within(screen.getByTestId('issue-chart')).getAllByRole('listitem');
    expect(bars.map(bar => bar.textContent)).toEqual([
      'Safety: 2',
      'METs quality / functionality: 0',
      'Labor: 0',
      'Weather: 0',
      'Other: 5',
    ]);
  });

  it('ignores issue types the Issue Log form does not offer', () => {
    renderChart({ Safety: { 2024: 1 }, Technical1: { 2024: 3 }, Mechanical: { 2024: 4 } });

    const chart = screen.getByTestId('issue-chart');
    expect(within(chart).queryByText(/Technical1/)).not.toBeInTheDocument();
    expect(within(chart).queryByText(/Mechanical/)).not.toBeInTheDocument();
    expect(within(chart).getAllByRole('listitem')).toHaveLength(5);
  });
});
