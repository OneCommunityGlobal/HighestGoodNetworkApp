import { vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, createStore } from 'redux';
import thunk from 'redux-thunk';
import axios from 'axios';
import reviewsInsightReducer from '../../../../reducers/prAnalytics/reviewsInsightReducer';
import { allUserTeamsReducer } from '../../../../reducers/allTeamsReducer';
import ReviewsInsight from '../ReviewsInsight';

let lastBarProps;
let lastPieProps;

vi.mock('react-chartjs-2', () => ({
  Bar: props => {
    lastBarProps = props;
    return <div data-testid="action-bar-chart" />;
  },
  Pie: props => {
    lastPieProps = props;
    return <div data-testid="quality-pie-chart" />;
  },
}));

const makeStore = (darkMode = false) =>
  createStore(
    combineReducers({
      reviewsInsights: reviewsInsightReducer,
      allTeamsData: allUserTeamsReducer,
      theme: (state = { darkMode }) => state,
    }),
    applyMiddleware(thunk),
  );

const sampleTeamsResponse = [
  {
    _id: 'Team Alpha',
    memberCount: 6,
    actionSummary: [
      { actionTaken: 'Approved', count: 4 },
      { actionTaken: 'Changes Requested', count: 2 },
      { actionTaken: 'Commented', count: 1 },
    ],
    qualityDistribution: [
      { qualityLevel: 'Not approved', count: 1 },
      { qualityLevel: 'Low Quality', count: 2 },
      { qualityLevel: 'Sufficient', count: 3 },
      { qualityLevel: 'Exceptional', count: 4 },
    ],
  },
  {
    _id: 'Team Beta',
    memberCount: 3,
    actionSummary: [{ actionTaken: 'Approved', count: 5 }],
    qualityDistribution: [{ qualityLevel: 'Exceptional', count: 5 }],
  },
];

const mockInsightsApi = (customHandler = null) => {
  axios.get.mockImplementation((url, config) => {
    if (
      String(url)
        .toLowerCase()
        .includes('teamcode')
    ) {
      return Promise.resolve({
        data: { distinctTeamCodes: ['Team Alpha', 'Team Beta', 'Team Empty'] },
      });
    }
    if (customHandler) {
      return customHandler(config?.params || {}, config?.signal);
    }
    const { teams, duration } = config?.params || {};
    if (teams === 'Team Empty') {
      return Promise.resolve({ data: { teams: [] } });
    }
    if (duration === 'lastMonth') {
      return Promise.resolve({ data: { teams: [] } });
    }
    if (teams) {
      const requested = teams.split(',');
      return Promise.resolve({
        data: { teams: sampleTeamsResponse.filter(t => requested.includes(t._id)) },
      });
    }
    return Promise.resolve({ data: { teams: sampleTeamsResponse } });
  });
};

const createAbortablePendingPromise = signal =>
  new Promise((_resolve, reject) => {
    signal?.addEventListener('abort', () => {
      const abortError = new Error('canceled');
      abortError.name = 'AbortError';
      abortError.code = 'ERR_CANCELED';
      reject(abortError);
    });
  });

