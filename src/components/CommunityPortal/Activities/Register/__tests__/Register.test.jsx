import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { vi } from 'vitest';
import { Provider } from 'react-redux';
import { MemoryRouter, Route } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import axios from 'axios';
import { toast } from 'react-toastify';
import { ENDPOINTS } from '../../../../../utils/URL';
import Register from '../Register';

vi.mock('axios');

vi.mock('react-toastify', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

const mockPush = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useHistory: () => ({
      push: mockPush,
    }),
  };
});

const mockStore = configureMockStore([]);

const API_ACTIVITY = {
  _id: 'evt-202',
  title: 'Community Yoga Class',
  startTime: '2026-05-10T10:00:00.000Z',
  endTime: '2026-05-10T11:30:00.000Z',
  maxAttendees: 15,
  currentAttendees: 3,
  location: 'Community Center Main Hall',
  description: 'A relaxing yoga session.',
  coverImage: 'https://example.com/yoga.jpg',
  resources: [],
};

const SECOND_ACTIVITY = {
  _id: 'evt-303',
  title: 'Evening Solar Workshop',
  date: '2026-05-11T00:00:00.000Z',
  startTime: '2026-05-11T01:00:00.000Z',
  endTime: '2026-05-11T03:00:00.000Z',
  maxAttendees: 12,
  currentAttendees: 2,
  location: 'Solar Lab',
  description: 'Hands-on microgrid demo.',
  coverImage: 'https://example.com/solar.jpg',
  resources: [],
};

const renderRegister = (
  initialState = {
    theme: { darkMode: false },
    userProfile: { _id: 'user-42', firstName: 'Alice', lastName: 'Wonderland' },
    auth: { user: { userid: 'user-42', email: 'alice@example.com' } },
  },
  initialEntry = '/communityportal/Activities/Register/evt-202',
) => {
  const store = mockStore(initialState);
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Route path="/communityportal/Activities/Register/:activityId">
          <Register />
        </Route>
      </MemoryRouter>
    </Provider>,
  );
};

