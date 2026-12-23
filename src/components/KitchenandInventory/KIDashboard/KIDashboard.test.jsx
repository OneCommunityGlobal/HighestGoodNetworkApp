import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'react-toastify';
import { ENDPOINTS } from '~/utils/URL';
import KIDashboard from './KIDashboard';

vi.mock('axios');

vi.mock('react-redux', () => ({
  useSelector: vi.fn(selector => selector({ theme: { darkMode: false } })),
}));

vi.mock('react-toastify', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

vi.mock('./FoodCategoriesPieChart/FoodCategoriesPieChart', () => ({
  default: () => <div>Food categories chart</div>,
}));

const harvestingEvents = [
  {
    _id: 'garden-id',
    name: 'Tomatoes',
    related_to: 'Garden',
    type: 'garden harvesting',
    expected_date: '2026-12-22T12:00:00.000Z',
    yield: 25,
    status: 'scheduled',
  },
  {
    _id: 'orchard-id',
    name: 'Apples',
    related_to: 'Orchard',
    type: 'orchard harvesting',
    expected_date: '2026-12-30T12:00:00.000Z',
    yield: 40,
  },
  {
    _id: 'completed-id',
    name: 'Completed Berries',
    related_to: 'Garden',
    expected_date: '2026-12-20T12:00:00.000Z',
    status: 'harvested',
  },
];

describe('KIDashboard harvests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockResolvedValue({ data: harvestingEvents });
    axios.patch.mockResolvedValue({ data: { status: 'harvested' } });
  });

  it('loads and displays unharvested garden and orchard events', async () => {
    render(<KIDashboard />);

    expect(await screen.findByText('Tomatoes')).toBeInTheDocument();
    expect(screen.getByText('Garden · Estimated harvest: 25 lbs')).toBeInTheDocument();
    expect(screen.getByText('Apples')).toBeInTheDocument();
    expect(screen.getByText('Orchard · Estimated harvest: 40 lbs')).toBeInTheDocument();
    expect(screen.queryByText('Completed Berries')).not.toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.KI_HARVESTING_EVENTS);
  });

  it('persists a harvested event and removes it from the dashboard', async () => {
    render(<KIDashboard />);

    const button = await screen.findByRole('button', { name: 'Mark Tomatoes as harvested' });
    fireEvent.click(button);

    await waitFor(() => {
      expect(axios.patch).toHaveBeenCalledWith(ENDPOINTS.KI_MARK_HARVESTED('garden-id'));
    });
    expect(screen.queryByText('Tomatoes')).not.toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith('Tomatoes marked as harvested.');
  });

  it('shows an error state when harvests cannot be loaded', async () => {
    axios.get.mockRejectedValue(new Error('Network error'));

    render(<KIDashboard />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Harvest details are temporarily unavailable.',
    );
    expect(toast.error).toHaveBeenCalledWith('Unable to load harvests. Please try again.');
  });
});