describe('ReviewsInsight', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    lastBarProps = null;
    lastPieProps = null;
    mockInsightsApi();
  });

  it('filters to a specific team when selected from All Teams and keeps member count and all-category tooltips', async () => {
    render(
      <Provider store={makeStore(false)}>
        <ReviewsInsight />
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getAllByTestId('quality-pie-chart')).toHaveLength(2);
    });

    // Open react-select menu and select Team Alpha without manually removing All Teams first.
    const teamSelectInput = screen.getByLabelText('Team Code:');
    fireEvent.keyDown(teamSelectInput, { key: 'ArrowDown', code: 'ArrowDown' });
    const alphaOption = await screen.findByRole('option', { name: 'Team Alpha' });
    fireEvent.click(alphaOption);

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledWith(
        expect.stringContaining('pr-review-insights'),
        expect.objectContaining({
          params: expect.objectContaining({ duration: 'lastWeek', teams: 'Team Alpha' }),
        }),
      );
    });

    await waitFor(() => {
      expect(screen.getAllByTestId('quality-pie-chart')).toHaveLength(1);
    });

    expect(screen.getByText('Selected Teams: Team Alpha')).toBeInTheDocument();
    expect(screen.getByText(/6 members/)).toBeInTheDocument();
    expect(lastBarProps.data.labels).toEqual(['Team Alpha']);

    const { tooltip } = lastPieProps.options.plugins;
    expect(tooltip.callbacks.label({ label: 'Not Approved', raw: 1 })).toBe('Not Approved: 1');
    expect(tooltip.callbacks.label({ label: 'Low Quality', raw: 2 })).toBe('Low Quality: 2');
    expect(tooltip.callbacks.label({ label: 'Sufficient', raw: 3 })).toBe('Sufficient: 3');
    expect(tooltip.callbacks.label({ label: 'Exceptional', raw: 4 })).toBe('Exceptional: 4');
  });

  it('fetches updated insights when duration changes and supports Data View toggle', async () => {
    mockInsightsApi(params => {
      if (params.duration === 'allTime') {
        return Promise.resolve({ data: { teams: [sampleTeamsResponse[0]] } });
      }
      if (params.duration === 'lastMonth') {
        return Promise.resolve({ data: { teams: [] } });
      }
      return Promise.resolve({ data: { teams: sampleTeamsResponse } });
    });

    render(
      <Provider store={makeStore(false)}>
        <ReviewsInsight />
      </Provider>,
    );

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledWith(
        expect.stringContaining('pr-review-insights'),
        expect.anything(),
      );
      expect(screen.getAllByTestId('quality-pie-chart')).toHaveLength(2);
    });

    const durationSelect = screen.getByLabelText('Duration:');
    fireEvent.change(durationSelect, { target: { value: 'Last Month' } });

    await waitFor(() => {
      expect(
        screen.getByText(/No PR review data found for any team in Last Month/i),
      ).toBeInTheDocument();
    });
    expect(screen.getByText('No data available for Action Graph.')).toBeInTheDocument();
    expect(screen.getByText('No data available for Quality Graph.')).toBeInTheDocument();

    fireEvent.change(durationSelect, { target: { value: 'All Time' } });

    await waitFor(() => {
      expect(screen.getAllByTestId('quality-pie-chart')).toHaveLength(1);
    });

    fireEvent.click(screen.getByLabelText('Toggle data view: Percent vs Number'));
    expect(
      lastPieProps.options.plugins.tooltip.callbacks.label({ label: 'Exceptional', raw: 40 }),
    ).toBe('Exceptional: 40.0%');
  });

  it('shows clear empty states when a selected team has zero records or all teams are cleared', async () => {
    render(
      <Provider store={makeStore(true)}>
        <ReviewsInsight />
      </Provider>,
    );

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledWith(
        expect.stringContaining('pr-review-insights'),
        expect.anything(),
      );
      expect(screen.getAllByTestId('quality-pie-chart')).toHaveLength(2);
    });

    // Select a team with 0 backend insights.
    const teamSelectInput = screen.getByLabelText('Team Code:');
    fireEvent.keyDown(teamSelectInput, { key: 'ArrowDown', code: 'ArrowDown' });
    const emptyOption = await screen.findByRole('option', { name: 'Team Empty' });
    fireEvent.click(emptyOption);

    await waitFor(() => {
      expect(
        screen.getByText(/No PR review data found for the selected team\(s\) in Last Week/i),
      ).toBeInTheDocument();
    });
    expect(screen.getByText('No data available for Action Graph.')).toBeInTheDocument();
    expect(screen.getByText('No data available for Quality Graph.')).toBeInTheDocument();

    // Remove the selected team pill so no teams are selected.
    fireEvent.click(screen.getByLabelText('Remove Team Empty'));
    expect(screen.getByText('No teams selected')).toBeInTheDocument();
    expect(
      screen.getByText('Please select a team or "All Teams" to view PR review insights.'),
    ).toBeInTheDocument();
  });

  it('clears loading and renders the empty-selection prompt when all teams are cleared while a request is in-flight', async () => {
    let activeSignal;
    mockInsightsApi((_params, signal) => {
      activeSignal = signal;
      return createAbortablePendingPromise(signal);
    });

    const store = makeStore(false);
    render(
      <Provider store={store}>
        <ReviewsInsight />
      </Provider>,
    );

    expect(screen.getByText('Loading...')).toBeInTheDocument();
    expect(store.getState().reviewsInsights.loading).toBe(true);

    // Clear "All Teams" while the initial request is still pending.
    fireEvent.click(screen.getByLabelText('Remove All Teams'));

    await waitFor(() => {
      expect(activeSignal?.aborted).toBe(true);
    });
    expect(store.getState().reviewsInsights.loading).toBe(false);
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
    expect(screen.getByText('No teams selected')).toBeInTheDocument();
    expect(
      screen.getByText('Please select a team or "All Teams" to view PR review insights.'),
    ).toBeInTheDocument();
  });

  it('keeps loading active across rapid filter switches until the latest request settles', async () => {
    let firstSignal;
    let resolveSecond;

    mockInsightsApi((params, signal) => {
      if (!params.teams) {
        firstSignal = signal;
        return createAbortablePendingPromise(signal);
      }
      return new Promise(resolve => {
        resolveSecond = resolve;
      });
    });

    const store = makeStore(false);
    render(
      <Provider store={store}>
        <ReviewsInsight />
      </Provider>,
    );

    expect(screen.getByText('Loading...')).toBeInTheDocument();

    const teamSelectInput = screen.getByLabelText('Team Code:');
    fireEvent.keyDown(teamSelectInput, { key: 'ArrowDown', code: 'ArrowDown' });
    const alphaOption = await screen.findByRole('option', { name: 'Team Alpha' });
    fireEvent.click(alphaOption);

    await waitFor(() => {
      expect(firstSignal?.aborted).toBe(true);
    });
    // Aborting the superseded request must not clear loading while the replacement request is pending.
    expect(store.getState().reviewsInsights.loading).toBe(true);
    expect(screen.getByText('Loading...')).toBeInTheDocument();

    resolveSecond({ data: { teams: [sampleTeamsResponse[0]] } });

    await waitFor(() => {
      expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
    });
    expect(screen.getAllByTestId('quality-pie-chart')).toHaveLength(1);
    expect(screen.getByText('Selected Teams: Team Alpha')).toBeInTheDocument();
  });
});
