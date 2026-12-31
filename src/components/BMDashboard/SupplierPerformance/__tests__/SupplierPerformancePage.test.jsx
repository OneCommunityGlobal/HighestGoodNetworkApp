import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import SupplierPerformancePage from '../SupplierPerformancePage';
import {
  fetchSupplierProjects,
  fetchSupplierPerformance,
} from '../../../../actions/summaryDashboard';

// One stable dispatch, like Redux: the page's effects depend on it.
const mocks = vi.hoisted(() => ({ darkMode: false, dispatch: action => action }));

vi.mock('react-redux', () => ({
  useDispatch: () => mocks.dispatch,
  useSelector: selector => selector({ theme: { darkMode: mocks.darkMode } }),
}));

vi.mock('../../../../actions/summaryDashboard', () => ({
  fetchSupplierProjects: vi.fn(),
  fetchSupplierPerformance: vi.fn(),
}));

// jsdom has no layout: give the chart a fixed size so it renders.
vi.mock('recharts', async () => {
  const actual = await vi.importActual('recharts');
  const ReactActual = await vi.importActual('react');
  return {
    ...actual,
    // eslint-disable-next-line react/prop-types
    ResponsiveContainer: ({ children }) =>
      ReactActual.cloneElement(children, { width: 800, height: 400 }),
  };
});

const PROJECTS = [
  { _id: 'p1', name: 'Building 1' },
  { _id: 'p2', name: 'Building 2' },
];

const SUPPLIERS = [
  { supplierId: 's1', supplierName: 'Supplier A', onTimeDeliveryPercentage: 95 },
  { supplierId: 's2', supplierName: 'Supplier B', onTimeDeliveryPercentage: 85 },
  { supplierId: 's3', supplierName: 'Supplier C', onTimeDeliveryPercentage: 72.1 },
  { supplierId: 's4', supplierName: 'Supplier D', onTimeDeliveryPercentage: 89.5 },
];

const summaryText = () => screen.getByLabelText('Supplier performance summary').textContent;

beforeEach(() => {
  mocks.darkMode = false;
  fetchSupplierProjects.mockReset();
  fetchSupplierPerformance.mockReset();
  fetchSupplierProjects.mockReturnValue(Promise.resolve(PROJECTS));
  fetchSupplierPerformance.mockReturnValue(Promise.resolve(SUPPLIERS));
});

describe('SupplierPerformancePage', () => {
  it('loads projects and suppliers and shows the summary', async () => {
    render(<SupplierPerformancePage />);

    expect(await screen.findByRole('option', { name: 'Building 1' })).toBeInTheDocument();
    await screen.findByLabelText('Supplier performance summary');

    expect(summaryText()).toMatch(/Above target\s*1(?!\d)/);
    expect(summaryText()).toMatch(/Below target\s*3(?!\d)/);
    expect(summaryText()).toMatch(/Best performer\s*Supplier A/);
    expect(summaryText()).toMatch(/Needs attention\s*Supplier C/i);
    expect(fetchSupplierPerformance).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 'all' }),
    );
  });

  it('updates the summary for a new target, validates the minimum and resets', async () => {
    render(<SupplierPerformancePage />);
    await screen.findByLabelText('Supplier performance summary');

    const target = screen.getByLabelText(/^Target/);
    const minimum = screen.getByLabelText(/^Minimum/);

    fireEvent.change(target, { target: { value: '80' } });
    expect(summaryText()).toMatch(/Above target\s*3(?!\d)/);

    fireEvent.change(minimum, { target: { value: '85' } });
    expect(
      screen.getByText(/The minimum acceptable % must be at or below the target\./),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /reset targets/i }));
    expect(target.value).toBe('90');
    expect(minimum.value).toBe('75');
    expect(screen.queryByText(/must be at or below the target/)).not.toBeInTheDocument();
    expect(summaryText()).toMatch(/Above target\s*1(?!\d)/);
  });

  it('refetches when the project or the date range changes', async () => {
    render(<SupplierPerformancePage />);
    await screen.findByRole('option', { name: 'Building 1' });

    fireEvent.change(screen.getByLabelText('Project'), { target: { value: 'p1' } });
    await waitFor(() =>
      expect(fetchSupplierPerformance).toHaveBeenLastCalledWith(
        expect.objectContaining({ projectId: 'p1' }),
      ),
    );

    const dateRange = screen.getByLabelText('Date range');
    const other = Array.from(dateRange.options).find(option => option.value !== 'all');
    fireEvent.change(dateRange, { target: { value: other.value } });
    await waitFor(() =>
      expect(fetchSupplierPerformance).toHaveBeenLastCalledWith(
        expect.objectContaining({ projectId: 'p1', startDate: expect.anything() }),
      ),
    );
  });

  it('shows no summary when loading fails or the response is not a list', async () => {
    fetchSupplierProjects.mockReturnValue(Promise.reject(new Error('down')));
    fetchSupplierPerformance.mockReturnValue(Promise.reject(new Error('down')));
    const { unmount } = render(<SupplierPerformancePage />);
    await waitFor(() => expect(fetchSupplierPerformance).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.queryByLabelText('Supplier performance summary')).not.toBeInTheDocument(),
    );
    unmount();

    fetchSupplierPerformance.mockReturnValue(Promise.resolve({ unexpected: true }));
    render(<SupplierPerformancePage />);
    await waitFor(() =>
      expect(screen.queryByLabelText('Supplier performance summary')).not.toBeInTheDocument(),
    );
    expect(screen.queryByText('Supplier A')).not.toBeInTheDocument();
  });

  it('renders in dark mode', async () => {
    mocks.darkMode = true;
    render(<SupplierPerformancePage />);
    await screen.findByLabelText('Supplier performance summary');
    expect(screen.getByText(/Supplier Performance by On-Time Delivery/)).toBeInTheDocument();
  });
});
