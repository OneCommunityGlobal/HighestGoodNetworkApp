import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Provider } from 'react-redux';
import createMockStore from 'redux-mock-store';
import axios from 'axios';
import CostBreakdownChart from '../CostBreakdownChart';

vi.mock('axios');

const mockStore = createMockStore([]);

const renderChart = (darkMode = false) =>
  render(
    <Provider store={mockStore({ theme: { darkMode } })}>
      <CostBreakdownChart />
    </Provider>,
  );

describe('CostBreakdownChart', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockResolvedValue({
      data: {
        success: true,
        data: [
          { projectId: '507f1f77bcf86cd799439011', projectName: 'Building 1' },
          { projectId: '507f1f77bcf86cd799439012', projectName: 'Building 2' },
        ],
      },
    });
  });

  it('shows project names (not ids) in the project dropdown', async () => {
    renderChart();
    expect(await screen.findByRole('option', { name: 'Building 1' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Building 2' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: '507f1f77bcf86cd799439011' })).toBeNull();
  });

  it('prompts for filters before any data is requested', async () => {
    renderChart();
    expect(
      screen.getByText('Please select a project and date range to view cost breakdown data.'),
    ).toBeInTheDocument();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
  });

  it('shows an error when projects fail to load', async () => {
    axios.get.mockRejectedValueOnce(new Error('network'));
    renderChart();
    expect(
      await screen.findByText('Failed to load projects. Please try again later.'),
    ).toBeInTheDocument();
  });

  it('applies the dark mode class when dark mode is on', async () => {
    renderChart(true);
    const heading = await screen.findByRole('heading', { name: /Actual Cost Breakdown/ });
    // eslint-disable-next-line testing-library/no-node-access
    expect(heading.closest('[class*="dark"]')).not.toBeNull();
  });
});
