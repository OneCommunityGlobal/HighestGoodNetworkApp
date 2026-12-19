import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import EngagementBarChart from '../EngagementBarChart';
import styles from '../Participation.module.css';

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
const attendance = [35, 42, 38, 45, 40, 48];
const engagement = [78, 82, 75, 85, 80, 88];

function renderChart(darkMode = false) {
  const store = configureStore({ reducer: { theme: () => ({ darkMode }) } });
  return render(
    <Provider store={store}>
      <EngagementBarChart />
    </Provider>,
  ).container;
}

// The chart's unlabeled graphical marks are identified by their CSS module classes.
function chartElements(view, className) {
  // eslint-disable-next-line testing-library/no-node-access
  return Array.from(view.querySelectorAll(`.${styles[className]}`));
}

test('renders the report heading and axis label', () => {
  renderChart();
  expect(screen.getByRole('heading', { name: 'Monthly Engagement Trends' })).toBeVisible();
  expect(screen.getByText('Value')).toBeVisible();
});

test('orders the Y-axis ticks from the scale maximum down to zero', () => {
  const view = renderChart();
  expect(chartElements(view, 'yAxisValue').map(tick => tick.textContent)).toEqual([
    '100',
    '80',
    '60',
    '40',
    '20',
    '0',
  ]);
});

test('renders all six months in chronological order', () => {
  const view = renderChart();
  expect(chartElements(view, 'barLabel').map(label => label.textContent)).toEqual(months);
});

test('shows the displayed attendance and engagement values for each month', () => {
  const view = renderChart();
  expect(chartElements(view, 'barValue').map(label => label.textContent)).toEqual(
    attendance.flatMap((value, index) => [String(value), `${engagement[index]}%`]),
  );
});

test.each([
  ['attendanceBar', attendance],
  ['engagementBar', engagement],
])('scales every %s from zero to the labeled axis maximum', (series, values) => {
  const view = renderChart();
  const maximumTick = Math.max(
    ...chartElements(view, 'yAxisValue').map(tick => Number(tick.textContent)),
  );
  expect(maximumTick).toBeGreaterThan(0);
  const heights = chartElements(view, series).map(bar => Number.parseFloat(bar.style.height));
  expect(heights).toHaveLength(values.length);
  values.forEach((value, index) => {
    expect(heights[index]).toBeCloseTo((value / maximumTick) * 100);
  });
});

test('labels both data series in the legend', () => {
  renderChart();
  expect(screen.getByText('Average Attendance')).toBeVisible();
  expect(screen.getByText('Engagement Rate (%)')).toBeVisible();
});

test('shows peak attendance and the growth trend', () => {
  renderChart();
  expect(screen.getByText('June (48 avg attendance)')).toBeVisible();
  expect(screen.getByText('+37% from Jan to Jun')).toBeVisible();
});

test('shows the hovered month details and removes them on mouse leave', () => {
  const view = renderChart();
  const [january] = chartElements(view, 'barGroup');
  fireEvent.mouseEnter(january);
  expect(screen.getByText('Attendance: 35')).toBeVisible();
  expect(screen.getByText('Engagement: 78%')).toBeVisible();
  expect(screen.getByText('Events: 6')).toBeVisible();
  fireEvent.mouseLeave(january);
  expect(screen.queryByText('Events: 6')).not.toBeInTheDocument();
});

test('applies dark-mode styling and uses matching bar and legend colors', () => {
  const view = renderChart(true);
  expect(chartElements(view, 'barChartSection')[0]).toHaveClass(styles.barChartSectionDark);
  const [attendanceMark, engagementMark] = chartElements(view, 'legendColor');
  expect(chartElements(view, 'attendanceBar')[0]).toHaveStyle({
    backgroundColor: attendanceMark.style.backgroundColor,
  });
  expect(chartElements(view, 'engagementBar')[0]).toHaveStyle({
    backgroundColor: engagementMark.style.backgroundColor,
  });
});
