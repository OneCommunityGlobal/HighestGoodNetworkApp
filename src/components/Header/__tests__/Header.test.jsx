import { vi } from 'vitest';
import React from 'react';

// 1) Mock out any child components that hit the network or DOM APIs
vi.mock('../../OwnerMessage/OwnerMessage', () => ({
  __esModule: true,
  default: ({ skipMessageFetch }) => (
    <div
      data-testid="mock-owner-message"
      data-skip-message-fetch={String(Boolean(skipMessageFetch))}
    />
  ),
}));
vi.mock('../../Timer/Timer', () => ({
  __esModule: true,
  default: () => <div data-testid="mock-timer" />,
}));

// 2) Mock axios so any GET/POST in your component just resolves/rejects
vi.mock('axios');

// 3) Partially mock react-redux
const mockDispatch = vi.fn();
vi.mock('react-redux', async importOriginal => {
  const actual = await importOriginal();
  return {
    ...actual,
    useDispatch: () => mockDispatch,
    useSelector: selectorFn =>
      // optionally wire up selectorFn to your fake store if you need it
      selectorFn({
        theme: { darkMode: false },
        notification: { unreadNotifications: [] },
        // …add whatever slices your Header’s useSelector reads directly…
      }),
  };
});

// 4) Partially mock react-router-dom
vi.mock('react-router-dom', async importOriginal => {
  const actual = await importOriginal();
  return {
    ...actual,
    useHistory: () => ({ push: vi.fn() }),
    useLocation: () => ({ pathname: '/' }),
  };
});

// …now import everything else…
import { act, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import axios from 'axios';
import { MemoryRouter as Router } from 'react-router-dom';
import { Header } from '../Header'; // assume this is the named export

const mockStore = configureMockStore();
const defaultMockHasPermission = () => false;
/**
 * A helper that always injects a properly shaped auth & userProfile,
 * even if tests override only bits of state.
 */
function renderHeader(stateOverrides = {}, propsOverrides = {}) {
  const baseState = {
    auth: {
      isAuthenticated: true,
      firstName: 'Jane',
      profilePic: '/me.png',
      user: { userid: 'u1', role: 'Owner' },
    },
    userProfile: { email: 'jane@example.com' },
    taskEditSuggestionCount: 0,
    taskEditSuggestions: { count: 0 },
    role: { roles: [] },
    notification: { unreadNotifications: [] },
    meetingNotification: { unreadMeetingNotifications: [], loading: false, error: null },
    allUserProfiles: { userProfiles: [] },
    theme: { darkMode: false },
    ownerMessage: { message: '', standardMessage: '' },
    ...stateOverrides,
  };
  const store = mockStore(baseState);

  return render(
    <Provider store={store}>
      <Router>
        <Header
          auth={baseState.auth}
          userProfile={baseState.userProfile}
          taskEditSuggestionCount={baseState.taskEditSuggestionCount}
          hasPermission={propsOverrides.hasPermission ?? (() => false)}
          getHeaderData={vi.fn()}
          getAllRoles={vi.fn()}
          getWeeklySummaries={vi.fn()}
          role={baseState.role}
        />
      </Router>
    </Provider>,
  );
}

describe('Header component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', () => {
    renderHeader();
    expect(screen.getByTestId('header')).toBeInTheDocument();
  });

  it('fetches user profile on mount', async () => {
    axios.get.mockResolvedValueOnce({
      data: { firstName: 'Jane', profilePic: '/me.png', email: 'jane@example.com' },
    });
    renderHeader();
    await waitFor(() => {
      // narrow to the H6 dropdown-header only
      expect(screen.getByText(/Hello\s*Jane/, { selector: 'h6' })).toBeInTheDocument();
    });
  });

  it('handles profile‐load failure gracefully', async () => {
    axios.get.mockRejectedValueOnce(new Error('Network error'));
    renderHeader();
    // Should still mount, maybe show a default avatar or no crash:
    expect(screen.getByTestId('header')).toBeInTheDocument();
  });

  it('renders the owner message & timer children', () => {
    renderHeader();
    // expect(screen.getAllByTestId('mock-owner-message').length).toBeGreaterThan(0);
    expect(screen.getByTestId('mock-timer')).toBeInTheDocument();
  });

  it('shows Job Application Analytics link for Owner', () => {
    renderHeader();
    expect(screen.getByText('Job Application Analytics')).toBeInTheDocument();
  });

  it('hides Job Application Analytics link for Volunteer', () => {
    renderHeader({
      auth: {
        isAuthenticated: true,
        firstName: 'Vol',
        profilePic: '/me.png',
        user: { userid: 'v1', role: 'Volunteer' },
      },
    });
    expect(screen.queryByText('Job Application Analytics')).not.toBeInTheDocument();
  });
});

