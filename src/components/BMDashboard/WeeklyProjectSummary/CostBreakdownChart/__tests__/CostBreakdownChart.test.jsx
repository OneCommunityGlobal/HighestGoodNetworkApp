import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import CostBreakdownChart from '../index';
import costBreakdownService from '~/services/costBreakdownService';
import { fetchBMProjects } from '~/actions/bmdashboard/projectActions';

vi.mock('~/services/costBreakdownService', () => ({
  default: {
    getCostBreakdown: vi.fn(),
  },
}));

vi.mock('~/actions/bmdashboard/projectActions', () => ({
  fetchBMProjects: vi.fn(() => ({ type: 'FETCH_BM_PROJECTS' })),
}));

vi.mock('recharts', () => {
  const React = require('react');
  const container = ({ children }) => React.createElement('div', null, children);

  return {
    LineChart: container,
    Line: () => null,
    XAxis: () => null,
    YAxis: () => null,
    CartesianGrid: () => null,
    Tooltip: ({ content: tooltip }) =>
      React.cloneElement(tooltip, {
        active: true,
        label: 'Jan 2024',
        payload: [{ name: 'Plumbing', value: 1234, color: '#8884d8' }],
      }),
    Legend: () => null,
    ResponsiveContainer: container,
  };
});

const mockStore = configureMockStore([]);
const projects = [
  { _id: 'project-1', projectName: 'First Project' },
  { _id: 'project-2', projectName: 'Second Project' },
];

const hasStrongText = expected =>
  screen.getByText(
    (_, element) =>
      element?.tagName === 'STRONG' && element.textContent.replace(/\s+/g, '') === expected,
  );

const renderChart = (projectList = projects) => {
  const store = mockStore({ bmProjects: { projects: projectList } });
  const view = render(
    <Provider store={store}>
      <CostBreakdownChart />
    </Provider>,
  );
  return { ...view, store };
};

describe('CostBreakdownChart', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('dispatches the project load and shows loading while there are no projects', () => {
    const { store } = renderChart([]);

    expect(fetchBMProjects).toHaveBeenCalledOnce();
    expect(store.getActions()).toContainEqual({ type: 'FETCH_BM_PROJECTS' });
    expect(screen.getByText('Loading projects...')).toBeInTheDocument();
  });

  it('renders sample totals and tooltip details after projects load', async () => {
    renderChart();

    expect(await screen.findByText('Cost Breakdown by Type of Expenditure')).toBeInTheDocument();
    expect(hasStrongText('$29,100')).toBeInTheDocument();
    expect(hasStrongText('$29,200')).toBeInTheDocument();
    expect(screen.getByText('Plumbing: $1,234')).toBeInTheDocument();
  });

  it('loads API data for the selected project and date range', async () => {
    costBreakdownService.getCostBreakdown.mockResolvedValue({
      data: {
        actual: [
          { month: 'Jul 2024', plumbing: 800, electrical: 500, structural: 300, mechanical: 200 },
        ],
      },
    });
    renderChart();

    await screen.findByText('Cost Breakdown by Type of Expenditure');
    fireEvent.change(screen.getByLabelText('Project'), { target: { value: 'project-2' } });
    fireEvent.change(screen.getByLabelText('From Date'), { target: { value: '2024-07-01' } });
    fireEvent.change(screen.getByLabelText('To Date'), { target: { value: '2024-07-31' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply Filters' }));

    await waitFor(() => {
      expect(costBreakdownService.getCostBreakdown).toHaveBeenCalledWith(
        'project-2',
        '2024-07-01',
        '2024-07-31',
      );
    });
    expect(await screen.findByText('$800')).toBeInTheDocument();
    expect(screen.getByText('$500')).toBeInTheDocument();
  });

  it('uses date-filtered sample data when the API request fails', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    costBreakdownService.getCostBreakdown.mockRejectedValue(new Error('Unavailable'));
    renderChart();

    await screen.findByText('Cost Breakdown by Type of Expenditure');
    fireEvent.change(screen.getByLabelText('From Date'), { target: { value: '2024-02-02' } });
    fireEvent.change(screen.getByLabelText('To Date'), { target: { value: '2024-04-30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply Filters' }));

    await waitFor(() => expect(hasStrongText('$10,300')).toBeInTheDocument());
    expect(costBreakdownService.getCostBreakdown).toHaveBeenCalledWith(
      'project-1',
      '2024-02-02',
      '2024-04-30',
    );
  });

  it('resets the project and date filters to the initial sample data', async () => {
    renderChart();

    await screen.findByText('Cost Breakdown by Type of Expenditure');
    fireEvent.change(screen.getByLabelText('Project'), { target: { value: 'project-2' } });
    fireEvent.change(screen.getByLabelText('From Date'), { target: { value: '2024-02-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));

    expect(screen.getByLabelText('Project')).toHaveValue('project-1');
    expect(screen.getByLabelText('From Date')).toHaveValue('');
    expect(screen.getByLabelText('To Date')).toHaveValue('');
    expect(hasStrongText('$29,100')).toBeInTheDocument();
  });
});
