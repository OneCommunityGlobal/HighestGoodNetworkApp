import { fireEvent, render, screen } from '@testing-library/react';
import LossTrackingSection from '../LossTrackingSection';

vi.mock('react-redux', () => ({
  useSelector: selector => selector({ theme: { darkMode: false } }),
}));

vi.mock('../useLossTrackingData', () => ({
  default: () => ({
    isSample: false,
    records: [
      { project: 'Project A', date: '2026-01', category: 'Materials', amount: 1250 },
      { project: 'Project B', date: '2026-02', category: 'Labor', amount: 750 },
    ],
  }),
}));

vi.mock('../../LossTrackingLineCharts/MonthPicker', () => ({
  default: ({ ariaLabel, value, onChange }) => (
    <input
      aria-label={ariaLabel}
      type="month"
      value={value}
      onChange={event => onChange(event.target.value)}
    />
  ),
}));

vi.mock('recharts', () => {
  const Container = ({ children }) => <div>{children}</div>;
  return {
    ResponsiveContainer: Container,
    PieChart: Container,
    Pie: Container,
    Cell: Container,
    BarChart: Container,
    Bar: Container,
    LineChart: Container,
    Line: Container,
    XAxis: Container,
    YAxis: Container,
    CartesianGrid: Container,
    Tooltip: Container,
  };
});

describe('LossTrackingSection', () => {
  it('filters loss records and resets all filters', () => {
    render(<LossTrackingSection />);

    expect(screen.getByRole('region', { name: 'Loss tracking' })).toBeInTheDocument();
    expect(screen.getByText(/Total loss:/i)).toHaveTextContent('Total loss');

    fireEvent.change(screen.getByLabelText('Project'), {
      target: { value: 'Project A' },
    });
    expect(screen.getByText(/Loss by category/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Start month'), {
      target: { value: '2026-01' },
    });
    fireEvent.change(screen.getByLabelText('End month'), {
      target: { value: '2026-02' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByLabelText('Project')).toHaveValue('All');
  });
});