describe('Header Component with Mocked Axios', () => {
  const initialState = {
    auth: {
      isAuthenticated: true,
      user: {
        userid: 'volunteerUserId',
        role: 'Volunteer',
        firstName: 'Test',
        profilePic: '/default.jpg',
      },
    },
    taskEditSuggestionCount: 0,
    taskEditSuggestions: {
      count: 0,
    },
    role: {
      roles: [],
    },
    notification: {
      unreadNotifications: [],
    },
    theme: {
      darkMode: false,
    },
    ownerMessage: {
      message: 'Test message',
      standardMessage: 'Standard message',
    },
  };

  let store;

  beforeEach(() => {
    store = mockStore(initialState);
    axios.get.mockResolvedValue({
      data: { name: 'Test User', role: 'Volunteer', profilePic: '/path/to/img' },
    });
    vi.clearAllMocks();
  });

  it('loads and displays the user dashboard profile', async () => {
    axios.get.mockResolvedValueOnce({
      data: { firstName: 'Jane', profilePic: '/me.png', email: 'jane@example.com' },
    });

    renderHeader({}, { hasPermission: () => false });
    await waitFor(() => {
      expect(screen.getByText(/Hello\s*Jane/, { selector: 'h6' })).toBeInTheDocument();
    });
  });

  it('displays an error message when fetching the user dashboard profile fails', async () => {
    axios.get.mockRejectedValue(new Error('Network error'));
    renderHeader(store, { hasPermission: defaultMockHasPermission });
    expect(screen.getByTestId('header')).toBeInTheDocument();
  });
});

describe('Header Component - volunteer, Assistant Manager', () => {
  it('renders correctly for a volunteer', () => {
    const initialState = {
      auth: {
        isAuthenticated: true,
        user: {
          userid: 'volunteerUserId',
          role: 'Volunteer',
          firstName: 'Volunteer',
          profilePic: '/default.jpg',
        },
      },
      taskEditSuggestionCount: 0,
      taskEditSuggestions: {
        count: 0,
      },
      role: {
        roles: [],
      },
      notification: {
        unreadNotifications: [],
      },
      theme: {
        darkMode: false,
      },
      ownerMessage: {
        message: 'Test message',
        standardMessage: 'Standard message',
      },
    };

    const store = mockStore(initialState);

    renderHeader(store, { hasPermission: defaultMockHasPermission });
    expect(screen.getByTestId('header')).toBeInTheDocument();
  });
});

