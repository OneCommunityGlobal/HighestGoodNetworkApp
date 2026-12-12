import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import MyCases from '../MyCases';

vi.mock('../MyCases.module.css', () => ({
  default: new Proxy(
    {},
    {
      get: (_target, prop) => String(prop),
    },
  ),
}));

vi.mock('../CreateEventModal', () => ({
  default: function CreateEventModal() {
    return null;
  },
}));

const futureStartTime = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

vi.mock('../../../../../actions/eventActions', () => ({
  getEvents: vi.fn(() =>
    Promise.resolve({
      data: {
        events: [
          {
            _id: 'event-1',
            title: 'Fitness Bootcamp',
            type: 'Fitness Bootcamp',
            date: futureStartTime,
            startTime: futureStartTime,
            currentAttendees: 23,
            coverImage: '',
          },
        ],
      },
    }),
  ),
}));

const renderWithStore = (ui, { darkMode = false } = {}) => {
  const store = configureStore({
    reducer: {
      theme: () => ({ darkMode }),
    },
  });

  return render(<Provider store={store}>{ui}</Provider>);
};

describe('MyCases', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders list view column headers for upcoming events', async () => {
    renderWithStore(<MyCases />);

    fireEvent.click(screen.getByRole('button', { name: /list/i }));

    expect(await screen.findByText(/event type/i)).toBeInTheDocument();
    expect(screen.getByText(/date & time/i)).toBeInTheDocument();
    expect(screen.getByText(/event name/i)).toBeInTheDocument();
    expect(screen.getByText(/^attendees$/i)).toBeInTheDocument();
  });

  it('renders upcoming event rows in list view', async () => {
    renderWithStore(<MyCases />);

    fireEvent.click(screen.getByRole('button', { name: /list/i }));

    expect(await screen.findAllByText(/fitness bootcamp/i)).not.toHaveLength(0);
  });
});
