import React from 'react';
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore, applyMiddleware } from 'redux';
import thunk from 'redux-thunk';
import axios from 'axios';
import '@testing-library/jest-dom/extend-expect';
import WeeklySummariesReport from '../WeeklySummariesReport';
import hasPermission from '../../../utils/permissions';

// Covers the first load of the page: the default tab has to show a loading state
// while its summaries are fetched, not "No data available", and then show the data
// without the user having to switch tabs.

vi.mock('axios', () => ({
  __esModule: true,
  default: {
    defaults: { headers: { post: {} } },
    get: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
  },
}));

vi.mock('../../../utils/permissions', () => ({
  __esModule: true,
  default: vi.fn(() => () => true),
}));

vi.mock('../../../actions/badgeManagement', () => ({
  fetchAllBadges: () => () => Promise.resolve(200),
}));

vi.mock('../../../actions/timeOffRequestAction', () => ({
  getAllTimeOffRequests: () => () => Promise.resolve(),
}));

vi.mock('../../../actions/information', () => ({
  getInfoCollections: () => () => Promise.resolve([]),
}));

vi.mock('../../../actions/savedFilterActions', () => ({
  createSavedFilter: () => () => Promise.resolve(),
  deleteSavedFilter: () => () => Promise.resolve(),
  updateSavedFilter: () => () => Promise.resolve(),
  getSavedFilters: () => () => Promise.resolve(),
  updateSavedFiltersForTeamCodeChange: () => () => Promise.resolve(),
  updateSavedFiltersForIndividualTeamCodeChange: () => () => Promise.resolve(),
}));

vi.mock('../../../actions/weeklySummariesFilterAction', () => ({
  useGetWeeklySummariesFiltersQuery: () => ({ data: [], isLoading: false, refetch: vi.fn() }),
  useDeleteWeeklySummariesFilterMutation: () => [vi.fn()],
  useUpdateFiltersWithIndividualCodesChangeMutation: () => [vi.fn()],
  useUpdateFiltersWithReplacedTeamCodesMutation: () => [vi.fn()],
}));

vi.mock('../../../utils/questionnaireCompletion', () => ({
  subscribeToCompletedQuestionnaireUserIds: vi.fn(() => () => {}),
  fetchCompletedQuestionnaireUserIds: () => Promise.resolve([]),
  subscribeToCompletedQuestionnaireUserIds: () => () => {},
}));
vi.mock('../../../utils/questionnaireCompletion', async importOriginal => {
  const actual = await importOriginal();
  return {
    ...actual,
    fetchCompletedQuestionnaireUserIds: vi.fn(() => Promise.resolve(new Set())),
    subscribeToCompletedQuestionnaireUserIds: vi.fn(onChange => {
      let active = true;
      // Match the async initial notification and ignore it after cleanup.
      Promise.resolve().then(() => {
        if (active) onChange(new Set());
      });
      return () => {
        active = false;
      };
    }),
  };
});

vi.mock('../../common/SkeletonLoading', () => ({
  __esModule: true,
  default: () => <div data-testid="page-skeleton" />,
}));

vi.mock('../FormattedReport', () => ({
  __esModule: true,
  default: ({ summaries, bioCanEdit }) => (
    <ul data-testid="formatted-report" data-bio-can-edit={String(bioCanEdit)}>
      {summaries.map(s => (
        <li key={s._id}>{`${s.firstName} ${s.lastName}`}</li>
      ))}
    </ul>
  ),
}));

vi.mock('../components/CreateFilterModal', () => ({ __esModule: true, default: () => null }));
vi.mock('../components/UpdateFilterModal', () => ({ __esModule: true, default: () => null }));
vi.mock('../components/SelectFilterModal', () => ({ __esModule: true, default: () => null }));
vi.mock('../GeneratePdfReport', () => ({ __esModule: true, default: () => null }));
vi.mock('../TeamChart', () => ({ __esModule: true, default: () => null }));
vi.mock('../SelectTeamPieChart', () => ({ __esModule: true, default: () => null }));

const summary = {
  _id: 'user-1',
  firstName: 'Ada',
  lastName: 'Lovelace',
  isActive: true,
  teamCode: 'ABC123',
  role: 'Volunteer',
  totalSeconds: [0, 3600, 0, 0],
  weeklycommittedHours: 10,
  weeklycommittedHoursHistory: [],
  weeklySummaries: [],
  filterColor: [],
};

const makeStore = (role = 'Owner') =>
  createStore(
    () => ({
      auth: { user: { _id: 'owner-1', role, permissions: [] } },
      weeklySummariesReport: { summaries: [], loading: false, error: null },
      badge: { allBadgeData: [] },
      infoCollections: { infos: [] },
      savedFilters: { savedFilters: [], loading: false, error: null },
      theme: { darkMode: false },
      timeOffRequests: { requests: {} },
    }),
    applyMiddleware(thunk),
  );