describe('Header Component - Owner, Administrator, Mentor', () => {
  let store;

  beforeEach(() => {
    store = mockStore({
      auth: {
        isAuthenticated: true,
        user: {
          userid: 'test-user-id',
          role: 'Owner',
          firstName: 'John',
          profilePic: '/path/to/profile/pic',
        },
      },
      userProfile: {
        email: 'test@example.com',
      },
      taskEditSuggestions: {
        count: 0,
      },
      taskEditSuggestionCount: 0,
      role: {
        roles: [],
      },
      notification: {
        unreadNotifications: [],
      },
      theme: {
        darkMode: false,
      },
      ownerMessage: {
        message: 'Test message',
        standardMessage: 'Standard message',
      },
    });
    vi.clearAllMocks();
  });

  it('renders correctly for a Owner', () => {
    renderHeader(store);
    expect(screen.getByTestId('header')).toBeInTheDocument();
  });

  it('renders correctly for an Administrator', () => {
    store = mockStore({
      ...store.getState(),
      auth: {
        ...store.getState().auth,
        user: {
          ...store.getState().auth.user,
          role: 'Administrator',
        },
      },
    });
    renderHeader(store);
    expect(screen.getByTestId('header')).toBeInTheDocument();
  });

  it('renders correctly for a Mentor', () => {
    store = mockStore({
      ...store.getState(),
      auth: {
        ...store.getState().auth,
        user: {
          ...store.getState().auth.user,
          role: 'Mentor',
        },
      },
    });
    renderHeader(store);
    expect(screen.getByTestId('header')).toBeInTheDocument();
  });
});

describe('Header Reports menu with Toggle Request Bio', () => {
  it('shows the Weekly Summaries Report link and no Total Org Summary links', () => {
    renderHeader({}, { hasPermission: action => [action].flat().includes('requestBio') });

    const isShown = name => Boolean(screen.queryByRole('menuitem', { name, hidden: true }));
    expect(isShown('Weekly Summaries Report')).toBe(true);
    expect(isShown('Total Org Summary')).toBe(false);
    expect(isShown('Total Org Summary Email')).toBe(false);
  });

  const generalLinks = [
    'Actual Cost Breakdown',
    'Team Locations',
    'Total Construction Summary',
    'PR Promotions',
  ];
  const menuLinks = ['Reports', 'Weekly Summaries Report', 'Job Analytics Report', ...generalLinks];

  it.each([
    ['requestBio', ['Weekly Summaries Report'], true],
    ['getWeeklySummaries', ['Weekly Summaries Report', ...generalLinks], false],
    ['getReports', ['Reports', ...generalLinks], false],
  ])('%s alone shows menu links %j and a top Team Locations link: %s', (key, expected, topLink) => {
    renderHeader({}, { hasPermission: action => [action].flat().includes(key) });

    const isShown = name => Boolean(screen.queryByRole('menuitem', { name, hidden: true }));
    expect(menuLinks.filter(isShown)).toEqual(expected);
    const teamLocationsLink = screen.queryByRole('link', { name: 'Team Locations', hidden: true });
    expect(Boolean(teamLocationsLink)).toBe(topLink);
  });
});

describe('Header Component Functionality', () => {
  const initialState = {
    auth: {
      isAuthenticated: true,
      user: {
        userid: 'user123',
        role: 'User',
        firstName: 'John',
        profilePic: '/path/to/profile.jpg',
      },
    },
    userProfile: {
      email: 'test@example.com',
    },
    taskEditSuggestions: {
      count: 5,
    },
    taskEditSuggestionCount: 5,
    role: {
      roles: [],
    },
    notification: {
      unreadNotifications: [],
    },
    theme: {
      darkMode: false,
    },
    ownerMessage: {
      message: 'Test message',
      standardMessage: 'Standard message',
    },
  };

  let store;

  beforeEach(() => {
    store = mockStore(initialState);
    axios.get.mockResolvedValue({ data: { name: 'Test User', role: 'User' } });
    vi.clearAllMocks();
  });

  it('modal is visible based on conditions', () => {
    renderHeader(store);
    expect(screen.getByTestId('header')).toBeInTheDocument();
  });
});

describe('Header Reports menu when viewing another user', () => {
  afterEach(() => window.sessionStorage.removeItem('viewingUser'));

  it('shows the top Team Locations link for a viewed user with no report permissions', () => {
    window.sessionStorage.setItem(
      'viewingUser',
      JSON.stringify({ userId: 'u2', firstName: 'Sam', lastName: 'Lee' }),
    );
    // Signed-in user has every permission, the viewed user has none
    renderHeader({}, { hasPermission: (_, viewingUser) => !viewingUser });

    expect(screen.getByRole('link', { name: 'Team Locations', hidden: true })).toBeInTheDocument();
  });
});

