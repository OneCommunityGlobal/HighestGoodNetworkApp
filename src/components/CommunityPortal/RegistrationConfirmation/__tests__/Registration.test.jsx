import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { Provider } from 'react-redux';
import { MemoryRouter, Switch, Route } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import axios from 'axios';
import { toast } from 'react-toastify';
import { ENDPOINTS } from '../../../../utils/URL';
import RegistrationPage from '../Registration';

vi.mock('axios');

vi.mock('react-toastify', () => ({
  toast: {
    success: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
}));

const mockStore = configureMockStore([]);

const SAMPLE_EVENTS = [
  {
    _id: 'evt-101',
    title: 'Solar Microgrid Build',
    startTime: '2026-07-10T15:00:00.000Z',
    endTime: '2026-07-10T17:00:00.000Z',
    location: 'Eco Village',
    maxAttendees: 20,
    currentAttendees: 5,
    description: 'Hands-on solar workshop.',
    resources: [],
  },
  {
    _id: 'evt-102',
    title: 'Greywater System Seminar',
    startTime: '2026-07-15T18:00:00.000Z',
    endTime: '2026-07-15T19:30:00.000Z',
    location: 'Water Lab',
    maxAttendees: 10,
    currentAttendees: 2,
    description: 'Sustainable water reuse design.',
    resources: [],
  },
];

const renderRegistrationPage = (
  initialState = {
    theme: { darkMode: false },
    userProfile: { firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com' },
    auth: { user: { userid: 'user-1', email: 'jane@example.com' } },
  },
  initialEntries = ['/communityportal/activities/registration'],
) => {
  const store = mockStore(initialState);
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={initialEntries}>
        <Route path="/communityportal/activities/registration" component={RegistrationPage} />
      </MemoryRouter>
    </Provider>,
  );
};

describe('RegistrationPage component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockResolvedValue({ data: { events: SAMPLE_EVENTS } });
    axios.post.mockResolvedValue({
      status: 200,
      data: {
        ...SAMPLE_EVENTS[0],
        currentAttendees: 6,
        resources: [{ userID: 'user-1', name: 'Jane Doe' }],
      },
    });
  });

  test('loads real activities and renders the selected activity details', async () => {
    renderRegistrationPage();

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Solar Microgrid Build' })).toBeInTheDocument();
    });

    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.EVENTS);
    expect(screen.getByText(/Eco Village/)).toBeInTheDocument();
    expect(screen.getByText(/15 spots left/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Register$/i })).toBeInTheDocument();
  });

  test('allows switching between fetched activities', async () => {
    renderRegistrationPage();

    await waitFor(() => {
      expect(screen.getByLabelText(/Select Activity/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Select Activity/i), {
      target: { value: 'evt-102' },
    });

    expect(screen.getByRole('heading', { name: 'Greywater System Seminar' })).toBeInTheDocument();
    expect(screen.getByText(/Water Lab/)).toBeInTheDocument();
  });

  test('submits real registration API request and opens popup only after success', async () => {
    renderRegistrationPage();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^Register$/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Register$/i }));

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        ENDPOINTS.REGISTER_FOR_EVENT('evt-101'),
        expect.objectContaining({
          userId: 'user-1',
          name: 'Jane Doe',
          location: 'Eco Village',
        }),
      );
      expect(screen.getByText('Thank you for Registering!')).toBeInTheDocument();
    });

    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith('Registration successful!');

    fireEvent.click(screen.getByRole('button', { name: /close registration popup/i }));
    expect(screen.queryByText('Thank you for Registering!')).not.toBeInTheDocument();
  });

  test('does not open confirmation popup if registration API fails', async () => {
    axios.post.mockRejectedValueOnce({
      response: { status: 500, data: { message: 'Server busy' } },
    });

    renderRegistrationPage();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^Register$/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Register$/i }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Server busy');
    });

    expect(screen.queryByText('Thank you for Registering!')).not.toBeInTheDocument();
  });

  test('applies darkMode class when theme.darkMode is true', async () => {
    renderRegistrationPage({
      theme: { darkMode: true },
      userProfile: {},
      auth: {},
    });

    await waitFor(() => {
      expect(screen.getByTestId('registration-page-wrapper').className).toMatch(/darkMode/);
    });
  });

  test('renders properly within router Switch before dynamic activity routes', async () => {
    const store = mockStore({
      theme: { darkMode: false },
      userProfile: { firstName: 'Jane', lastName: 'Doe' },
      auth: { user: { userid: 'user-1', email: 'jane@example.com' } },
    });

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/communityportal/activities/registration']}>
          <Switch>
            <Route
              path="/communityportal/activities/registration"
              exact
              component={RegistrationPage}
            />
            <Route
              path="/communityportal/activities/:activityid"
              exact
              render={() => <div>Tool Detail Page</div>}
            />
          </Switch>
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^Register$/i })).toBeInTheDocument();
    });
    expect(screen.queryByText('Tool Detail Page')).not.toBeInTheDocument();
  });
});
