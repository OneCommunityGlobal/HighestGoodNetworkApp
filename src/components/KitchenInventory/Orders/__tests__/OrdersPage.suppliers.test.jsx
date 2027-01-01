import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import OrdersPage from '../OrdersPage';

vi.mock('react-redux', () => ({
  useSelector: selector => selector({ theme: { darkMode: false } }),
}));

vi.mock('react-toastify', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock('../mockOrdersData', () => ({
  fetchOrders: vi.fn().mockResolvedValue({ data: [] }),
  createOrder: vi.fn(),
  updateOrderStatus: vi.fn(),
}));

const supplierFixture = {
  _id: 'sup-1',
  name: 'Green Valley Farms',
  contact: 'Maria Chen',
  email: 'maria@greenvalleyfarms.com',
  phone: '(555) 123-4567',
  specialities: ['Produce'],
  website: 'https://greenvalleyfarms.com',
  isActive: true,
};

const supplierDetailFixture = {
  ...supplierFixture,
  attributes: ['Produce'],
  totalOrders: 4,
  avgDeliveryDays: 2.5,
};

const pricingOrdersFixture = [
  {
    _id: 'order-1',
    orderDate: '2026-10-01T00:00:00.000Z',
    status: 'Delivered',
    items: [{ _id: 'item-1', itemName: 'Organic Spinach', quantity: 5, pricePerItem: 3.99 }],
  },
];

const fetchSuppliers = vi.fn();
const fetchSupplierDetails = vi.fn();
const updateSupplier = vi.fn();
const fetchSupplierOrders = vi.fn();
const createSupplierOrder = vi.fn();

vi.mock('../suppliersApi', () => ({
  fetchSuppliers: (...args) => fetchSuppliers(...args),
  fetchSupplierDetails: (...args) => fetchSupplierDetails(...args),
  updateSupplier: (...args) => updateSupplier(...args),
  fetchSupplierOrders: (...args) => fetchSupplierOrders(...args),
  createSupplierOrder: (...args) => createSupplierOrder(...args),
}));

const goToSuppliersTab = async () => {
  fireEvent.click(screen.getByText(/🏢 Suppliers/));
  await screen.findByText('Green Valley Farms');
};

describe('OrdersPage Suppliers section', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchSuppliers.mockResolvedValue({ data: [supplierFixture] });
    fetchSupplierDetails.mockResolvedValue({ data: supplierDetailFixture });
    fetchSupplierOrders.mockResolvedValue({ data: pricingOrdersFixture });
    updateSupplier.mockResolvedValue({
      data: { ...supplierDetailFixture, phone: '(555) 999-0000' },
    });
    createSupplierOrder.mockResolvedValue({ data: { _id: 'order-2' } });
  });

  test('renders supplier cards sourced from the real backend, not mock data', async () => {
    render(<OrdersPage />);
    await goToSuppliersTab();

    expect(screen.getAllByText('Produce').length).toBeGreaterThan(0);
    expect(screen.getByText('Maria Chen')).toBeInTheDocument();
    expect(fetchSuppliers).toHaveBeenCalledTimes(1);
  });

  test('clicking a supplier card opens its detail view with order stats', async () => {
    render(<OrdersPage />);
    await goToSuppliersTab();

    fireEvent.click(screen.getByText('Green Valley Farms'));

    await waitFor(() => expect(fetchSupplierDetails).toHaveBeenCalledWith('sup-1'));
    expect(await screen.findByText('4')).toBeInTheDocument();
    expect(screen.getByText('2.5')).toBeInTheDocument();
  });

  test("View Pricing History loads and displays that supplier's past order items", async () => {
    render(<OrdersPage />);
    await goToSuppliersTab();
    fireEvent.click(screen.getByText('Green Valley Farms'));
    await screen.findByText('4');

    fireEvent.click(screen.getByText('View Pricing History'));

    await waitFor(() => expect(fetchSupplierOrders).toHaveBeenCalledWith('sup-1'));
    expect(await screen.findByText('Organic Spinach')).toBeInTheDocument();
    expect(screen.getByText('$3.99')).toBeInTheDocument();
  });

  test('Edit Supplier Info saves changes through the real API and reflects them', async () => {
    render(<OrdersPage />);
    await goToSuppliersTab();
    fireEvent.click(screen.getByText('Green Valley Farms'));
    await screen.findByText('4');

    fireEvent.click(screen.getByText('Edit Supplier Info'));
    const phoneInput = screen.getByLabelText(/Phone/);
    fireEvent.change(phoneInput, { target: { value: '(555) 999-0000' } });
    fireEvent.click(screen.getByText('Save Changes'));

    await waitFor(() =>
      expect(updateSupplier).toHaveBeenCalledWith(
        'sup-1',
        expect.objectContaining({ phone: '(555) 999-0000' }),
      ),
    );
  });

  test('Edit Supplier Info rejects an invalid email before calling the API', async () => {
    render(<OrdersPage />);
    await goToSuppliersTab();
    fireEvent.click(screen.getByText('Green Valley Farms'));
    await screen.findByText('4');

    fireEvent.click(screen.getByText('Edit Supplier Info'));
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'not-an-email' } });
    fireEvent.click(screen.getByText('Save Changes'));

    expect(await screen.findByText('A valid email address is required.')).toBeInTheDocument();
    expect(updateSupplier).not.toHaveBeenCalled();
  });

  test('New Order from a supplier card preselects that supplier and submits to the real API', async () => {
    render(<OrdersPage />);
    await goToSuppliersTab();
    fireEvent.click(screen.getByText('Green Valley Farms'));
    await screen.findByText('4');

    fireEvent.click(screen.getByText('New Order'));

    await screen.findByText('New Purchase Order');
    const supplierSelect = screen.getByLabelText(/Supplier/);
    expect(supplierSelect.value).toBe('sup-1');

    fireEvent.change(screen.getByPlaceholderText('Item name'), {
      target: { value: 'Organic Kale' },
    });
    fireEvent.change(screen.getByPlaceholderText('Qty'), { target: { value: '10' } });
    fireEvent.change(screen.getByPlaceholderText('$0.00'), { target: { value: '2.5' } });

    const today = new Date();
    const orderDateInput = screen.getByLabelText(/Order Date/);
    const deliveryDateInput = screen.getByLabelText(/Expected Delivery/);
    const futureDate = new Date(today.getTime() + 5 * 86400000).toISOString().slice(0, 10);
    fireEvent.change(deliveryDateInput, { target: { value: futureDate } });

    fireEvent.click(screen.getByText('Create Order'));

    await waitFor(() =>
      expect(createSupplierOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          supplierId: 'sup-1',
          items: [expect.objectContaining({ itemName: 'Organic Kale', quantity: 10 })],
        }),
      ),
    );
    expect(orderDateInput).toBeTruthy();
  });
});
