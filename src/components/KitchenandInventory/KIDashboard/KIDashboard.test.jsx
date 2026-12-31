import { render, screen, fireEvent } from '@testing-library/react';
import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import KIDashboard from './KIDashboard';

vi.mock('react-redux', () => ({
  useSelector: selector => selector({ theme: { darkMode: true } }),
}));

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }) => children,
  PieChart: ({ children }) => children,
  Pie: ({ data }) => <div data-testid="pie">{data.map(item => item.value).join(',')}</div>,
  Cell: () => null,
  Tooltip: () => null,
}));

const categories = [
  {
    name: 'Vegetables',
    percentage: 25,
    status: 'critical',
    inStock: 2,
    quantities: [{ unit: 'kg', quantity: 5 }],
  },
  {
    name: 'Dairy',
    percentage: 80,
    status: 'healthy',
    inStock: 1,
    quantities: [{ unit: 'L', quantity: 4 }],
  },
];

describe('Kitchen inventory dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('uses one summary for stock health, alerts and unit-specific category shares', async () => {
    axios.get.mockResolvedValueOnce({ data: { data: { categories, uncategorizedCount: 1 } } });
    render(<KIDashboard />);

    expect(screen.getByText('Loading food inventory…')).toBeInTheDocument();
    expect(await screen.findByText('Vegetables (67%)')).toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledTimes(1);
    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.KI_INVENTORY_FOOD_SUMMARY, expect.any(Object));
    expect(screen.getByLabelText('critical stock')).toBeInTheDocument();
    expect(screen.getByText('Vegetables need attention.')).toBeInTheDocument();
    expect(screen.getByText('25%')).toBeInTheDocument();
    expect(screen.getByText('Dairy (33%)')).toBeInTheDocument();
    expect(screen.getByText(/Uncategorized ingredients excluded/)).toBeInTheDocument();
    expect(screen.getByTestId('pie')).toHaveTextContent('2,1');

    const selector = screen.getByRole('combobox', { name: 'Current inventory by' });
    fireEvent.change(selector, { target: { value: 'L' } });
    expect(screen.getByText('Dairy (100%)')).toBeInTheDocument();
    expect(screen.getByTestId('pie')).toHaveTextContent('4');
    fireEvent.change(selector, { target: { value: 'kg' } });
    expect(screen.getByText('Vegetables (100%)')).toBeInTheDocument();
    expect(screen.getByTestId('pie')).toHaveTextContent('5');
  });

  test.each([
    [0, 'No ingredients in inventory.'],
    [2, 'No categorized ingredients.'],
  ])('handles inventory with %i uncategorized ingredients', async (uncategorizedCount, message) => {
    axios.get.mockResolvedValueOnce({ data: { data: { categories: [], uncategorizedCount } } });
    render(<KIDashboard />);
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByText('No food categories to display.')).toBeInTheDocument();
    expect(screen.queryByTestId('pie')).not.toBeInTheDocument();
  });

  test('shows a critical bar but no pie slice for out-of-stock food', async () => {
    const empty = { ...categories[0], percentage: 0, inStock: 0, quantities: [] };
    axios.get.mockResolvedValueOnce({
      data: { data: { categories: [empty], uncategorizedCount: 0 } },
    });
    render(<KIDashboard />);
    expect(await screen.findByText('No categorized ingredients in stock.')).toBeInTheDocument();
    expect(screen.getByLabelText('critical stock')).toBeInTheDocument();
    expect(screen.queryByTestId('pie')).not.toBeInTheDocument();
  });

  test('handles a missing summary without leaving the charts loading', async () => {
    axios.get.mockResolvedValueOnce({ data: {} });
    render(<KIDashboard />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load food inventory.');
  });

  test('displays request failures without showing placeholder values', async () => {
    axios.get.mockRejectedValueOnce(new Error('Network error'));
    render(<KIDashboard />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load food inventory.');
    expect(screen.getByText('Unable to load food categories.')).toBeInTheDocument();
    expect(screen.queryByTestId('pie')).not.toBeInTheDocument();
    expect(screen.queryByText('Low Stock Alert')).not.toBeInTheDocument();
  });
});
