import axios from 'axios';
import { act, screen, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import { ENDPOINTS } from '~/utils/URL';
import { userProfileMock } from '../../../__tests__/mockStates';
import { renderWithRouterMatch } from '../../../__tests__/utils';
import UserProfile from '..';

vi.mock('axios');

const mockStore = configureMockStore([thunk]);
const subjectId = userProfileMock._id;
const startDate = '2026-11-19T12:00:00Z';
const notesSummary = `${ENDPOINTS.USER_PROFILE_NOTES(subjectId)}/summary`;

function renderProfile({ self = false, role = 'Volunteer', granted = false }) {
  axios.get.mockImplementation(async url => {
    if (url === ENDPOINTS.USER_PROFILE(subjectId)) {
      return {
        data: {
          ...userProfileMock,
          totalIntangibleHrs: 0,
          startDate,
          location: { userProvided: '' },
        },
      };
    }
    if (url === ENDPOINTS.USER_PROFILE('second-profile')) return new Promise(() => {});
    if (url === notesSummary) {
      return { data: { hasNotes: false, unreadClassification: null, canEdit: !self } };
    }
    if (url === ENDPOINTS.GET_SPECIAL_WARNINGS(subjectId)) return { data: { warnings: [] } };
    return { data: [], status: 200 };
  });
  const store = mockStore({
    auth: { user: { userid: self ? subjectId : 'different-user', role, permissions: {} } },
    role: { roles: [{ roleName: role, permissions: granted ? ['seeAndEditUserNotes'] : [] }] },
    theme: { darkMode: false },
    timeOffRequests: { requests: {} },
    allProjects: { projects: [] },
    allTeams: { allTeamsData: [] },
    tasks: { taskItems: [] },
    userProfile: {},
    userProjects: [],
    allUserProfiles: { userProfiles: [] },
    blueSquareEmailAssignment: { emailAssignment: [] },
  });
  return renderWithRouterMatch(<Route path="/userprofile/:userId" component={UserProfile} />, {
    store,
    route: `/userprofile/${subjectId}`,
  });
}

beforeEach(() => vi.clearAllMocks());

test.each([
  { self: true },
  { role: 'Manager', granted: true },
  { role: 'Mentor', granted: true },
])(
  'shows the Profile Notes trigger next to the hire date for %o',
  async viewer => {
    renderProfile(viewer);
    const dateRow = await screen.findByText(/^From:.*To:/, { selector: 'p.proile-rating' });
    expect(within(dateRow).getByText('Nov 19, 2026')).toBeVisible();
    expect(
      await within(dateRow).findByRole('button', { name: 'Work-history notes' }),
    ).toBeVisible();
  },
);

test('keeps notes off an unauthorized profile view and does not request the summary', async () => {
  renderProfile({ role: 'Manager' });
  const dateRow = await screen.findByText(/^From:.*To:/, { selector: 'p.proile-rating' });
  expect(within(dateRow).getByText('Nov 19, 2026')).toBeVisible();
  expect(
    within(dateRow).queryByRole('button', { name: 'Work-history notes' }),
  ).not.toBeInTheDocument();
  expect(axios.get.mock.calls.some(([url]) => url === notesSummary)).toBe(false);
});

test('removes the previous notes trigger as soon as the profile route changes', async () => {
  const { history } = renderProfile({ role: 'Manager', granted: true });
  expect(await screen.findByRole('button', { name: 'Work-history notes' })).toBeVisible();
  act(() => {
    history.push('/userprofile/second-profile');
  });
  expect(screen.queryByRole('button', { name: 'Work-history notes' })).not.toBeInTheDocument();
});
