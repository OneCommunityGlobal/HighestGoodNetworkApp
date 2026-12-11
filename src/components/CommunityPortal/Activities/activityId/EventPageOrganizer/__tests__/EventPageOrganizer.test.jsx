import { render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { Provider } from 'react-redux';
import { MemoryRouter, Route } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import axios from 'axios';
import { ENDPOINTS } from '../../../../../../utils/URL';
import { EventPageOrganizer } from '../EventPageOrganizer';

vi.mock('axios');
vi.mock('react-toastify', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

const mockStore = configureMockStore([]);

const REAL_EVENT = {
  _id: 'evt-202',
  title: 'Community Yoga Class',
  type: 'Workshop',
  startTime: '2026-05-10T10:00:00.000Z',
  endTime: '2026-05-10T11:30:00.000Z',
  location: 'Community Center Main Hall',
  zoomLink: 'https://example.com/yoga-room',
  organizer: 'Alice Coach',
  maxAttendees: 15,
  currentAttendees: 3,
  description: 'A relaxing real yoga session.',
  resources: [{ userID: 'u-1', name: 'Bob Builder' }],
};

const renderOrganizerPage = (
  initialState = { theme: { darkMode: false } },
  initialEntry = '/communityportal/activity/evt-202/event',
) => {
  const store = mockStore(initialState);
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Route path="/communityportal/activity/:activityId/event">
          <EventPageOrganizer />
        </Route>
      </MemoryRouter>
    </Provider>,
  );
};

describe('EventPageOrganizer component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockResolvedValue({ data: REAL_EVENT });
  });

  test('fetches and displays real event details by route activityId without mock briefing data', async () => {
    renderOrganizerPage();

    expect(screen.getByText('Loading event details...')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Community Yoga Class')).toBeInTheDocument();
    });

    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.EVENTS_BY_ID('evt-202'));
    expect(screen.queryByText(/Community Onboarding/i)).not.toBeInTheDocument();
    expect(screen.getByText('Community Center Main Hall')).toBeInTheDocument();
    expect(screen.getByText('Alice Coach')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'https://example.com/yoga-room' })).toHaveAttribute(
      'href',
      'https://example.com/yoga-room',
    );
    const descriptionField = screen.getByDisplayValue('A relaxing real yoga session.');
    expect(descriptionField).toBeInTheDocument();
    expect(descriptionField).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: /Post description/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add media/i })).not.toBeInTheDocument();
  });

  test('displays error state instead of mock data when loading real event fails', async () => {
    axios.get.mockRejectedValueOnce({ response: { status: 404 } });

    renderOrganizerPage();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Event not found.');
    });

    expect(screen.queryByText(/Community Onboarding/i)).not.toBeInTheDocument();
  });

  test('applies dark mode styling when darkMode is enabled', async () => {
    renderOrganizerPage({ theme: { darkMode: true } });

    await waitFor(() => {
      expect(screen.getByText('Community Yoga Class')).toBeInTheDocument();
    });

    expect(screen.getByTestId('event-organizer-page').className).toMatch(/containerDark/);
  });
});
