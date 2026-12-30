import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore, applyMiddleware, combineReducers } from 'redux';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import axios from 'axios';
import LongestOpenIssuesChart from '../LongestOpenIssuesChart';
import issueReducer from '../../../../reducers/bmdashboard/issueReducer';
import {
  fetchLongestOpenIssues,
  fetchMostExpensiveIssues,
} from '../../../../actions/bmdashboard/issueChartActions';

vi.mock('axios');

vi.mock('../../../../actions/bmdashboard/issueChartActions', async importOriginal => {
  const actual = await importOriginal();
  return {
    ...actual,
    fetchLongestOpenIssues: vi.fn(() => ({ type: 'FETCH_LONGEST_OPEN_ISSUES' })),
    fetchMostExpensiveIssues: vi.fn(() => ({ type: 'FETCH_MOST_EXPENSIVE_ISSUES' })),
  };
});

let renderedChartProps = null;

vi.mock('react-chartjs-2', () => ({
  Bar: props => {
    renderedChartProps = props;
    return (
      <div data-testid="issues-bar-chart">
        <span data-testid="chart-title">{props.options?.plugins?.title?.text}</span>
        <span data-testid="chart-labels">{(props.data?.labels || []).join(', ')}</span>
        <span data-testid="chart-values">{(props.data?.datasets?.[0]?.data || []).join(', ')}</span>
      </div>
    );
  },
}));

const mockStore = configureMockStore([thunk]);

