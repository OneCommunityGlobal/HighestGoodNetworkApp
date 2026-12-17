import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route } from 'react-router-dom';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import axios from 'axios';
import { jsPDF } from 'jspdf';
import { ENDPOINTS } from '~/utils/URL';
import Register from './Register';

vi.mock('jspdf', () => ({ jsPDF: vi.fn() }));

const eventId = '507f1f77bcf86cd799439011';
const user = { userid: '507f1f77bcf86cd799439012', email: 'guest@example.test' };
const openEvent = {
  _id: eventId,
  title: 'Backend workshop',
  date: '2030-04-09T00:00:00.000Z',
  startTime: '2030-04-09T15:00:00.000Z',
  endTime: '2030-04-09T17:30:00.000Z',
  location: 'Virtual',
  description: 'A real workshop description.',
  isActive: true,
  maxAttendees: 1,
  currentAttendees: 0,
  availableSeats: 1,
  isRegistered: false,
  resources: [],
};
const full = { ...openEvent, currentAttendees: 1, availableSeats: 0, waitlistEnabled: true };
const registered = {
  ...full,
  isRegistered: true,
  resources: [{ _id: 'resource-id', userID: user.userid, name: 'Saved Attendee' }],
};

const renderRegistration = (darkMode = false, id = eventId) => {
  const store = createStore((state = { theme: { darkMode }, auth: { user } }) => state);
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[`/communityportal/Activities/Register/${id}`]}>
        <Route path="/communityportal/Activities/Register/:activityId" component={Register} />
      </MemoryRouter>
    </Provider>,
  );
};

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  axios.get.mockResolvedValue({ data: openEvent });
});

test.each([false, true])(
  'loads a direct route and confirms a saved registration in dark mode %s',
  async darkMode => {
    const save = vi.fn();
    jsPDF.mockImplementation(() => ({
      save,
      setFontSize: vi.fn(),
      text: vi.fn(),
      splitTextToSize: value => value,
    }));
    axios.post.mockResolvedValueOnce({ data: registered });
    localStorage.setItem(
      `activity-${eventId}-registrants`,
      JSON.stringify([{ userId: user.userid }]),
    );
    const { unmount } = renderRegistration(darkMode);
    expect(screen.getByRole('status')).toHaveTextContent('Loading activity details');
    const register = await screen.findByRole('button', { name: 'Register', exact: true });
    expect(register).toBeEnabled();
    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.EVENT_BY_ID(eventId), expect.any(Object));
    fireEvent.click(register);

    const confirmation = await screen.findByRole('dialog', { name: 'Thank you for Registering!' });
    expect(confirmation).toHaveTextContent('Backend workshop');
    expect(confirmation).toHaveTextContent('Saved Attendee');
    expect(confirmation).toHaveTextContent('Virtual');
    expect(confirmation).toHaveTextContent('A real workshop description.');
    expect(confirmation).toHaveTextContent('April 9, 2030');
    const calendar = within(confirmation).getByRole('link', { name: 'Add to my calendar' });
    expect(new URL(calendar.href).searchParams.get('dates')).toBe(
      '20300409T150000Z/20300409T173000Z',
    );
    const email = within(confirmation).getByRole('link', { name: 'View details in Email' });
    expect(decodeURIComponent(email.href)).toContain('Saved Attendee');
    expect(email.href).toMatch(/^mailto:guest@example.test/);
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Download Ticket' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith(`event-${eventId}-ticket.pdf`));

    unmount();
    axios.get.mockResolvedValue({ data: registered });
    renderRegistration(darkMode);
    expect(await screen.findByRole('button', { name: 'Cancel Registration' })).toBeEnabled();
    expect(screen.queryByText('Registration Successful!')).toBeNull();
    axios.delete.mockResolvedValueOnce({ data: openEvent });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel Registration' }));
    expect(await screen.findByRole('button', { name: 'Register', exact: true })).toBeEnabled();
    expect(screen.getByText(/1 spots left/)).toBeInTheDocument();
  },
);

test.each([
  [400, 'Event is full', full, 'Join Waitlist'],
  [409, 'User is already registered for this event', registered, 'Cancel Registration'],
  [403, 'Secondary portal login is required', openEvent, 'Register'],
  [500, 'Failed to register for event', openEvent, 'Register'],
])(
  'reconciles a %s registration rejection without showing confirmation',
  async (status, error, fresh, action) => {
    axios.get.mockResolvedValueOnce({ data: openEvent }).mockResolvedValueOnce({ data: fresh });
    axios.post.mockRejectedValueOnce({ response: { status, data: { error } } });
    renderRegistration();
    fireEvent.click(await screen.findByRole('button', { name: 'Register', exact: true }));
    expect(await screen.findByRole('alert')).toHaveTextContent(error);
    expect(await screen.findByRole('button', { name: action, exact: true })).toBeEnabled();
    expect(screen.queryByText('Registration Successful!')).toBeNull();
  },
);

test('joins and leaves a full event waitlist and reloads its position from the API', async () => {
  const queued = { ...full, userWaitlistPosition: 2 };
  axios.get.mockResolvedValue({ data: full });
  axios.post.mockResolvedValueOnce({ data: { position: 2, event: queued } });
  const { unmount } = renderRegistration();
  fireEvent.click(await screen.findByRole('button', { name: 'Join Waitlist' }));
  expect(await screen.findByText('Waitlist position #2')).toBeInTheDocument();
  expect(screen.queryByText('Registration Successful!')).toBeNull();

  unmount();
  axios.get.mockResolvedValue({ data: queued });
  axios.delete.mockResolvedValueOnce({ data: { event: full } });
  renderRegistration();
  await screen.findByText('Waitlist position #2');
  fireEvent.click(screen.getByRole('button', { name: 'Leave Waitlist' }));
  expect(await screen.findByRole('button', { name: 'Join Waitlist' })).toBeEnabled();
  expect(screen.queryByText('Waitlist position #2')).toBeNull();
});

test('reports an invalid direct route without loading mock data or offering registration', async () => {
  axios.get.mockRejectedValueOnce({
    response: { status: 400, data: { error: 'Invalid event ID' } },
  });
  renderRegistration(false, '1');
  expect(await screen.findByRole('alert')).toHaveTextContent('Invalid event ID');
  expect(screen.queryByRole('button', { name: 'Register', exact: true })).toBeNull();
});