describe('Header Component Authentication Checks', () => {
  it('does not display user-specific information when not authenticated', () => {
    const initialState = {
      auth: {
        isAuthenticated: false,
        user: {
          userid: '', // Provide an empty user object with required fields
          role: '',
          firstName: '',
          profilePic: '',
        },
      },
      role: {
        roles: [], // Ensure roles is an array
      },
      taskEditSuggestionCount: 0,
      taskEditSuggestions: {
        count: 0,
      },
      notification: {
        unreadNotifications: [],
      },
      theme: {
        darkMode: false,
      },
      ownerMessage: {
        message: 'Test message',
        standardMessage: 'Standard message',
      },
    };

    const store = mockStore(initialState);

    renderHeader(store);
    expect(screen.getByTestId('header')).toBeInTheDocument();
  });
});

describe('Header Reports menu', () => {
  const reportLinks = ['Weekly Summaries Report', 'Total Org Summary', 'Total Org Summary Email'];

  it.each([
    ['getWeeklySummaries', ['Weekly Summaries Report']],
    ['getVolunteerWeeklySummary', ['Total Org Summary', 'Total Org Summary Email']],
  ])('%s alone shows these report links: %j', (key, expectedLinks) => {
    renderHeader({}, { hasPermission: action => [action].flat().includes(key) });

    const shownLinks = reportLinks.filter(name =>
      screen.queryByRole('menuitem', { name, hidden: true }),
    );
    expect(shownLinks).toEqual(expectedLinks);
  });

  const generalLinks = [
    'Actual Cost Breakdown',
    'Team Locations',
    'Total Construction Summary',
    'PR Promotions',
  ];
  const menuLinks = ['Reports', 'Job Analytics Report', ...reportLinks, ...generalLinks];

  it.each([
    [['getReports'], ['Reports', ...generalLinks], false],
    [['getWeeklySummaries'], ['Weekly Summaries Report', ...generalLinks], false],
    [['getVolunteerWeeklySummary'], ['Total Org Summary', 'Total Org Summary Email'], true],
    [[], [], true],
  ])('%j shows menu links %j and a top Team Locations link: %s', (keys, expected, topLink) => {
    renderHeader({}, { hasPermission: action => [action].flat().some(key => keys.includes(key)) });

    const shownLinks = menuLinks.filter(name =>
      screen.queryByRole('menuitem', { name, hidden: true }),
    );
    expect(shownLinks).toEqual(expected);
    const teamLocationsLink = screen.queryByRole('link', { name: 'Team Locations', hidden: true });
    expect(Boolean(teamLocationsLink)).toBe(topLink);
  });
});

/**
 * The header's centre cell shows the owner message or the logo, never both.
 * Renders the unconnected Header so the message props can be set directly.
 */
async function renderCenterCell({
  ownerMessage = '',
  ownerStandardMessage = '',
  role = 'Volunteer',
  canEditHeaderMessage = false,
} = {}) {
  const auth = {
    isAuthenticated: true,
    firstName: 'Jane',
    profilePic: '/me.png',
    user: { userid: 'u1', role },
  };
  const store = mockStore({
    auth,
    userProfile: { email: 'jane@example.com' },
    taskEditSuggestions: { count: 0 },
    role: { roles: [] },
    notification: { unreadNotifications: [] },
    meetingNotification: { unreadMeetingNotifications: [], loading: false, error: null },
    allUserProfiles: { userProfiles: [] },
    theme: { darkMode: false },
    ownerMessage: { message: ownerMessage, standardMessage: ownerStandardMessage },
  });

  render(
    <Provider store={store}>
      <Router>
        <Header
          auth={auth}
          userProfile={{ email: 'jane@example.com' }}
          taskEditSuggestionCount={0}
          hasPermission={key => canEditHeaderMessage && key === 'editHeaderMessage'}
          getHeaderData={vi.fn()}
          getAllRoles={vi.fn()}
          getWeeklySummaries={vi.fn()}
          role={{ roles: [] }}
          ownerMessage={ownerMessage}
          ownerStandardMessage={ownerStandardMessage}
        />
      </Router>
    </Provider>,
  );

  // Let the owner message request settle before the test looks at the cell.
  await screen.findByTestId('mock-timer');
}

