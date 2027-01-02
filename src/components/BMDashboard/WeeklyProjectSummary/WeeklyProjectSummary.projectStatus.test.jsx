import { render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import WeeklyProjectSummary from './WeeklyProjectSummary';
import {
  fetchWeeklyProjectSummaryProjectStatus,
  getWeeklyProjectSummaryProjectStatusRequestKey,
} from '../../../actions/bmdashboard/weeklyProjectSummaryActions';

const passthroughRequestKey = params => {
  const queryParams = new URLSearchParams();
  Object.entries(params || {})
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .sort(([keyA], [keyB]) => keyA.localeCompare(keyB))
    .forEach(([key, value]) => queryParams.append(key, value));

  return queryParams.toString();
};

vi.mock('../../../actions/bmdashboard/weeklyProjectSummaryActions', () => ({
  fetchWeeklyProjectSummaryProjectStatus: vi.fn(params => ({
    type: 'FETCH_WEEKLY_PROJECT_SUMMARY_PROJECT_STATUS',
    params,
  })),
  getWeeklyProjectSummaryProjectStatusRequestKey: vi.fn(params => passthroughRequestKey(params)),
}));

vi.mock('../../../actions/bmdashboard/materialsActions', () => ({
  fetchAllMaterials: vi.fn(() => ({ type: 'FETCH_ALL_MATERIALS' })),
}));

vi.mock('../../../actions/bmdashboard/projectActions', () => ({
  fetchBMProjects: vi.fn(() => ({ type: 'FETCH_BM_PROJECTS' })),
}));

vi.mock('html2canvas', () => ({ default: vi.fn() }));
vi.mock('jspdf', () => ({ jsPDF: vi.fn() }));
vi.mock('react-toastify', () => ({
  toast: {
    info: vi.fn(),
    dismiss: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('./WeeklyProjectSummaryHeader', () => ({ default: () => <div>Header</div> }));
vi.mock('./PaidLaborCost/PaidLaborCost', () => ({ default: () => <div>Paid Labor Cost</div> }));
vi.mock('../Issues/LongestOpenIssuesChart', () => ({ default: () => <div>Issues Chart</div> }));
vi.mock('./ProjectRiskProfileOverview', () => ({ default: () => <div>Risk Profile</div> }));
vi.mock('./IssuesBreakdownChart', () => ({ default: () => <div>Issues Breakdown</div> }));
vi.mock('./GroupedBarGraphInjurySeverity/InjuryCategoryBarChart', () => ({
  default: () => <div>Injury Category</div>,
}));
vi.mock('./Tools/ToolsHorizontalBarChart', () => ({ default: () => <div>Tools Chart</div> }));
vi.mock('./Financials/ExpenseBarChart', () => ({ default: () => <div>Expense Chart</div> }));
vi.mock('./Financials/CostVarianceTrendGraph', () => ({
  default: () => <div>Cost Variance</div>,
}));
vi.mock('./Financials/CostBreakDown/CostBreakDown', () => ({
  default: () => <div>Cost Breakdown</div>,
}));
vi.mock('./ExpenditureChart/FinancialsTrackingSection', () => ({
  default: () => <div>Financials Tracking</div>,
}));
vi.mock('./Financials/FinancialOverview', () => ({
  default: () => <div>Financial Overview</div>,
}));
vi.mock('../InteractiveMap/InteractiveMap', () => ({ default: () => <div>Interactive Map</div> }));
vi.mock('./Financials/LossTrackingLineCharts/LossTrackingLineChart', () => ({
  default: () => <div>Loss Tracking</div>,
}));
vi.mock('./SupplierPerformanceGraph.jsx', () => ({
  default: () => <div>Supplier Performance</div>,
}));
vi.mock('./MostFrequentKeywords/MostFrequentKeywords', () => ({
  default: () => <div>Most Frequent Keywords</div>,
}));
vi.mock('../LessonsLearnt/LessonsLearntChart', () => ({
  default: () => <div>Lessons Learnt</div>,
}));
vi.mock('./DistributionLaborHours/DistributionLaborHours', () => ({
  default: () => <div>Distribution Labor Hours</div>,
}));
vi.mock('./ActualVsPlannedCost/ActualVsPlannedCost', () => ({
  default: () => <div>Actual Vs Planned</div>,
}));
vi.mock('./MaterialConsumption/MaterialConsumption', () => ({
  MaterialConsumptionCards: () => <div>Material Consumption</div>,
}));
vi.mock('./MaterialStockOutRiskIndicator/MaterialStockOutRiskIndicator', () => ({
  default: () => <div>Material Stock-Out Risk Chart</div>,
}));
vi.mock('./Tools/ToolsStoppageHorizontalBarChart/ToolsStoppageHorizontalBarChart', () => ({
  default: () => <div>Tools Stoppage</div>,
}));
vi.mock('./ToolStatusDonutChart/ToolStatusDonutChart', () => ({
  default: () => <div>Tool Status</div>,
}));
vi.mock('../Injuries/InjurySeverityChart', () => ({
  default: () => <div>Injury Severity</div>,
}));
vi.mock('./CostPredictionChart', () => ({ default: () => <div>Cost Prediction</div> }));
vi.mock('../RentalChart/RentalChart', () => ({ default: () => <div>Rental Chart</div> }));
vi.mock('../RentalChart/ReturnedLateChart', () => ({
  default: () => <div>Returned Late Chart</div>,
}));

const mockStore = configureMockStore([]);

const currentParams = {
  startDate: '2026-09-13',
  endDate: '2026-09-19',
  projectId: 'project-1',
  comparisonStartDate: '2026-08-13',
  comparisonEndDate: '2026-08-19',
};

const currentRequestKey = passthroughRequestKey(currentParams);

const projectStatusData = {
  current: {
    metrics: {
      completedProjects: {
        value: 7,
        unit: 'count',
        comparisonType: 'PERIOD_COMPARABLE',
        percentageChange: 0.16,
      },
    },
  },
};

const createState = weeklyProjectSummaryOverrides => ({
  materials: { materialslist: [{ _id: 'material-1' }] },
  bmProjects: [{ _id: 'project-1', name: 'One Community' }],
  theme: { darkMode: false },
  weeklyProjectSummary: {
    projectFilter: 'One Community',
    dateRangeFilter: 'Sep 13, 26 - Sep 19, 26',
    comparisonPeriodFilter: 'Month Over Month',
    projectStatusData,
    projectStatusLoading: false,
    projectStatusError: null,
    projectStatusDataRequestKey: currentRequestKey,
    projectStatusErrorRequestKey: null,
    ...weeklyProjectSummaryOverrides,
  },
});

const renderWithState = state => {
  const store = mockStore(state);
  const view = render(
    <Provider store={store}>
      <MemoryRouter>
        <WeeklyProjectSummary />
      </MemoryRouter>
    </Provider>,
  );

  return { ...view, store };
};

describe('WeeklyProjectSummary Project Status request state', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders API-backed comparison text only when the data matches the current filters', () => {
    renderWithState(createState());

    expect(screen.getByText('+16% month over month')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([false, true])('renders Active Projects only once (dark mode: %s)', darkMode => {
    const state = createState();
    state.theme.darkMode = darkMode;
    state.weeklyProjectSummary.projectStatusData = {
      current: { metrics: { activeProjects: { value: 265, comparisonType: 'CURRENT_ONLY' } } },
    };
    renderWithState(state);

    expect(screen.getAllByText('Active Projects')).toHaveLength(1);
    expect(screen.getAllByText('265')).toHaveLength(1);
  });

  it('shows current-only historical values with an explanatory tooltip', () => {
    const reason = 'Current project status is shown; historical snapshots are unavailable.';
    const state = createState();
    state.weeklyProjectSummary.projectStatusData = {
      current: {
        metrics: {
          activeProjects: {
            value: 265,
            comparisonType: 'CURRENT_ONLY',
            percentageChange: null,
            unavailableReason: reason,
          },
        },
      },
    };

    renderWithState(state);

    const activeCard = screen.getByRole('region', { name: 'Active Projects' });
    expect(within(activeCard).getByText('265')).toBeInTheDocument();
    expect(within(activeCard).getByRole('button', { name: reason })).toBeInTheDocument();
  });

  it.each([0, 17, 1008])(
    'defines the duration metric and preserves the API hour value %s',
    value => {
      const state = createState();
      state.weeklyProjectSummary.projectStatusData = {
        current: {
          metrics: {
            avgProjectDuration: {
              value,
              unit: 'hrs',
              comparisonType: 'PERIOD_COMPARABLE',
              percentageChange: 0.13,
            },
          },
        },
      };
      renderWithState(state);

      const durationCard = screen.getByRole('region', {
        name: 'Avg Completed Project Duration (hours)',
      });
      const formattedValue = new Intl.NumberFormat('en-US', {
        maximumFractionDigits: 2,
      }).format(value);
      expect(within(durationCard).getByText(`${formattedValue} hrs`)).toBeInTheDocument();
      expect(
        within(durationCard).getByText(
          'Start to completion for projects completed in the selected period.',
        ),
      ).toBeInTheDocument();
      expect(within(durationCard).getByText('+13% month over month')).toBeInTheDocument();
    },
  );

  it('formats large fractional labor-hour values without overflowing the card', () => {
    const state = createState();
    state.weeklyProjectSummary.projectStatusData = {
      current: {
        metrics: {
          totalLaborHoursInvested: {
            value: 32500.083388333333,
            unit: 'hrs',
            comparisonType: 'CURRENT_ONLY',
            percentageChange: null,
            unavailableReason: 'Current total labor hours are sourced from the project records.',
          },
        },
      },
    };

    renderWithState(state);

    const laborHoursCard = screen.getByRole('region', { name: 'Total Labor Hours Invested' });
    expect(within(laborHoursCard).getByText('32,500.08 hrs')).toBeInTheDocument();
  });

  it('keeps missing duration unavailable instead of inventing 17 hours', () => {
    const state = createState();
    state.weeklyProjectSummary.projectStatusData = {
      current: {
        metrics: {
          avgProjectDuration: {
            value: null,
            unit: 'hrs',
            comparisonType: 'UNAVAILABLE',
            unavailableReason: 'No completed projects in this period.',
          },
        },
      },
    };
    renderWithState(state);

    const durationCard = screen.getByRole('region', {
      name: 'Avg Completed Project Duration (hours)',
    });
    expect(within(durationCard).getByText('N/A')).toBeInTheDocument();
    expect(
      within(durationCard).getByRole('button', { name: 'No completed projects in this period.' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('17 hrs')).not.toBeInTheDocument();
  });

  it('shows loading and suppresses stale comparison text when filters change before useEffect dispatches', () => {
    renderWithState(
      createState({
        projectStatusDataRequestKey: 'endDate=2026-08-19&startDate=2026-08-13',
      }),
    );

    expect(screen.getByRole('status')).toHaveTextContent('Loading Project Status data...');
    expect(screen.queryByText('+16% month over month')).not.toBeInTheDocument();
  });

  it('shows the latest request error and suppresses stale comparison text', () => {
    renderWithState(
      createState({
        projectStatusData: null,
        projectStatusDataRequestKey: null,
        projectStatusError: new Error('Latest request failed'),
        projectStatusErrorRequestKey: currentRequestKey,
      }),
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Latest request failed');
    expect(screen.queryByText('+16% month over month')).not.toBeInTheDocument();
  });

  it('dispatches a new Project Status request when comparison filters change rapidly', async () => {
    const { rerender } = renderWithState(createState({ comparisonPeriodFilter: 'Week Over Week' }));

    await waitFor(() =>
      expect(fetchWeeklyProjectSummaryProjectStatus).toHaveBeenCalledWith({
        startDate: '2026-09-13',
        endDate: '2026-09-19',
        projectId: 'project-1',
        comparisonStartDate: '2026-09-06',
        comparisonEndDate: '2026-09-12',
      }),
    );

    const monthState = createState({ comparisonPeriodFilter: 'Month Over Month' });
    rerender(
      <Provider store={mockStore(monthState)}>
        <MemoryRouter>
          <WeeklyProjectSummary />
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() =>
      expect(fetchWeeklyProjectSummaryProjectStatus).toHaveBeenCalledWith(currentParams),
    );
    expect(getWeeklyProjectSummaryProjectStatusRequestKey).toHaveBeenCalled();
  });
});

describe('WeeklyProjectSummary saved card preferences', () => {
  const prefsKey = 'weeklyProjectSummaryCards:guest';

  afterEach(() => localStorage.removeItem(prefsKey));

  it('shows the new Material Stock-Out Risk card for preferences saved before it existed', () => {
    localStorage.setItem(
      prefsKey,
      JSON.stringify({ visibleKeys: ['Project Status'], cardLimit: 'all' }),
    );
    renderWithState(createState());

    expect(screen.getByRole('button', { name: /Material Stock-Out Risk/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Issue Tracking/ })).not.toBeInTheDocument();
  });

  it('keeps the Material Stock-Out Risk card hidden when the user turned it off', () => {
    localStorage.setItem(
      prefsKey,
      JSON.stringify({
        visibleKeys: ['Project Status'],
        cardLimit: 'all',
        knownKeys: ['Project Status', 'Material Stock-Out Risk'],
      }),
    );
    renderWithState(createState());

    expect(
      screen.queryByRole('button', { name: /Material Stock-Out Risk/ }),
    ).not.toBeInTheDocument();
  });
});
