import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from 'redux-mock-store';
import LossTrackingSection from '../LossTrackingSection';
import useLossTrackingData from '../useLossTrackingData';

vi.mock('../useLossTrackingData', () => ({ default: vi.fn() }));

vi.mock('../../LossTrackingLineCharts/MonthPicker', () => ({
  default: ({ ariaLabel, value, onChange, min, max }) => (
    <input
      aria-label={ariaLabel}
      value={value}
      data-min={min}
      data-max={max}
      onChange={event => onChange(event.target.value)}
    />
  ),
}));

// jsdom has no layout, so the charts get a fixed size and the tooltip is always shown.
vi.mock('recharts', async importOriginal => ({
  ...(await importOriginal()),
  ResponsiveContainer: ({ children }) =>
    React.cloneElement(React.Children.only(children), { width: 600, height: 260 }),
  Tooltip: ({ content }) => (
    <div data-testid="tooltip">
      {React.cloneElement(content, {
        active: true,
        payload: [{ value: 120, payload: { name: 'Tooltip item', share: 60 } }],
      })}
    </div>
  ),
}));

const records = [
  { date: '2024-02', project: 'A', category: 'Materials', cost: 120 },
  { date: '2024-01', project: 'B', category: 'Labor', cost: 50 },
  { date: '2024-03', project: 'A', category: 'Waste', cost: 30 },
];

const renderSection = ({ darkMode = false, isSample = true, data = records } = {}) => {
  useLossTrackingData.mockReturnValue({ records: data, isSample });
  return render(
    <Provider store={configureStore([])({ theme: { darkMode } })}>
      <LossTrackingSection />
    </Provider>,
  );
};

const expectTotal = amount =>
  expect(screen.getByText(/Total loss:/)).toHaveTextContent(`Total loss: ${amount}`);

describe('LossTrackingSection', () => {
  it('shows the total, the three charts and the share of each category', () => {
    renderSection();

    expectTotal('$200');
    ['Loss by category', 'Loss by project', 'Loss over time (monthly)'].forEach(name =>
      expect(screen.getByRole('heading', { name })).toBeInTheDocument(),
    );
    expect(screen.getAllByRole('listitem').map(item => item.textContent.trim())).toEqual([
      'Materials – 60%',
      'Labor – 25%',
      'Waste – 15%',
    ]);
  });

  it('limits the month pickers to the months in the data', () => {
    renderSection();

    expect(screen.getByLabelText('Start month')).toHaveAttribute('data-min', '2024-01');
    expect(screen.getByLabelText('End month')).toHaveAttribute('data-max', '2024-03');
  });

  it('filters by project and month, then resets', () => {
    renderSection();

    fireEvent.change(screen.getByLabelText('Project'), { target: { value: 'A' } });
    expectTotal('$150');

    fireEvent.change(screen.getByLabelText('Start month'), { target: { value: '2024-03' } });
    expectTotal('$30');

    fireEvent.change(screen.getByLabelText('Start month'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('End month'), { target: { value: '2024-02' } });
    expectTotal('$120');

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expectTotal('$200');
    expect(screen.getByLabelText('Project')).toHaveValue('All');
  });

  it('shows a message instead of charts when nothing matches', () => {
    renderSection({ data: [] });

    expect(screen.getByText('No losses for the selected filters.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Loss by category' })).not.toBeInTheDocument();
  });

  it('shows the amount and share in the chart tooltip', () => {
    renderSection();

    expect(screen.getAllByTestId('tooltip')[0]).toHaveTextContent('Tooltip item$120 (60%)');
  });

  it('labels sample data only, and adds the dark class in dark mode', () => {
    const { unmount } = renderSection({ darkMode: true });
    expect(screen.getByText('Sample data')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Loss tracking' }).className).toMatch(/dark/);
    unmount();

    renderSection({ isSample: false });
    expect(screen.queryByText('Sample data')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Loss tracking' }).className).not.toMatch(/dark/);
  });
});
