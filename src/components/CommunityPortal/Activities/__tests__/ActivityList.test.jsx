import { render, screen, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import axios from 'axios';
import ActivityList from '../ActivityList';

const mockStore = configureMockStore([]);
const events = [
  { title: 'Yoga Class', startTime: '2024-01-10T10:00:00', type: 'Workshop' },
  { title: 'Dance Class', startTime: '2024-01-10T16:00:00', type: 'Social Gathering' },
  { title: 'Book Club', startTime: '2024-02-12T17:00:00', type: 'Meeting' },
  { title: 'Book Club - March', startTime: '2024-03-10T17:00:00', type: 'Meeting' },
].map((event, index) => ({
  ...event,
  _id: String(index + 1).padStart(24, '0'),
  location: 'Virtual',
}));

const renderActivityList = (initialState = { theme: { darkMode: false } }) => {
  const store = mockStore(initialState);
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <ActivityList />
      </MemoryRouter>
    </Provider>,
  );
};

describe('ActivityList', () => {
  // Freeze today so past/upcoming filtering stays stable.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-01T12:00:00'));
    axios.get.mockResolvedValue({ data: { events } });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('renders Activity List heading', async () => {
    renderActivityList();
    expect(screen.getByText('Activity List')).toBeInTheDocument();
    await screen.findByText('No activities found');
  });

  test('renders activities returned by the API', async () => {
    renderActivityList();
    fireEvent.click(screen.getByLabelText(/Show Past Events:/i));
    expect(await screen.findByText('Yoga Class')).toBeInTheDocument();
    expect(screen.getByText('Book Club')).toBeInTheDocument();
  });

  test('filters activities by type', async () => {
    renderActivityList();
    fireEvent.click(screen.getByLabelText(/Show Past Events:/i));

    fireEvent.change(screen.getByLabelText(/Type:/i), {
      target: { value: 'Workshop' },
    });

    expect(await screen.findByText('Yoga Class')).toBeInTheDocument();
    expect(screen.queryByText('Book Club')).not.toBeInTheDocument();
  });

  test('filters activities by date', async () => {
    renderActivityList();
    fireEvent.click(screen.getByLabelText(/Show Past Events:/i));

    fireEvent.change(screen.getByLabelText(/Date:/i), {
      target: { value: '2024-01-10' },
    });

    expect(await screen.findByText('Yoga Class')).toBeInTheDocument();
    expect(screen.getByText('Dance Class')).toBeInTheDocument();
    expect(screen.queryByText('Book Club')).not.toBeInTheDocument();
  });

  test('sorts activities by date (latest to earliest)', async () => {
    renderActivityList();
    fireEvent.click(screen.getByLabelText(/Show Past Events:/i));

    fireEvent.change(screen.getByLabelText(/Sort By:/i), {
      target: { value: 'latest' },
    });

    const items = await screen.findAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Book Club - March');
  });
});
