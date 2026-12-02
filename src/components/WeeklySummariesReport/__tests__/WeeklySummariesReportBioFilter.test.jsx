import React from 'react';
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore, applyMiddleware } from 'redux';
import thunk from 'redux-thunk';
import axios from 'axios';
import '@testing-library/jest-dom/extend-expect';
import WeeklySummariesReport from '../WeeklySummariesReport';

// Bio Status must narrow the list even when every team code is selected (Select All).
// That path builds per-team chart data and used to throw on a team the filter emptied;
// the error was swallowed, so the unfiltered list stayed on screen.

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
  default: () => () => true,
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
  fetchCompletedQuestionnaireUserIds: () => Promise.resolve([]),
  subscribeToCompletedQuestionnaireUserIds: onChange => {
    let active = true;
    // Match the async initial notification and ignore it after cleanup.
    Promise.resolve().then(() => {
      if (active) onChange(new Set());
    });
    return () => {
      active = false;
    };
  },
}));

vi.mock('../../common/SkeletonLoading', () => ({
  __esModule: true,
  default: () => <div data-testid="page-skeleton" />,
}));

vi.mock('../FormattedReport', () => ({
  __esModule: true,
  default: ({ summaries }) => (
    <ul data-testid="formatted-report">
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

const makeStore = () =>
  createStore(
    () => ({
      auth: { user: { _id: 'owner-1', role: 'Owner', permissions: [] } },
      weeklySummariesReport: { summaries: [], loading: false, error: null },
      badge: { allBadgeData: [] },
      infoCollections: { infos: [] },
      savedFilters: { savedFilters: [], loading: false, error: null },
      theme: { darkMode: false },
      timeOffRequests: { requests: {} },
    }),
    applyMiddleware(thunk),
  );

const renderPage = () =>
  render(
    <Provider store={makeStore()}>
      <WeeklySummariesReport />
    </Provider>,
  );

const bioReady = {
  ...summary,
  _id: 'user-2',
  firstName: 'Grace',
  lastName: 'Hopper',
  totalTangibleHrs: 120,
  weeklySummariesCount: 10,
  bioPosted: 'requested',
};

describe('WeeklySummariesReport Bio Status filter', () => {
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