describe('LongestOpenIssuesChart (Issue Tracking mode switch and rendering)', () => {
  const mockProjects = [
    { _id: 'proj1', name: 'Project Alpha' },
    { _id: 'proj2', name: 'Project Beta' },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    renderedChartProps = null;
  });

  it('renders default "Longest Open" view and dispatches fetchLongestOpenIssues', () => {
    const store = mockStore({
      theme: { darkMode: false },
      issue: {
        longestOpenIssues: [{ issueId: '1', title: 'Leaky Pipe', daysOpen: 45 }],
        mostExpensiveIssues: [],
        loading: false,
        error: null,
      },
    });

    render(
      <Provider store={store}>
        <LongestOpenIssuesChart bmProjects={mockProjects} />
      </Provider>,
    );

    expect(screen.getByRole('combobox', { name: 'Chart type' })).toHaveValue('Longest Open');
    expect(screen.getByTestId('chart-title')).toHaveTextContent('Top 5 Longest Open Issues');
    expect(screen.getByTestId('chart-labels')).toHaveTextContent('Leaky Pipe');
    expect(screen.getByTestId('chart-values')).toHaveTextContent('45');
    expect(fetchLongestOpenIssues).toHaveBeenCalled();
  });

  it('switches to "Most Expensive" mode, updates title to "Most Expensive Open Issues", and dispatches fetchMostExpensiveIssues', () => {
    const store = mockStore({
      theme: { darkMode: false },
      issue: {
        longestOpenIssues: [],
        mostExpensiveIssues: [
          { _id: 'issue1', issueName: 'HVAC Failure', cost: 12000 },
          { _id: 'issue2', issueName: 'Foundation Crack', cost: 25000 },
        ],
        loading: false,
        error: null,
      },
    });

    render(
      <Provider store={store}>
        <LongestOpenIssuesChart bmProjects={mockProjects} />
      </Provider>,
    );

    const typeSelect = screen.getByRole('combobox', { name: 'Chart type' });
    fireEvent.change(typeSelect, { target: { value: 'Most Expensive' } });

    expect(typeSelect).toHaveValue('Most Expensive');
    expect(fetchMostExpensiveIssues).toHaveBeenCalled();

    // Chart title should be "Most Expensive Open Issues"
    expect(screen.getByTestId('chart-title')).toHaveTextContent('Most Expensive Open Issues');

    // Most expensive issues should be sorted descending by cost: Foundation Crack (25000) then HVAC Failure (12000)
    expect(screen.getByTestId('chart-labels')).toHaveTextContent('Foundation Crack, HVAC Failure');
    expect(screen.getByTestId('chart-values')).toHaveTextContent('25000, 12000');

    // Datalabel formatter test
    const formatter = renderedChartProps?.options?.plugins?.datalabels?.formatter;
    expect(formatter(25000)).toBe('$25,000');
  });

  it('renders loading state when loading is true', () => {
    const store = mockStore({
      theme: { darkMode: false },
      issue: {
        longestOpenIssues: [],
        mostExpensiveIssues: [],
        loading: true,
        error: null,
      },
    });

    render(
      <Provider store={store}>
        <LongestOpenIssuesChart bmProjects={mockProjects} />
      </Provider>,
    );

    expect(screen.getByText('Loading issues...')).toBeInTheDocument();
  });

  it('renders error message when error occurs', () => {
    const store = mockStore({
      theme: { darkMode: false },
      issue: {
        longestOpenIssues: [],
        mostExpensiveIssues: [],
        loading: false,
        error: 'Failed to fetch issues',
      },
    });

    render(
      <Provider store={store}>
        <LongestOpenIssuesChart bmProjects={mockProjects} />
      </Provider>,
    );

    expect(screen.getByText('Failed to fetch issues')).toBeInTheDocument();
  });

  it('renders "No issues found." when issues list is empty', () => {
    const store = mockStore({
      theme: { darkMode: false },
      issue: {
        longestOpenIssues: [],
        mostExpensiveIssues: [],
        loading: false,
        error: null,
      },
    });

    render(
      <Provider store={store}>
        <LongestOpenIssuesChart bmProjects={mockProjects} />
      </Provider>,
    );

    expect(screen.getByText('No issues found.')).toBeInTheDocument();
  });

  it('unwraps real { data: [...] } longest-open API payload through action and reducer and renders chart bars', async () => {
    const actualActions = await vi.importActual(
      '../../../../actions/bmdashboard/issueChartActions',
    );
    fetchLongestOpenIssues.mockImplementationOnce(actualActions.fetchLongestOpenIssues);

    axios.get.mockResolvedValueOnce({
      data: {
        data: [
          { issueId: '1', title: 'Leaky Pipe', daysOpen: 45 },
          { issueId: '2', title: 'Electrical Fault', daysOpen: 18 },
        ],
      },
    });

    const realStore = createStore(
      combineReducers({
        theme: (state = { darkMode: false }) => state,
        issue: issueReducer,
      }),
      applyMiddleware(thunk),
    );

    render(
      <Provider store={realStore}>
        <LongestOpenIssuesChart bmProjects={mockProjects} />
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('chart-labels')).toHaveTextContent('Leaky Pipe, Electrical Fault');
      expect(screen.getByTestId('chart-values')).toHaveTextContent('45, 18');
    });
    expect(screen.queryByText('No issues found.')).not.toBeInTheDocument();
  });

  it('builds chart labels and values from supported issue fallbacks', () => {
    const store = mockStore({
      theme: { darkMode: false },
      issue: {
        longestOpenIssues: [
          {
            issueName:
              'A very long issue title that should be truncated after twenty-eight characters',
            daysOpen: '12',
          },
          { title: 'Title fallback', daysOpen: 0 },
          { issueTitle: 'Issue title fallback', daysOpen: 7 },
          { issueId: 42, daysOpen: 9 },
          { _id: 'issue-id', daysOpen: 11 },
          { daysOpen: 4 },
        ],
        mostExpensiveIssues: [],
        loading: false,
        error: null,
      },
    });

    render(
      <Provider store={store}>
        <LongestOpenIssuesChart bmProjects={mockProjects} />
      </Provider>,
    );

    expect(screen.getByTestId('chart-labels')).toHaveTextContent(
      'A very long issue title that…, Title fallback, Issue title fallback, 42, issue-id, Untitled',
    );
    expect(screen.getByTestId('chart-values')).toHaveTextContent('12, 0, 7, 9, 11, 4');
    expect(renderedChartProps.options.scales.x.ticks.callback(12)).toBe(12);
    expect(renderedChartProps.options.plugins.tooltip.callbacks.label({ parsed: { x: 12 } })).toBe(
      'Days Open: 12 days',
    );

    expect(renderedChartProps.options.plugins.tooltip.callbacks.title([{ dataIndex: 0 }])).toEqual([
      'A very long issue title that should be',
      'truncated after twenty-eight characters',
    ]);
  });

  it('uses estimated and total cost fallbacks and formats expensive issue labels', () => {
    const store = mockStore({
      theme: { darkMode: true },
      issue: {
        longestOpenIssues: [],
        mostExpensiveIssues: [
          { issueId: 'estimated', title: 'Estimated cost', estimatedCost: 1250 },
          { _id: 'total', issueTitle: 'Total cost', totalCost: 2500 },
          { issueName: 'Zero cost', cost: 0 },
        ],
        loading: false,
        error: null,
      },
    });

    render(
      <Provider store={store}>
        <LongestOpenIssuesChart bmProjects={mockProjects} />
      </Provider>,
    );

    fireEvent.change(screen.getByRole('combobox', { name: 'Chart type' }), {
      target: { value: 'Most Expensive' },
    });

    expect(renderedChartProps.options.plugins.title.color).toBe('#fff');
    expect(screen.getByTestId('chart-labels')).toHaveTextContent(
      'Total cost, Estimated cost, Zero cost',
    );
    expect(screen.getByTestId('chart-values')).toHaveTextContent('2500, 1250, 0');
    expect(renderedChartProps.options.scales.x.ticks.callback(1250)).toBe('$1,250');
    expect(renderedChartProps.options.plugins.tooltip.callbacks.label({ raw: 2500 })).toBe(
      'Cost: $2,500',
    );
  });

  it('waits for both dates before fetching and includes selected date filters', () => {
    const store = mockStore({
      theme: { darkMode: false },
      issue: {
        longestOpenIssues: [{ issueId: '1', title: 'Leaky Pipe', daysOpen: 45 }],
        mostExpensiveIssues: [],
        loading: false,
        error: null,
      },
    });

    render(
      <Provider store={store}>
        <LongestOpenIssuesChart bmProjects={mockProjects} />
      </Provider>,
    );

    fetchLongestOpenIssues.mockClear();
    fireEvent.change(screen.getByPlaceholderText('Start date'), {
      target: { value: '01/15/2025' },
    });
    expect(fetchLongestOpenIssues).not.toHaveBeenCalled();

    fireEvent.change(screen.getByPlaceholderText('End date'), {
      target: { value: '01/20/2025' },
    });

    expect(fetchLongestOpenIssues).toHaveBeenCalledWith({
      projectIds: undefined,
      startDate: '2025-01-15',
      endDate: '2025-01-20',
    });
  });

  it('passes selected project ids to the fetch action', () => {
    const store = mockStore({
      theme: { darkMode: false },
      issue: {
        longestOpenIssues: [{ issueId: '1', title: 'Leaky Pipe', daysOpen: 45 }],
        mostExpensiveIssues: [],
        loading: false,
        error: null,
      },
    });

    render(
      <Provider store={store}>
        <LongestOpenIssuesChart bmProjects={mockProjects} />
      </Provider>,
    );

    fireEvent.keyDown(screen.getByLabelText('Filter by project'), { key: 'ArrowDown' });
    fireEvent.keyDown(screen.getByLabelText('Filter by project'), { key: 'Enter' });

    expect(fetchLongestOpenIssues).toHaveBeenLastCalledWith({
      projectIds: ['proj1'],
      startDate: undefined,
      endDate: undefined,
    });
  });
});
