import { act, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { vi } from 'vitest';
import { ENDPOINTS } from '~/utils/URL';
import ReviewersRequirementChart from '../ReviewersRequirementChart';

const chartMocks = vi.hoisted(() => ({
  tooltipActive: true,
  tooltipPayload: [{ dataKey: 'exceptional', color: '#052C65', name: 'Exceptional', value: 2 }],
}));

vi.mock('recharts', async () => {
  const { cloneElement, createElement } = await vi.importActual('react');

  return {
    Bar: ({ children, dataKey, name }) =>
      createElement('div', { 'data-testid': `bar-${dataKey}`, 'aria-label': name }, children),
    BarChart: ({ children, data }) =>
      createElement(
        'div',
        {
          'data-testid': 'bar-chart',
          'data-reviewers': data.map(item => item.reviewer).join(','),
          'data-totals': data.map(item => item.total).join(','),
        },
        children,
      ),
    CartesianGrid: () => null,
    LabelList: ({ dataKey }) => createElement('span', { 'data-label-key': dataKey }),
    Legend: () => createElement('div', { 'data-testid': 'legend' }),
    ResponsiveContainer: ({ children }) => createElement('div', null, children),
    Tooltip: ({ content }) =>
      cloneElement(content, {
        active: chartMocks.tooltipActive,
        label: 'Alice',
        payload: chartMocks.tooltipPayload,
      }),
    XAxis: () => null,
    YAxis: ({ tickFormatter, width }) =>
      createElement('div', {
        'data-testid': 'y-axis',
        'data-width': width,
        'data-short-label': tickFormatter?.('Alice'),
        'data-long-label': tickFormatter?.('Reviewer With More Than 22 Characters'),
      }),
  };
});

vi.mock('axios');

const responseData = [
  {
    reviewer: 'Alice',
    counts: { Exceptional: 2, Sufficient: 1, 'Did Not Review': 1 },
  },
  {
    reviewer: 'Bob',
    counts: { Exceptional: 1 },
  },
  {
    reviewer: 'Charlie',
  },
  {
    reviewer: '',
    counts: { Exceptional: 100 },
  },
];

const renderChart = (props = {}) =>
  render(<ReviewersRequirementChart duration="lastWeek" {...props} />);

describe('ReviewersRequirementChart', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    chartMocks.tooltipActive = true;
    chartMocks.tooltipPayload = [
      { dataKey: 'exceptional', color: '#052C65', name: 'Exceptional', value: 2 },
    ];
    window.localStorage.clear();
    window.localStorage.setItem('token', 'test-token');
    window.innerWidth = 500;
  });

  it('shows a loading state while review data is pending', async () => {
    axios.get.mockReturnValue(new Promise(() => {}));

    renderChart();

    expect(screen.getByText('Loading review data...')).toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.GITHUB_REVIEW_SUMMARY('lastWeek'), {
      headers: {
        Authorization: 'test-token',
        'Content-Type': 'application/json',
      },
    });
  });

  it('renders an API error message and clears previous chart data', async () => {
    axios.get.mockRejectedValue(new Error('network failure'));

    renderChart();

    expect(
      await screen.findByText('Unable to load GitHub review data for the selected duration.'),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('bar-chart')).not.toBeInTheDocument();
  });

  it.each([[], { unexpected: true }])('shows the empty state for response %j', async response => {
    axios.get.mockResolvedValue({ data: response });

    renderChart();

    expect(await screen.findByText('No review data found for this duration.')).toBeInTheDocument();
  });

  it('normalizes, filters, sorts, and renders reviewer totals', async () => {
    axios.get.mockResolvedValue({ data: responseData });

    renderChart();

    const chart = await screen.findByTestId('bar-chart');
    expect(chart).toHaveAttribute('data-reviewers', 'Alice,Bob,Charlie');
    expect(chart).toHaveAttribute('data-totals', '4,1,0');
    expect(screen.getByTestId('y-axis')).toHaveAttribute('data-width', '110');
    expect(screen.getByTestId('y-axis')).toHaveAttribute('data-short-label', 'Alice');
    expect(screen.getByTestId('y-axis')).toHaveAttribute(
      'data-long-label',
      'Reviewer With More T…',
    );
    expect(screen.getByText('Alice')).toBeInTheDocument();
    expect(screen.getByText('Exceptional')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
  });

  it('updates the y-axis width on resize and cleans up the listener', async () => {
    axios.get.mockResolvedValue({ data: responseData });
    const addEventListener = vi.spyOn(window, 'addEventListener');
    const removeEventListener = vi.spyOn(window, 'removeEventListener');

    const view = renderChart();
    await screen.findByTestId('bar-chart');

    window.innerWidth = 1024;
    act(() => window.dispatchEvent(new Event('resize')));

    await waitFor(() => expect(screen.getByTestId('y-axis')).toHaveAttribute('data-width', '180'));
    expect(addEventListener).toHaveBeenCalledWith('resize', expect.any(Function));

    view.unmount();

    expect(removeEventListener).toHaveBeenCalledWith('resize', expect.any(Function));
    addEventListener.mockRestore();
    removeEventListener.mockRestore();
  });

  it.each([
    [
      'inactive',
      false,
      [{ dataKey: 'exceptional', color: '#052C65', name: 'Exceptional', value: 2 }],
    ],
    ['without payload', true, []],
  ])('does not render the tooltip when it is %s', async (_state, active, payload) => {
    chartMocks.tooltipActive = active;
    chartMocks.tooltipPayload = payload;
    axios.get.mockResolvedValue({ data: responseData });

    renderChart();

    await screen.findByTestId('bar-chart');
    expect(screen.queryByText('Exceptional')).not.toBeInTheDocument();
  });

  it('supports dark mode chart and tooltip colors', async () => {
    axios.get.mockResolvedValue({ data: responseData });

    renderChart({ darkMode: true });

    await screen.findByTestId('bar-chart');
    expect(screen.getByText('Exceptional')).toBeInTheDocument();
  });

  it('refetches when the duration changes', async () => {
    axios.get.mockResolvedValue({ data: [] });
    const { rerender } = renderChart();

    await screen.findByText('No review data found for this duration.');
    rerender(<ReviewersRequirementChart duration="lastMonth" />);

    await waitFor(() =>
      expect(axios.get).toHaveBeenLastCalledWith(ENDPOINTS.GITHUB_REVIEW_SUMMARY('lastMonth'), {
        headers: {
          Authorization: 'test-token',
          'Content-Type': 'application/json',
        },
      }),
    );
  });
});