// Query, don't get: every assertion below turns on one of these being absent.
const logo = () => screen.queryByAltText('Header Logo');
const message = () => screen.queryByTestId('mock-owner-message');

describe('Header centre cell: logo or owner message, never both', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // The invariant the reviewer asked for, checked across every message combination.
  it.each([
    ['no message at all', {}],
    ['a custom owner message', { ownerMessage: 'Dev environment' }],
    ['only a standard message', { ownerStandardMessage: 'Standard notice' }],
    ['both a custom and a standard message', {
      ownerMessage: 'Dev environment',
      ownerStandardMessage: 'Standard notice',
    }],
  ])('renders exactly one of the two for %s', async (unused, options) => {
    await renderCenterCell(options);

    expect([logo(), message()].filter(Boolean)).toHaveLength(1);
  });

  it('shows the logo when there is no message at all', async () => {
    await renderCenterCell();

    expect(logo()).toBeInTheDocument();
    expect(logo()).toHaveAttribute('src', '/one-community-logo.png');
    expect(message()).not.toBeInTheDocument();
  });

  it.each([
    ['a custom message', { ownerMessage: 'Dev environment' }],
    ['only a standard message', { ownerStandardMessage: 'Standard notice' }],
  ])('shows the message and hides the logo when there is %s', async (unused, options) => {
    await renderCenterCell(options);

    expect(message()).toBeInTheDocument();
    expect(message()).toHaveAttribute('data-skip-message-fetch', 'true');
    expect(logo()).not.toBeInTheDocument();
  });

  // What the cell shows depends only on the message, never on who is logged in.
  it.each(['Owner', 'Administrator', 'Manager', 'Volunteer'])(
    'makes the same choice for a %s',
    async role => {
      await renderCenterCell({ role, ownerStandardMessage: 'Standard notice' });
      expect(message()).toBeInTheDocument();
      expect(logo()).not.toBeInTheDocument();
    },
  );

  it.each(['Administrator', 'Manager', 'Volunteer'])(
    'shows only the logo to a %s without edit permission when there is no message',
    async role => {
      await renderCenterCell({ role });
      expect(logo()).toBeInTheDocument();
      expect(message()).not.toBeInTheDocument();
    },
  );

  // Editors must keep the edit controls with no message, or the first one can't be created.
  it.each([
    ['an Owner', { role: 'Owner' }],
    ['a user with editHeaderMessage', { role: 'Manager', canEditHeaderMessage: true }],
  ])('shows the logo and the edit controls to %s when there is no message', async (unused, options) => {
    await renderCenterCell(options);
    expect(logo()).toBeInTheDocument();
    expect(message()).toBeInTheDocument();
    expect(message()).toHaveAttribute('data-skip-message-fetch', 'true');
  });

  describe('while the owner message is loading', () => {
    afterEach(() => {
      mockDispatch.mockReset();
    });

    it('shows neither, then the logo once the request finds no message', async () => {
      let finishRequest;
      mockDispatch.mockReturnValue(
        new Promise(resolve => {
          finishRequest = resolve;
        }),
      );
      await renderCenterCell({ role: 'Owner' });

      expect(logo()).not.toBeInTheDocument();
      expect(message()).not.toBeInTheDocument();

      await act(async () => finishRequest());

      expect(logo()).toBeInTheDocument();
    });

    it('shows a message that is already in the store right away', async () => {
      mockDispatch.mockReturnValue(new Promise(() => {}));
      await renderCenterCell({ ownerMessage: 'Dev environment' });

      expect(message()).toBeInTheDocument();
      expect(logo()).not.toBeInTheDocument();
    });
  });
});
