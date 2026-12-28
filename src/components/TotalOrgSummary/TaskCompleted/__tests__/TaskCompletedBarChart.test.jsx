import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TaskCompletedBarChart from '../TaskCompletedBarChart';

vi.mock('../../TinyBarChart', () => ({
  default: ({ chartData }) => (
    <ul>
      {chartData.map(item => (
        <li key={item.name}>{`${item.name}: ${item.amount} (${item.change})`}</li>
      ))}
    </ul>
  ),
}));

const renderChart = props =>
  render(
    <MemoryRouter>
      <TaskCompletedBarChart isLoading={false} darkMode={false} {...props} />
    </MemoryRouter>,
  );

describe('TaskCompletedBarChart', () => {
  it('shows completed tasks with their comparison change', () => {
    renderChart({
      data: {
        active: { current: 218, percentage: 0.1 },
        complete: { current: 12, percentage: 0.5 },
      },
    });

    expect(screen.getByText('Assigned: 218 (+0.1%)')).toBeInTheDocument();
    expect(screen.getByText('Completed: 12 (+0.5%)')).toBeInTheDocument();
  });

  it('links to the Tasks History for the selected period', () => {
    renderChart({ data: {}, startDate: '2026-12-13', endDate: '2026-12-19' });

    expect(screen.getByRole('link', { name: 'View Tasks History' })).toHaveAttribute(
      'href',
      '/taskshistory?startDate=2026-12-13&endDate=2026-12-19',
    );
  });

  it('links to the full Tasks History when no period is set', () => {
    renderChart({ data: {} });

    expect(screen.getByRole('link', { name: 'View Tasks History' })).toHaveAttribute(
      'href',
      '/taskshistory',
    );
  });
});
