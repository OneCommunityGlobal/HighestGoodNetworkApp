import { fireEvent, render, screen } from '@testing-library/react';
import LossTrackingSection from '../LossTrackingSection';

const material = (project, date, quantityWasted, unitPrice) => ({
  project: { name: project },
  itemType: { name: 'Brick' },
  purchaseRecord: [{ status: 'Approved', quantity: 100, unitPrice }],
  updateRecord: [{ date, quantityWasted }],
});

let materialslist;

vi.mock('react-redux', () => ({
  useSelector: selector => selector({ theme: { darkMode: false }, materials: { materialslist } }),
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
  beforeEach(() => {
    materialslist = [
      material('Project A', '2026-01-10', 5, 250),
      material('Project B', '2026-02-10', 3, 250),
    ];
  });

  it('totals real material waste, filters it and resets', () => {
    render(<LossTrackingSection />);
    const total = screen.getByText(/Total loss:/i);
    expect(total).toHaveTextContent('$2,000');
    expect(screen.queryByText(/sample data/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/no unit price/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Project'), { target: { value: 'Project A' } });
    expect(total).toHaveTextContent('$1,250');

    fireEvent.change(screen.getByLabelText('Start month'), { target: { value: '2026-02' } });
    expect(screen.getByText('No losses for the selected filters.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByLabelText('Project')).toHaveValue('All');
    expect(total).toHaveTextContent('$2,000');
  });

  it('says how many waste entries have no price', () => {
    materialslist.push(material('Project A', '2026-01-10', 5, 0));
    render(<LossTrackingSection />);
    expect(screen.getByText(/1 waste entry has no unit price/i)).toBeInTheDocument();
  });

  it('shows the empty state before materials load', () => {
    materialslist = [];
    render(<LossTrackingSection />);
    expect(screen.getByText('No losses for the selected filters.')).toBeInTheDocument();
  });
});
