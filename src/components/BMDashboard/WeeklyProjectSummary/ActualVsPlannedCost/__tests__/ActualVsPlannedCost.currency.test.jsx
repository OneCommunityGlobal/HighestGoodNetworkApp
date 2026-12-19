import { render, screen, fireEvent, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import ActualVsPlannedCost from '../ActualVsPlannedCost';

vi.mock('axios');

const mockState = {
  bmProjects: [{ _id: 'building-1', name: 'Building 1' }],
  theme: { darkMode: false },
};

vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: selector => selector(mockState),
}));

vi.mock('../../../../../actions/bmdashboard/projectActions', () => ({
  fetchBMProjects: () => ({ type: 'NOOP' }),
}));

// jsdom has no layout, so stand-in chart parts print what the formatters return.
vi.mock('recharts', async () => {
  const { createContext, useContext } = await import('react');
  const ChartData = createContext([]);
  const Pass = ({ children }) => <div>{children}</div>;
  return {
    ResponsiveContainer: Pass,
    BarChart: ({ data, children }) => (
      <ChartData.Provider value={data}>
        <div>{children}</div>
      </ChartData.Provider>
    ),
    Bar: Pass,
    Cell: () => null,
    XAxis: () => null,
    CartesianGrid: () => null,
    Legend: () => null,
    YAxis: ({ tickFormatter }) => (
      <div data-testid="y-axis">
        {[0, 50000, 150000].map(tick => (
          <span key={tick}>{tickFormatter(tick)}</span>
        ))}
      </div>
    ),
    Tooltip: ({ formatter }) => {
      const data = useContext(ChartData);
      return <div data-testid="tooltip">{data.map(row => formatter(row.actualCost))}</div>;
    },
    LabelList: ({ dataKey, formatter }) => {
      const data = useContext(ChartData);
      return (
        <div data-testid={`labels-${dataKey}`}>
          {data.map(row => (
            <span key={row.category}>{formatter(row[dataKey])}</span>
          ))}
        </div>
      );
    },
  };
});

// Building 1 from the ticket: $127,636 of approved material purchases
const response = {
  data: {
    totalActualCost: 130136,
    totalPlannedCost: 150000,
    breakdown: [
      { category: 'Labor', actualCost: 2500, plannedCost: 50000 },
      { category: 'Equipment', actualCost: 0, plannedCost: 0 },
      { category: 'Materials', actualCost: 127636, plannedCost: 100000 },
    ],
  },
};

describe('ActualVsPlannedCost currency', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    axios.get.mockResolvedValue(response);
  });

  it('shows dollar amounts on the axis, bar labels, tooltip and variance cards', async () => {
    render(<ActualVsPlannedCost />);
    await screen.findByText('Variance and Budget Indicators');

    fireEvent.change(screen.getByLabelText('Category:'), { target: { value: 'Materials' } });
    await screen.findByText('Variance and Budget Indicators');

    expect(screen.getByText('All amounts in US dollars (USD)')).toBeInTheDocument();

    const yAxis = screen.getByTestId('y-axis');
    expect(within(yAxis).getByText('$0')).toBeInTheDocument();
    expect(within(yAxis).getByText('$50K')).toBeInTheDocument();
    expect(within(yAxis).getByText('$150K')).toBeInTheDocument();

    expect(within(screen.getByTestId('labels-actualCost')).getByText('$127,636')).toBeVisible();
    expect(within(screen.getByTestId('labels-plannedCost')).getByText('$100,000')).toBeVisible();
    expect(within(screen.getByTestId('tooltip')).getByText('$127,636')).toBeVisible();

    // Variance card: once more next to the bar label (and the tooltip for actual)
    expect(screen.getAllByText('$100,000')).toHaveLength(2);
    expect(screen.getAllByText('$127,636')).toHaveLength(3);
    expect(screen.getByText('+$27,636')).toBeInTheDocument();
    expect(screen.getByText('Materials Variance: +$27,636 (+27.6%)')).toBeInTheDocument();
  });

  it('puts the minus sign before the dollar sign when under budget', async () => {
    render(<ActualVsPlannedCost />);
    await screen.findByText('Variance and Budget Indicators');

    // Overall: $130,136 actual vs $150,000 planned
    expect(screen.getByText('-$19,864')).toBeInTheDocument();
    expect(screen.getByText('Total Variance: -$19,864 (-13.2%)')).toBeInTheDocument();
    expect(screen.getByText('Under Budget')).toBeInTheDocument();
  });
});
