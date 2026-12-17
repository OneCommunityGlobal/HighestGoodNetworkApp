import { Component } from 'react';
import PropTypes from 'prop-types';
import { render, screen, fireEvent, within, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import CommunityCalendar from '../CommunityCalendar';

const mockStore = configureMockStore([]);
const user = { userid: '507f1f77bcf86cd799439011', email: 'guest@example.test' };
const events = [
  {
    _id: '507f1f77bcf86cd799439012',
    title: 'Planning session',
    type: 'Meeting',
    location: 'Virtual',
    startTime: new Date(2026, 10, 13, 14).toISOString(),
    endTime: new Date(2026, 10, 13, 15).toISOString(),
    status: 'New',
    isActive: true,
    maxAttendees: 1,
    currentAttendees: 0,
    availableSeats: 1,
    isRegistered: false,
    resources: [],
    description: 'Plan the community launch.',
  },
  {
    _id: '507f1f77bcf86cd799439013',
    title: 'Workshop session',
    type: 'Workshop',
    location: 'In person',
    startTime: new Date(2026, 10, 13, 16).toISOString(),
    endTime: new Date(2026, 10, 13, 17).toISOString(),
    status: 'New',
    isActive: true,
    maxAttendees: 2,
    currentAttendees: 0,
    availableSeats: 2,
    isRegistered: false,
    resources: [],
    description: 'Practice a different activity.',
  },
];

class RenderBoundary extends Component {
  static propTypes = { children: PropTypes.node.isRequired };

  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    const { error } = this.state;
    const { children } = this.props;
    return error ? <div role="alert">{error.message}</div> : children;
  }
}

const renderCalendar = darkMode =>
  render(
    <RenderBoundary>
      <Provider store={mockStore({ theme: { darkMode }, auth: { user } })}>
        <MemoryRouter>
          <CommunityCalendar />
        </MemoryRouter>
      </Provider>
    </RenderBoundary>,
  );

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 13, 12));
  vi.clearAllMocks();
  axios.get.mockImplementation(async url => ({
    data: events.find(event => url === ENDPOINTS.EVENT_BY_ID(event._id)) || { events },
  }));
});

afterEach(() => {
  vi.useRealTimers();
});

describe.each([false, true])('Community Calendar details (dark mode: %s)', darkMode => {
  test.each(['activity summary', 'selected-day card'])(
    'opens the matching event from the %s and renders its metadata',
    async entryPoint => {
      renderCalendar(darkMode);
      await screen.findByRole('heading', { name: 'Community Calendar', level: 1 });
      let trigger;
      if (entryPoint === 'activity summary') {
        trigger = screen.getByRole('button', { name: 'View details for Planning session' });
      } else {
        const card = screen
          .getAllByRole('article')
          .find(article =>
            within(article).queryByRole('heading', { name: 'Planning session', level: 3 }),
          );
        trigger = within(card).getByRole('button', { name: 'View details', exact: true });
      }
      fireEvent.click(trigger);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      const dialog = screen.getByRole('dialog');
      expect(within(dialog).getByRole('heading', { name: 'Planning session' })).toBeInTheDocument();
      expect(dialog).toHaveTextContent('Meeting');
      expect(dialog).toHaveTextContent('Virtual');
      expect(dialog).toHaveTextContent('Plan the community launch.');
      expect(dialog).not.toHaveTextContent('Practice a different activity.');
      for (const label of ['Type:', 'Location:', 'Date:', 'Time:']) {
        expect(within(dialog).getByText(label)).toBeInTheDocument();
      }
      fireEvent.click(within(dialog).getByRole('button', { name: 'Close modal' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    },
  );

  test('opens a different event after closing the first details dialog', async () => {
    renderCalendar(darkMode);
    await screen.findByRole('button', { name: 'View details for Planning session' });
    fireEvent.click(screen.getByRole('button', { name: 'View details for Planning session' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Close modal' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'View details for Workshop session' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Workshop session' })).toBeInTheDocument();
    expect(dialog).toHaveTextContent('In person');
    expect(dialog).toHaveTextContent('Practice a different activity.');
    expect(dialog).not.toHaveTextContent('Plan the community launch.');
  });
});

test('Calendar submits for the selected event and waits for the saved registration', async () => {
  const [event] = events;
  let respond;
  axios.post.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        respond = resolve;
      }),
  );
  renderCalendar(true);
  fireEvent.click(await screen.findByRole('button', { name: 'View details for Planning session' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Register for Event' }));
  const pending = screen.getByRole('button', { name: 'Registering...' });
  expect(pending).toBeDisabled();
  fireEvent.click(pending);
  expect(axios.post).toHaveBeenCalledTimes(1);
  expect(axios.post).toHaveBeenCalledWith(ENDPOINTS.REGISTER_FOR_EVENT(event._id), {
    userId: user.userid,
  });
  expect(screen.queryByText('Registration Successful!')).toBeNull();
  await act(async () => {
    respond({
      data: {
        ...event,
        isRegistered: true,
        currentAttendees: 1,
        availableSeats: 0,
        status: 'Full',
        resources: [{ userID: user.userid, name: 'Saved Guest' }],
      },
    });
  });
  const confirmation = await screen.findByRole('dialog', { name: 'Thank you for Registering!' });
  expect(confirmation).toHaveTextContent('Saved Guest');
  expect(within(confirmation).getByRole('link', { name: 'View event details' })).toHaveAttribute(
    'href',
    `/communityportal/Activities/Register/${event._id}`,
  );
});
