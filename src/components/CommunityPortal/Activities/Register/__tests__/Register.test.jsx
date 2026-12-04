import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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
    useParams: () => ({
      activityId: 'evt-202',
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

const renderRegister = (
  initialState = {
    theme: { darkMode: false },
    userProfile: { firstName: 'Alice', lastName: 'Wonderland' },
    auth: { user: { userid: 'user-42', email: 'alice@example.com' } },
  },
) => {
  const store = mockStore(initialState);
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/communityportal/Activities/Register/evt-202']}>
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
    expect(screen.getByText('Community Center Main Hall')).toBeInTheDocument();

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
