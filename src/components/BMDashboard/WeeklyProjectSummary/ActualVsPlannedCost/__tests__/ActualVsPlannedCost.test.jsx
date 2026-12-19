import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import ActualVsPlannedCost from '../ActualVsPlannedCost';

vi.mock('axios');

const mockState = {
  bmProjects: [
    { _id: 'project-a', name: 'Building 1' },
    { _id: 'project-b', name: 'Building 2' },
  ],
  theme: { darkMode: false },
};

vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: selector => selector(mockState),
}));

vi.mock('../../../../../actions/bmdashboard/projectActions', () => ({
  fetchBMProjects: () => ({ type: 'NOOP' }),
}));

// The chart itself needs real layout; the variance cards carry the numbers we check.
vi.mock('recharts', async importOriginal => {
  const actual = await importOriginal();
  return { ...actual, ResponsiveContainer: () => <div data-testid="chart" /> };
});

const expenses = (actual, planned) => ({
  data: {
    totalActualCost: actual,
    totalPlannedCost: planned,
    breakdown: [
      { category: 'Labor', actualCost: actual, plannedCost: planned },
      { category: 'Equipment', actualCost: 0, plannedCost: 0 },
      { category: 'Materials', actualCost: 0, plannedCost: 0 },
    ],
  },
});

describe('ActualVsPlannedCost', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders the actual and planned values from the API response', async () => {
    axios.get.mockResolvedValue(expenses(111.4, 222.6));

    render(<ActualVsPlannedCost />);

    expect(await screen.findByText('$111')).toBeInTheDocument();
    expect(screen.getByText('$223')).toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledWith(
      expect.stringContaining('/bm/project/project-a/expenses'),
    );
    const categorySelect = screen.getByLabelText('Category:');
    expect([...categorySelect.options].map(o => o.value)).toEqual([
      'Overall',
      'Labor',
      'Equipment',
      'Materials',
    ]);
  });

  it('ignores a late response for a project that is no longer selected', async () => {
    let resolveProjectA;
    axios.get.mockImplementation(url => {
      if (url.includes('project-a')) {
        return new Promise(resolve => {
          resolveProjectA = resolve;
        });
      }
      return Promise.resolve(expenses(333, 444));
    });

    render(<ActualVsPlannedCost />);
    await waitFor(() => expect(resolveProjectA).toBeDefined());

    fireEvent.change(screen.getByLabelText('Project:'), { target: { value: 'project-b' } });
    expect(await screen.findByText('$333')).toBeInTheDocument();

    await act(async () => {
      resolveProjectA(expenses(111, 222));
    });

    expect(screen.getByText('$333')).toBeInTheDocument();
    expect(screen.getByText('$444')).toBeInTheDocument();
    expect(screen.queryByText('$111')).not.toBeInTheDocument();
    expect(screen.queryByText('$222')).not.toBeInTheDocument();
  });
});
