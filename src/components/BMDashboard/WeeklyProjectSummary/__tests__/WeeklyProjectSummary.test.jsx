import { act, fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import WeeklyProjectSummary from '../WeeklyProjectSummary';

vi.mock('../../../../actions/bmdashboard/materialsActions', () => ({
  fetchAllMaterials: vi.fn(() => ({
    type: 'FETCH_ALL_MATERIALS',
  })),
}));

vi.mock('../../../../actions/bmdashboard/projectActions', () => ({
  fetchBMProjects: vi.fn(() => ({
    type: 'FETCH_BM_PROJECTS',
  })),
}));

vi.mock('react-toastify', () => ({
  toast: {
    info: vi.fn(),
    update: vi.fn(),
    TYPE: { SUCCESS: 'success', ERROR: 'error' },
  },
}));

// Keep this regression test focused on WeeklyProjectSummary itself.
// The child visualizations have their own rendering/data requirements.
vi.mock('../WeeklyProjectSummaryHeader', () => ({
  default: ({ handleSaveAsPDF }) => (
    <div data-testid="weekly-project-summary-header">
      Weekly Project Summary
      <button type="button" onClick={handleSaveAsPDF}>
        Share PDF
      </button>
    </div>
  ),
}));

vi.mock('../ProjectRiskProfileOverview', () => ({
  default: () => (
    <details>
      <summary>How risk is calculated</summary>
      <p>Risk formula</p>
    </details>
  ),
}));

vi.mock('../IssuesBreakdownChart', () => ({
  default: () => <div>Issues Breakdown</div>,
}));

vi.mock('../GroupedBarGraphInjurySeverity/InjuryCategoryBarChart', () => ({
  default: () => <div>Injury Category</div>,
}));

vi.mock('../Tools/ToolsHorizontalBarChart', () => ({
  default: () => <div>Tools Chart</div>,
}));

vi.mock('../Financials/ExpenseBarChart', () => ({
  default: () => <div>Expense Chart</div>,
}));

vi.mock('../Financials/CostVarianceTrendGraph', () => ({
  default: () => <div>Cost Variance</div>,
}));

vi.mock('../Financials/CostBreakDown/CostBreakDown', () => ({
  default: () => <div>Cost Breakdown</div>,
}));

vi.mock('../ExpenditureChart/FinancialsTrackingSection', () => ({
  default: () => <div>Financial Tracking</div>,
}));

vi.mock('../Financials/FinancialOverview', () => ({
  default: () => <div>Financial Overview</div>,
}));

vi.mock('../../InteractiveMap/InteractiveMap', () => ({
  default: () => <div>Interactive Map</div>,
}));

vi.mock('../Financials/LossTrackingLineCharts/LossTrackingLineChart', () => ({
  default: () => <div>Loss Tracking</div>,
}));

vi.mock('../SupplierPerformanceGraph.jsx', () => ({
  default: () => <div>Supplier Performance</div>,
}));

vi.mock('../MostFrequentKeywords/MostFrequentKeywords', () => ({
  default: () => <div>Most Frequent Keywords</div>,
}));

vi.mock('../../LessonsLearnt/LessonsLearntChart', () => ({
  default: () => <div>Lessons Learnt</div>,
}));

vi.mock('../DistributionLaborHours/DistributionLaborHours', () => ({
  default: () => <div>Distribution Labor Hours</div>,
}));

vi.mock('../ActualVsPlannedCost/ActualVsPlannedCost', () => ({
  default: () => <div>Actual vs Planned Cost</div>,
}));

vi.mock('../MaterialConsumption/MaterialConsumption', () => ({
  MaterialConsumptionCards: () => <div>Material Consumption</div>,
}));

vi.mock('../Tools/ToolsStoppageHorizontalBarChart/ToolsStoppageHorizontalBarChart', () => ({
  default: () => <div>Tools Stoppage</div>,
}));

vi.mock('../ToolStatusDonutChart/ToolStatusDonutChart', () => ({
  default: () => <div>Tool Status</div>,
}));

vi.mock('../../Injuries/InjurySeverityChart', () => ({
  default: () => <div>Injury Severity</div>,
}));

vi.mock('../CostPredictionChart', () => ({
  default: () => <div>Cost Prediction</div>,
}));

vi.mock('../PaidLaborCost/PaidLaborCost', () => ({
  default: () => <div>Paid Labor Cost</div>,
}));

vi.mock('../../Issues/LongestOpenIssuesChart', () => ({
  default: () => <div>Issues Chart</div>,
}));

vi.mock('../../RentalChart/RentalChart', () => ({
  default: () => <div>Rental Chart</div>,
}));

vi.mock('../../RentalChart/ReturnedLateChart', () => ({
  default: () => <div>Returned Late Chart</div>,
}));

const middlewares = [thunk];
const mockStore = configureMockStore(middlewares);

describe('WeeklyProjectSummary regression tests', () => {
  let store;

  beforeEach(() => {
    store = mockStore({
      materials: {
        materialslist: [],
      },
      bmProjects: [],
      theme: {
        darkMode: false,
      },
      weeklyProjectSummary: {
        projectFilter: '',
        dateRangeFilter: '',
      },
    });
  });

  it('renders WeeklyProjectSummary without crashing', () => {
    expect(() => {
      render(
        <Provider store={store}>
          <MemoryRouter>
            <WeeklyProjectSummary />
          </MemoryRouter>
        </Provider>,
      );
    }).not.toThrow();

    expect(screen.getByTestId('weekly-project-summary-header')).toBeInTheDocument();
  });

  it('dispatches initial data-loading actions when data is empty', () => {
    render(
      <Provider store={store}>
        <MemoryRouter>
          <WeeklyProjectSummary />
        </MemoryRouter>
      </Provider>,
    );

    const actions = store.getActions();

    expect(actions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'FETCH_ALL_MATERIALS',
        }),
        expect.objectContaining({
          type: 'FETCH_BM_PROJECTS',
        }),
      ]),
    );
  });

  it('renders the "Click here for more" links pointing to their detail pages', () => {
    render(
      <Provider store={store}>
        <MemoryRouter>
          <WeeklyProjectSummary />
        </MemoryRouter>
      </Provider>,
    );

    const expected = {
      'Click here for more on Issues': '/bmdashboard/issues',
      'Click here for more on Tools Management': '/bmdashboard/tools',
      'Click here for more on Rentals Tracking': '/bmdashboard/rentalchart',
      'Click here for more on Injuries': '/bmdashboard/injurychart',
    };

    Object.entries(expected).forEach(([name, href]) => {
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', href);
    });
  });

  describe('section order and Share PDF', () => {
    const topSections = [
      'Project Status',
      'Issues Breakdown',
      'Risk profile for projects',
      'Injury Severity by Projects',
    ];
    const pdf = {
      setFontSize: vi.fn(),
      setTextColor: vi.fn(),
      text: vi.fn(),
      addPage: vi.fn(),
      addImage: vi.fn(),
      save: vi.fn(),
    };

    const renderPage = () =>
      render(
        <Provider store={store}>
          <MemoryRouter>
            <WeeklyProjectSummary />
          </MemoryRouter>
        </Provider>,
      );

    const sharePdf = async () => {
      vi.useFakeTimers();
      fireEvent.click(screen.getByRole('button', { name: 'Share PDF' }));
      await act(() => vi.advanceTimersByTimeAsync(5000));
      vi.useRealTimers();
    };

    beforeEach(() => {
      vi.clearAllMocks();
      jsPDF.mockImplementation(() => pdf);
      html2canvas.mockResolvedValue({ width: 277, height: 10 });
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() });
      vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,');
    });

    afterEach(() => {
      document.head.innerHTML = '';
    });

    it('shows the risk profile below Project Status and Issues Breakdown', () => {
      renderPage();

      const titles = screen.getAllByRole('button', { name: /∧$/ }).map(title => title.textContent);
      expect(titles.slice(0, 4)).toEqual(topSections.map(title => `${title} ∧`));
    });

    it('exports the sections to the PDF in the order of the page', async () => {
      renderPage();
      await sharePdf();

      expect(pdf.save).toHaveBeenCalledTimes(1);
      // The first two texts are the report header
      const sectionTitles = pdf.text.mock.calls.slice(2).map(([text]) => text);
      expect(sectionTitles.slice(0, 4)).toEqual(topSections);
    });

    it('leaves the text of a closed box out of the PDF', async () => {
      renderPage();
      await sharePdf();

      const [, { onclone }] = html2canvas.mock.calls[0];
      onclone(document);

      const isHidden = text => getComputedStyle(screen.getByText(text)).display === 'none';
      expect(isHidden('How risk is calculated')).toBe(false);
      expect(isHidden('Risk formula')).toBe(true);

      fireEvent.click(screen.getByText('How risk is calculated'));
      expect(isHidden('Risk formula')).toBe(false);
    });
  });
});