describe('Register component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.localStorage.clear();
    axios.get.mockResolvedValue({ data: API_ACTIVITY });
    axios.post.mockResolvedValue({
      status: 200,
      data: {
        ...API_ACTIVITY,
        currentAttendees: 4,
        resources: [{ userID: 'user-42', name: 'Alice Wonderland' }],
      },
    });
  });

  test('renders real activity details after loading', async () => {
    renderRegister();

    expect(screen.getByText('Loading...')).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: 'Community Yoga Class' }),
      ).toBeInTheDocument();
    });

    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.EVENTS_BY_ID('evt-202'));
    expect(screen.getAllByText('A relaxing yoga session.').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: /^Register$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Attendance$/i })).toBeInTheDocument();
  });

  test('posts real registration and shows RegistrationPopup with real activity details', async () => {
    renderRegister();

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: 'Community Yoga Class' }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Register$/i }));

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        ENDPOINTS.REGISTER_FOR_EVENT('evt-202'),
        expect.objectContaining({
          userId: 'user-42',
          name: 'Alice Wonderland',
          location: 'Community Center Main Hall',
        }),
      );
      expect(screen.getByText('Thank you for Registering!')).toBeInTheDocument();
    });

    expect(screen.getAllByText('Community Yoga Class').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Alice Wonderland')).toBeInTheDocument();
    expect(screen.getAllByText('Community Center Main Hall').length).toBeGreaterThanOrEqual(2);

    fireEvent.click(screen.getByText('(Click for more details)'));
    expect(mockPush).toHaveBeenCalledWith('/communityportal/activity/evt-202/event');
  });

  test('does not open RegistrationPopup when API registration fails', async () => {
    axios.post.mockRejectedValueOnce({
      response: { status: 400, data: { error: 'Registration closed' } },
    });

    renderRegister();

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: 'Community Yoga Class' }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Register$/i }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Registration closed');
    });

    expect(screen.queryByText('Thank you for Registering!')).not.toBeInTheDocument();
  });

  test('blocks registration and shows error state when activity load fails (e.g. 503)', async () => {
    axios.get.mockRejectedValueOnce({
      response: { status: 503 },
    });

    renderRegister();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Failed to load activity details. Please try again.',
      );
    });

    expect(screen.queryByRole('button', { name: /^Register$/i })).not.toBeInTheDocument();
    expect(axios.post).not.toHaveBeenCalled();
    expect(screen.queryByText('Thank you for Registering!')).not.toBeInTheDocument();
  });

  test('disables registration when loaded activity lacks a real ID', async () => {
    axios.get.mockResolvedValueOnce({
      data: {
        title: 'Missing ID Activity',
        startTime: '2026-05-10T10:00:00.000Z',
        capacity: 10,
      },
    });

    renderRegister();

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: 'Missing ID Activity' }),
      ).toBeInTheDocument();
    });

    const unavailableBtn = screen.getByRole('button', { name: /Registration Unavailable/i });
    expect(unavailableBtn).toBeDisabled();
    expect(
      screen.getByText(
        /Registration is unavailable because real activity data could not be loaded/i,
      ),
    ).toBeInTheDocument();
  });

  test('scopes registered state to the active event ID when switching events', async () => {
    axios.get.mockImplementation(url => {
      if (url === ENDPOINTS.EVENTS_BY_ID('evt-303')) {
        return Promise.resolve({ data: SECOND_ACTIVITY });
      }
      return Promise.resolve({ data: API_ACTIVITY });
    });

    const store = mockStore({
      theme: { darkMode: false },
      userProfile: { _id: 'user-42', firstName: 'Alice', lastName: 'Wonderland' },
      auth: { user: { userid: 'user-42', email: 'alice@example.com' } },
    });

    let routerHistory;
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/communityportal/Activities/Register/evt-202']}>
          <Route
            path="/communityportal/Activities/Register/:activityId"
            render={({ history }) => {
              routerHistory = history;
              return <Register />;
            }}
          />
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: 'Community Yoga Class' }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Register$/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^Registered$/i })).toBeDisabled();
    });

    act(() => {
      routerHistory.push('/communityportal/Activities/Register/evt-303');
    });

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: 'Evening Solar Workshop' }),
      ).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: /^Register$/i })).toBeEnabled();
    expect(screen.queryByText('Thank you for Registering!')).not.toBeInTheDocument();
  });

  test('ignores stale in-flight registration response after navigating to another event', async () => {
    let resolvePendingPost;
    const pendingPostPromise = new Promise(resolve => {
      resolvePendingPost = resolve;
    });

    axios.get.mockImplementation(url => {
      if (url === ENDPOINTS.EVENTS_BY_ID('evt-303')) {
        return Promise.resolve({ data: SECOND_ACTIVITY });
      }
      return Promise.resolve({ data: API_ACTIVITY });
    });
    axios.post.mockReturnValueOnce(pendingPostPromise);

    const store = mockStore({
      theme: { darkMode: false },
      userProfile: { _id: 'user-42', firstName: 'Alice', lastName: 'Wonderland' },
      auth: { user: { userid: 'user-42', email: 'alice@example.com' } },
    });

    let routerHistory;
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/communityportal/Activities/Register/evt-202']}>
          <Route
            path="/communityportal/Activities/Register/:activityId"
            render={({ history }) => {
              routerHistory = history;
              return <Register />;
            }}
          />
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: 'Community Yoga Class' }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Register$/i }));

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        ENDPOINTS.REGISTER_FOR_EVENT('evt-202'),
        expect.any(Object),
      );
    });

    act(() => {
      routerHistory.push('/communityportal/Activities/Register/evt-303');
    });

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: 'Evening Solar Workshop' }),
      ).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: /^Register$/i })).toBeEnabled();

    await act(async () => {
      resolvePendingPost({
        status: 200,
        data: {
          ...API_ACTIVITY,
          currentAttendees: 4,
          resources: [{ userID: 'user-42', name: 'Alice Wonderland' }],
        },
      });
      await pendingPostPromise;
    });

    expect(
      screen.getByRole('heading', { level: 1, name: 'Evening Solar Workshop' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { level: 1, name: 'Community Yoga Class' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Register$/i })).toBeEnabled();
    expect(screen.queryByText('Thank you for Registering!')).not.toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });

  test('formats event date in the same resolved timezone as displayed startTime', async () => {
    axios.get.mockResolvedValueOnce({ data: SECOND_ACTIVITY });

    renderRegister(undefined, '/communityportal/Activities/Register/evt-303');

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: 'Evening Solar Workshop' }),
      ).toBeInTheDocument();
    });

    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const expectedDate = new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      timeZone: tz,
    }).format(new Date(SECOND_ACTIVITY.startTime));
    const expectedStart = new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: tz,
    }).format(new Date(SECOND_ACTIVITY.startTime));

    expect(screen.getByText(expectedDate)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(expectedStart))).toBeInTheDocument();
  });

  test('navigates to attendance page when Attendance button is clicked', async () => {
    renderRegister();

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: 'Community Yoga Class' }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Attendance$/i }));

    expect(mockPush).toHaveBeenCalledWith('/communityportal/activity/evt-202/attendance');
  });

  test('applies dark-mode class when darkMode is enabled', async () => {
    renderRegister({
      theme: { darkMode: true },
      userProfile: {},
      auth: {},
    });

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: 'Community Yoga Class' }),
      ).toBeInTheDocument();
    });

    expect(screen.getByTestId('register-page-wrapper').className).toMatch(/dark-mode/);
  });
});
