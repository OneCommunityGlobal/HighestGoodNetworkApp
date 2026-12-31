import { fireEvent, render, screen } from '@testing-library/react';
import axios from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MaterialUsageChart from '../MaterialUsageChart';
import { ENDPOINTS } from '../../../../utils/URL';

vi.mock('recharts', async () => {
  const actual = await vi.importActual('recharts');
  const React = await vi.importActual('react');

  return {
    ...actual,
    // jsdom has no layout engine, so provide dimensions for Recharts.
    ResponsiveContainer: ({ children }) =>
      React.cloneElement(children, { width: 800, height: 400 }),
  };
});

const PROJECT_ID = 'project-123';
const MATERIALS_URL = `${ENDPOINTS.BM_MATERIALS}/${PROJECT_ID}`;
const toggle = vi.fn();

const renderChart = (props = {}) =>
  render(<MaterialUsageChart projectId={PROJECT_ID} toggle={toggle} {...props} />);

beforeEach(() => {
  vi.clearAllMocks();
});

describe('MaterialUsageChart', () => {
  it('shows the loading state while material data is pending', async () => {
    let resolveRequest;
    axios.get.mockReturnValue(
      new Promise(resolve => {
        resolveRequest = resolve;
      }),
    );

    renderChart();

    expect(screen.getByText('Loading material data...')).toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledWith(MATERIALS_URL, { timeout: 10000 });
    resolveRequest({ data: {} });
    await screen.findByText('No material data available');
  });

  it('does not request data when no project ID is supplied', () => {
    renderChart({ projectId: '' });

    expect(screen.getByText('Loading material data...')).toBeInTheDocument();
    expect(axios.get).not.toHaveBeenCalled();
  });

  it('renders material proportions, percentages, and positive week-over-week increase', async () => {
    axios.get.mockResolvedValue({
      data: {
        availableMaterials: 40,
        usedMaterials: 50,
        wastedMaterials: 10,
        increaseOverLastWeek: 12,
      },
    });

    renderChart();

    expect(await screen.findByText('Available: 40.00')).toBeInTheDocument();
    expect(screen.getByText('Used: 50.00')).toBeInTheDocument();
    expect(screen.getByText('Wasted: 10.00')).toBeInTheDocument();
    expect(screen.getByText('+12%')).toBeInTheDocument();
    expect(screen.getByText('week over week')).toBeInTheDocument();
    expect(screen.getByText('Material Usage Proportion')).toBeInTheDocument();
  });

  it.each([false, true])('renders the chart in dark mode=%s', async darkMode => {
    axios.get.mockResolvedValue({
      data: {
        availableMaterials: 1,
        usedMaterials: 2,
        wastedMaterials: 3,
        increaseOverLastWeek: -4,
      },
    });

    renderChart({ darkMode });

    expect(await screen.findByText('Available: 16.67')).toBeInTheDocument();
    expect(screen.getByText('-4%')).toBeInTheDocument();
    expect(screen.queryByText('No material data available')).not.toBeInTheDocument();
  });

  it('shows the empty state when every material value is zero', async () => {
    axios.get.mockResolvedValue({
      data: {
        availableMaterials: 0,
        usedMaterials: 0,
        wastedMaterials: 0,
        increaseOverLastWeek: 0,
      },
    });

    renderChart();

    expect(await screen.findByText('No material data available')).toBeInTheDocument();
  });

  it('shows the error state and retries the request', async () => {
    axios.get.mockRejectedValueOnce(new Error('Network error')).mockResolvedValueOnce({
      data: {
        availableMaterials: 10,
        usedMaterials: 20,
        wastedMaterials: 0,
        increaseOverLastWeek: 5,
      },
    });

    renderChart();

    expect(
      await screen.findByText('Failed to fetch chart data. Please try again.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('Available: 33.33')).toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledTimes(2);
  });

  it('passes the supplied toggle callback to the modal close control', async () => {
    axios.get.mockResolvedValue({ data: {} });

    renderChart();

    await screen.findByText('No material data available');
    fireEvent.click(screen.getByRole('button', { name: /close/i }));

    expect(toggle).toHaveBeenCalledTimes(1);
  });
});
