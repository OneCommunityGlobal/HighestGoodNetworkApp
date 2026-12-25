import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import axios from 'axios';
import KIDashboard from '../KIDashboard';

const mockStore = configureMockStore([thunk]);

const inventoryItem = (overrides = {}) => ({
  _id: `item-${Math.random()}`,
  name: 'Tomatoes',
  category: 'INGREDIENT',
  presentQuantity: 10,
  reorderAt: 2,
  onsite: true,
  ...overrides,
});

const getKiInventoryState = (overrides = {}) => ({
  items: [],
  preservedItems: [],
  stats: { totalItems: 0, criticalStock: 0, lowStock: 0 },
  loading: false,
  statsLoading: false,
  preservedLoading: false,
  addItemLoading: false,
  addItemError: null,
  updateItemLoading: false,
  updateItemError: null,
  deleteItemLoading: false,
  deleteItemError: null,
  reorderItemLoading: false,
  reorderItemError: null,
  error: null,
  ...overrides,
});

const renderDashboard = kiInventoryOverrides => {
  const store = mockStore({
    theme: { darkMode: false },
    kiInventory: getKiInventoryState(kiInventoryOverrides),
  });

  return render(
    <Provider store={store}>
      <KIDashboard />
    </Provider>,
  );
};

describe('KIDashboard real-data cards', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  test('shows total ingredients from stats and onsite count/percentage from items', async () => {
    axios.get.mockResolvedValue({ data: [] });

    renderDashboard({
      items: [
        inventoryItem({ onsite: true }),
        inventoryItem({ onsite: true }),
        inventoryItem({ onsite: false }),
        inventoryItem({ onsite: false }),
      ],
      stats: { totalItems: 4, criticalStock: 0, lowStock: 0 },
    });

    expect(screen.getByText('Total Ingredients')).toBeInTheDocument();
    expect(screen.getAllByText('4').length).toBeGreaterThan(0);
    expect(screen.getByText('50% of total ingredients')).toBeInTheDocument();
    expect(screen.getByText('Onsite Grown: 50%')).toBeInTheDocument();
    expect(screen.getByText('Purchased: 50%')).toBeInTheDocument();
  });

  test('lists real low/critical items in the Low Stock Alert and badges the stats count', async () => {
    axios.get.mockResolvedValue({ data: [] });

    renderDashboard({
      items: [
        inventoryItem({ name: 'Flour', presentQuantity: 1, reorderAt: 5 }),
        inventoryItem({ name: 'Rice', presentQuantity: 20, reorderAt: 5 }),
      ],
      stats: { totalItems: 2, criticalStock: 1, lowStock: 0 },
    });

    expect(screen.getByText('Low Stock Alert')).toBeInTheDocument();
    expect(screen.getByText('Flour need attention.')).toBeInTheDocument();
    expect(screen.queryByText(/Rice/)).not.toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  test('fetches pending orders and shows their count and total value', async () => {
    axios.get.mockResolvedValue({
      data: [
        { _id: 'o1', status: 'Pending', totalAmount: 100 },
        { _id: 'o2', status: 'Pending', totalAmount: 50 },
      ],
    });

    renderDashboard();

    await screen.findByText('$150 total');
    expect(screen.getByText('2')).toBeInTheDocument();
  });

  test('shows an error message instead of crashing when orders fail to load', async () => {
    axios.get.mockRejectedValue({ response: { data: { message: 'Server error' } } });

    renderDashboard();

    await screen.findByText('Unable to load orders');
    expect(screen.getByText('Pending Orders')).toBeInTheDocument();
  });

  test('shows an inline error instead of blank cards when inventory data fails to load', () => {
    axios.get.mockResolvedValue({ data: [] });

    renderDashboard({ error: 'Failed to fetch inventory items.' });

    expect(screen.getAllByText('Unable to load live inventory data').length).toBeGreaterThan(0);
    expect(screen.getByText('Unable to load current stock levels.')).toBeInTheDocument();
  });

  test('leaves the Upcoming Meals placeholder and Stock Health card untouched', () => {
    axios.get.mockResolvedValue({ data: [] });

    renderDashboard();

    expect(screen.getByText('Upcoming Meals')).toBeInTheDocument();
    expect(screen.getByText('25')).toBeInTheDocument();
    expect(screen.getByText('Stock Health Overview')).toBeInTheDocument();
    expect(screen.getByText('Grains & Legumes')).toBeInTheDocument();
  });
});
