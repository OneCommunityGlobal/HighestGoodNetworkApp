import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import createMockStore from 'redux-mock-store';
import axios from 'axios';
import { CPDashboard } from '../CPDashboard';

vi.mock('axios');

const mockStore = createMockStore([]);

const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const daysFromNow = (days, hour = 12) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d;
};

const IN_3_DAYS = daysFromNow(3);
const IN_10_DAYS = daysFromNow(10);

const EVENTS = [
  { _id: '1', title: 'Garden Workshop', date: IN_3_DAYS.toISOString(), location: 'Hall A' },
  { _id: '2', title: 'Book Club', date: IN_3_DAYS.toISOString(), location: 'Library' },
  { _id: '3', title: 'Garden Tour', date: IN_10_DAYS.toISOString(), location: 'Park' },
];

const renderDashboard = () =>
  render(
    <Provider store={mockStore({ theme: { darkMode: false } })}>
      <MemoryRouter>
        <CPDashboard />
      </MemoryRouter>
    </Provider>,
  );

const applyFilters = () => fireEvent.click(screen.getByRole('button', { name: /apply/i }));

describe('CPDashboard date filtering', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    axios.get.mockResolvedValue({ data: { events: EVENTS } });
  });

  it('filters events to the picked date after Apply', async () => {
    renderDashboard();
    await screen.findByText('Garden Tour');

    fireEvent.change(screen.getByLabelText('Event date'), { target: { value: ymd(IN_3_DAYS) } });
    applyFilters();

    await waitFor(() => expect(screen.queryByText('Garden Tour')).toBeNull());
    expect(screen.getByText('Garden Workshop')).toBeInTheDocument();
    expect(screen.getByText('Book Club')).toBeInTheDocument();
  });

  it('combines the date filter with the search text', async () => {
    renderDashboard();
    await screen.findByText('Garden Tour');

    fireEvent.change(screen.getByLabelText('Event date'), { target: { value: ymd(IN_3_DAYS) } });
    applyFilters();
    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: 'garden' } });

    await waitFor(() => expect(screen.queryByText('Book Club')).toBeNull());
    expect(screen.getByText('Garden Workshop')).toBeInTheDocument();
    expect(screen.queryByText('Garden Tour')).toBeNull();
  });

  it('picking a radio option clears the specific date', async () => {
    renderDashboard();
    await screen.findByText('Garden Tour');

    const dateInput = screen.getByLabelText('Event date');
    fireEvent.change(dateInput, { target: { value: ymd(IN_3_DAYS) } });
    fireEvent.click(screen.getByLabelText('Tomorrow'));

    expect(dateInput).toHaveValue('');
    expect(screen.getByLabelText('Tomorrow')).toBeChecked();
  });
});
