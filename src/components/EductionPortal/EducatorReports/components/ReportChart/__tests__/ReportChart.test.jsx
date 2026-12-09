import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import ReportChart from '../ReportChart';

let mockLastProps;
vi.mock('react-chartjs-2', () => ({
  Line: props => {
    mockLastProps = props;
    return null;
  },
  Bar: props => {
    mockLastProps = props;
    return null;
  },
  Pie: props => {
    mockLastProps = props;
    return null;
  },
}));
vi.mock('react-redux', () => ({
  useSelector: selector => selector({ theme: { darkMode: false } }),
}));

const lineData = {
  labels: ['Week 1', 'Week 2'],
  datasets: [
    { label: 'Math', data: [78, 82], borderColor: '#4f46e5' },
    { label: 'English', data: [72, 76], borderColor: '#10b981' },
    { label: 'Science', data: [68, 70] },
  ],
};

describe('ReportChart (Educator Reports)', () => {
  it('colors each line point (and so its legend entry) like its line', () => {
    render(<ReportChart type="line" data={lineData} />);
    const [math, english, science] = mockLastProps.data.datasets;
    expect(math.pointBackgroundColor).toBe('#4f46e5');
    expect(english.pointBackgroundColor).toBe('#10b981');
    expect(science.pointBackgroundColor).toBe(science.borderColor);
  });

  it('hides value labels on line charts and keeps them for bar charts', () => {
    render(<ReportChart type="line" data={lineData} />);
    expect(mockLastProps.options.plugins.datalabels.display).toBe(false);

    render(<ReportChart type="bar" data={lineData} />);
    expect(mockLastProps.options.plugins.datalabels.display).toBe(true);
  });
});
