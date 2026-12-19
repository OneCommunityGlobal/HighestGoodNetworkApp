import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import OverviewReportView from '../OverviewReportView';
import { fetchOverview } from '../../../utils/reportsApi';

vi.mock('react-redux', () => ({
  useSelector: selector => selector({ theme: { darkMode: false } }),
}));
vi.mock('../../../utils/reportsApi', () => ({ fetchOverview: vi.fn() }));

describe('OverviewReportView', () => {
  it('shows the classes and the insight', async () => {
    fetchOverview.mockResolvedValue({
      metrics: { classes: 1, students: 2, averageScore: 64, classesWithStudents: 1 },
      rows: [{ id: 'a', name: 'Math', students: 2, score: 64, category: 'Satisfactory' }],
      insights: [
        { type: 'success', title: 'Strongest class', message: 'Math: score 64 (Satisfactory).' },
      ],
    });
    render(<OverviewReportView />);
    expect(await screen.findByText('Math')).toBeInTheDocument();
    expect(screen.getByText('Strongest class:')).toBeInTheDocument();
  });

  it('shows an error when the overview fails to load', async () => {
    fetchOverview.mockRejectedValue(new Error('down'));
    render(<OverviewReportView />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to load the overview.');
  });
});
