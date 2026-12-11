import { render, screen, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import { toast } from 'react-toastify';
import RegistrationPopup from '../RegistrationPopup';

vi.mock('react-toastify', () => ({
  toast: {
    success: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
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

const readBlobText = blob =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });

const renderPopup = (props = {}, initialState = { theme: { darkMode: false } }) => {
  const store = mockStore(initialState);
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <RegistrationPopup {...props} />
      </MemoryRouter>
    </Provider>,
  );
};

describe('RegistrationPopup component', () => {
  const mockActivity = {
    _id: 'evt-999',
    title: 'Permaculture Design Workshop',
    date: 'Saturday, April 18th, 2026',
    time: '2:00 PM - 4:00 PM',
    startTime: '2026-04-18T19:00:00.000Z',
    endTime: '2026-04-18T21:00:00.000Z',
    location: 'Community Garden',
    description: 'Learn permaculture principles.',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    globalThis.URL.revokeObjectURL = vi.fn();
    HTMLAnchorElement.prototype.click = vi.fn();
  });

  test('renders generic TBD fallback values without 2025 sample text when props are omitted', () => {
    renderPopup();
    expect(screen.getByText('Thank you for Registering!')).toBeInTheDocument();
    expect(screen.getByText('Activity')).toBeInTheDocument();
    expect(screen.getByText('Participant')).toBeInTheDocument();
    expect(screen.getByText('Date TBD')).toBeInTheDocument();
    expect(screen.getByText('Time TBD')).toBeInTheDocument();
    expect(screen.getByText('Location TBD')).toBeInTheDocument();
    expect(screen.queryByText(/January 7th, 2025/i)).not.toBeInTheDocument();
  });

  test('renders dynamic real event and user information correctly', () => {
    renderPopup({
      activity: mockActivity,
      userName: 'Linlin Fan',
      userEmail: 'linlin@example.com',
    });

    expect(screen.getByText('Permaculture Design Workshop')).toBeInTheDocument();
    expect(screen.getByText('Linlin Fan')).toBeInTheDocument();
    expect(screen.getByText(/Saturday, April 18th, 2026/)).toBeInTheDocument();
    expect(screen.getByText(/2:00 PM - 4:00 PM/)).toBeInTheDocument();
    expect(screen.getByText(/Community Garden/)).toBeInTheDocument();
  });

  test('navigates to real event details and calls onClose when clicking details button', () => {
    const handleClose = vi.fn();
    renderPopup({
      activity: mockActivity,
      onClose: handleClose,
    });

    fireEvent.click(screen.getByText('(Click for more details)'));

    expect(mockPush).toHaveBeenCalledWith('/communityportal/activity/evt-999/event');
    expect(handleClose).toHaveBeenCalled();
  });

  test('does not navigate to an invalid route when activity id is missing', () => {
    renderPopup({ activity: { name: 'Unnamed Event' } });

    fireEvent.click(screen.getByText('(Click for more details)'));

    expect(mockPush).not.toHaveBeenCalled();
    expect(toast.info).toHaveBeenCalledWith('Event details are not available for this activity.');
  });

  test('generates .ics with valid DTSTART and DTEND from activity timestamps', async () => {
    renderPopup({
      activity: mockActivity,
    });

    fireEvent.click(screen.getByText('Add to my calendar'));

    expect(globalThis.URL.createObjectURL).toHaveBeenCalledTimes(1);
    const blob = globalThis.URL.createObjectURL.mock.calls[0][0];
    const icsText = await readBlobText(blob);

    expect(icsText).toContain('BEGIN:VCALENDAR');
    expect(icsText).toContain('DTSTART:20260418T190000Z');
    expect(icsText).toContain('DTEND:20260418T210000Z');
    expect(icsText).toContain('SUMMARY:Permaculture Design Workshop');
    expect(icsText).toContain('LOCATION:Community Garden');
    expect(toast.success).toHaveBeenCalledWith('Calendar event downloaded!');
  });

  test('defaults .ics DTEND to 1 hour after DTSTART when endTime is absent', async () => {
    renderPopup({
      activity: {
        id: '12',
        title: 'Water Conservation Talk',
        startTime: '2026-06-01T14:00:00.000Z',
        location: 'Room B',
      },
    });

    fireEvent.click(screen.getByText('Add to my calendar'));

    const blob = globalThis.URL.createObjectURL.mock.calls[0][0];
    const icsText = await readBlobText(blob);

    expect(icsText).toContain('DTSTART:20260601T140000Z');
    expect(icsText).toContain('DTEND:20260601T150000Z');
  });

  test('falls back to valid DTSTART and DTEND when activity has no valid dates', async () => {
    renderPopup({
      activity: {
        id: '13',
        title: 'TBD Event',
      },
    });

    fireEvent.click(screen.getByText('Add to my calendar'));

    const blob = globalThis.URL.createObjectURL.mock.calls[0][0];
    const icsText = await readBlobText(blob);

    expect(icsText).toMatch(/DTSTART:\d{8}T\d{6}Z/);
    expect(icsText).toMatch(/DTEND:\d{8}T\d{6}Z/);
  });

  test('shows truthful notice on "View details in Email" without claiming email was sent', () => {
    renderPopup({
      activity: mockActivity,
      userEmail: 'linlin@example.com',
    });

    fireEvent.click(screen.getByText('View details in Email'));

    expect(toast.info).toHaveBeenCalledWith(
      'Email notifications are not available yet (linlin@example.com). Please download your ticket or add this event to your calendar to save your registration details.',
    );
    expect(toast.info.mock.calls[0][0]).not.toMatch(/have been sent/i);
  });

  test('downloads ticket matching the exact real event and attendee info', async () => {
    renderPopup({
      activity: mockActivity,
      userName: 'Linlin Fan',
      userEmail: 'linlin@example.com',
    });

    fireEvent.click(screen.getByText('Download Ticket'));

    expect(globalThis.URL.createObjectURL).toHaveBeenCalledTimes(1);
    const blob = globalThis.URL.createObjectURL.mock.calls[0][0];
    const ticketText = await readBlobText(blob);

    expect(ticketText).toContain('Event: Permaculture Design Workshop');
    expect(ticketText).toContain('Attendee: Linlin Fan');
    expect(ticketText).toContain('Email: linlin@example.com');
    expect(ticketText).toContain('Date: Saturday, April 18th, 2026');
    expect(ticketText).toContain('Time: 2:00 PM - 4:00 PM');
    expect(ticketText).toContain('Location: Community Garden');
    expect(ticketText).toContain('Event ID: evt-999');
    expect(ticketText).not.toContain('January 7th, 2025');
    expect(toast.success).toHaveBeenCalledWith('Ticket downloaded successfully!');
  });

  test('calls onClose when close button is clicked', () => {
    const handleClose = vi.fn();
    renderPopup({ onClose: handleClose });

    fireEvent.click(screen.getByRole('button', { name: /close registration popup/i }));

    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  test('calls onClose when backdrop overlay is clicked', () => {
    const handleClose = vi.fn();
    renderPopup({ onClose: handleClose });

    fireEvent.click(screen.getByTestId('popup-overlay'));

    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  test('calls onClose when Escape key is pressed', () => {
    const handleClose = vi.fn();
    renderPopup({ onClose: handleClose });

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  test('applies darkMode class when theme.darkMode is true', () => {
    renderPopup({}, { theme: { darkMode: true } });
    expect(screen.getByTestId('popup-wrapper').className).toMatch(/darkMode/);
  });
});