const renderPage = role =>
  render(
    <Provider store={makeStore(role)}>
      <WeeklySummariesReport />
    </Provider>,
  );

describe('WeeklySummariesReport first load', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  it('shows a loading state, not "No data", while the default tab is fetched', async () => {
    let resolveReport;
    axios.get.mockImplementation(
      () =>
        new Promise(resolve => {
          resolveReport = resolve;
        }),
    );

    renderPage();

    // Wait for the mount effects to send the request; it stays pending here.
    await waitFor(() => expect(axios.get).toHaveBeenCalled());

    expect(axios.get).toHaveBeenCalledWith(
      expect.stringContaining('reports/weeklysummaries'),
      expect.objectContaining({ params: expect.objectContaining({ week: 1 }) }),
    );
    expect(screen.getByTestId('page-skeleton')).toBeInTheDocument();
    expect(screen.queryByText('No data available for this tab.')).not.toBeInTheDocument();

    await act(async () => {
      resolveReport({ status: 200, data: [summary] });
    });

    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.queryByTestId('page-skeleton')).not.toBeInTheDocument();
    expect(screen.getByTestId('Last Week')).toHaveClass('active');
  });

  it('shows the tab spinner, not the page skeleton, when switching to an unloaded tab', async () => {
    axios.get.mockResolvedValueOnce({ status: 200, data: [summary] });
    renderPage();
    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument();

    axios.get.mockImplementationOnce(() => new Promise(() => {}));
    fireEvent.click(screen.getByTestId('This Week'));

    expect(await screen.findByText('Loading data...')).toBeInTheDocument();
    expect(screen.queryByTestId('page-skeleton')).not.toBeInTheDocument();
    expect(screen.getByTestId('This Week')).toHaveClass('active');
  });

  it('shows "No data available" only after the fetch returns nothing', async () => {
    axios.get.mockResolvedValue({ status: 200, data: [] });

    renderPage();

    expect(await screen.findByText('No data available for this tab.')).toBeInTheDocument();
    expect(screen.queryByTestId('page-skeleton')).not.toBeInTheDocument();
  });
});

describe('WeeklySummariesReport Bio Status filter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  // Bio Status must narrow the list even when every team code is selected (Select All).
  // That path builds per-team chart data and used to throw on a team the filter emptied;
  // the error was swallowed, so the unfiltered list stayed on screen.
  it('narrows the list when all team codes are selected', async () => {
    const many = Array.from({ length: 52 }, (_, i) => ({
      ...summary,
      _id: `user-${i}`,
      firstName: 'Member',
      lastName: `${i}`,
      teamCode: `T${String(i).padStart(3, '0')}`,
    }));
    many[0] = {
      ...many[0],
      totalTangibleHrs: 120,
      weeklySummariesCount: 10,
      bioPosted: 'requested',
    };
    axios.get.mockResolvedValue({ status: 200, data: many });
    const { container } = renderPage();
    expect(await screen.findByText('Member 5')).toBeInTheDocument();
    // The team-code select and the toggles have no accessible names to query by.
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    const selectInput = container.querySelector('[class*="teamCodeSelect"] input');
    fireEvent.keyDown(selectInput, { key: 'ArrowDown', keyCode: 40 });
    // eslint-disable-next-line testing-library/no-node-access
    fireEvent.click((await screen.findByText('Select All')).previousSibling);
    expect(await screen.findByText('Deselect All')).toBeInTheDocument();
    const label = screen.getByText('Bio Status');
    // eslint-disable-next-line testing-library/no-node-access
    fireEvent.click(label.parentElement.querySelector('input[type="checkbox"]'));
    await waitFor(() => expect(screen.queryByText('Member 5')).not.toBeInTheDocument());
    expect(screen.getByText('Member 0')).toBeInTheDocument();
  });
});

describe('WeeklySummariesReport Bio announcement switch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  afterEach(() => {
    hasPermission.mockImplementation(() => () => true);
  });

  it.each([
    ['Toggle Request Bio', 'the switch', 'requestBio', 'true'],
    ['only Modify Important User Info', 'no switch', 'putUserProfileImportantInfo', 'false'],
  ])('with %s shows %s', async (label, shown, granted, expected) => {
    hasPermission.mockImplementation(key => () => key === granted);
    axios.get.mockResolvedValue({ status: 200, data: [summary] });
    renderPage('Volunteer');
    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument();
    // Let the permission effect finish
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    expect(screen.getByTestId('formatted-report')).toHaveAttribute('data-bio-can-edit', expected);
  });
});
