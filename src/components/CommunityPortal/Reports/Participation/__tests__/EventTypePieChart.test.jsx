import { configureStore } from '@reduxjs/toolkit';
import { render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { describe, expect, it } from 'vitest';
import EventTypePieChart from '../EventTypePieChart';
import styles from '../Participation.module.css';

const categories = [
  { name: 'Yoga Class', count: 8, percentage: 33, color: '#4CAF50' },
  { name: 'Fitness Bootcamp', count: 6, percentage: 25, color: '#2196F3' },
  { name: 'Cooking Workshop', count: 5, percentage: 21, color: '#FF9800' },
  { name: 'Dance Class', count: 5, percentage: 21, color: '#9C27B0' },
];

function renderChart(darkMode = false) {
  const store = configureStore({
    reducer: { theme: () => ({ darkMode }) },
  });

  render(
    <Provider store={store}>
      <EventTypePieChart />
    </Provider>,
  );
}

function getSlices() {
  // The SVG paths do not have accessible names. Their labels are in the adjacent legend.
  // eslint-disable-next-line testing-library/no-node-access
  return [...document.querySelectorAll(`.${styles.pieChart} svg path`)];
}

function degreesFromTop(x, y) {
  return (Math.atan2(x - 100, 100 - y) * (180 / Math.PI) + 360) % 360;
}

describe('EventTypePieChart', () => {
  it('shows the total event count and most popular category', () => {
    renderChart();

    expect(screen.getByRole('heading', { name: 'Event Type Popularity' })).toBeInTheDocument();

    // eslint-disable-next-line testing-library/no-node-access
    const total = screen.getByText('Total Events:').closest(`.${styles.summaryItem}`);
    // eslint-disable-next-line testing-library/no-node-access
    const mostPopular = screen.getByText('Most Popular:').closest(`.${styles.summaryItem}`);
    expect(within(total).getByText('24')).toBeInTheDocument();
    expect(within(mostPopular).getByText('Yoga Class')).toBeInTheDocument();
  });

  it.each(categories)('shows the count and percentage for $name', ({ name, count, percentage }) => {
    renderChart();

    const entry = screen
      .getByText(name, { selector: `.${styles.legendLabel}` })
      // eslint-disable-next-line testing-library/no-node-access
      .closest(`.${styles.legendItem}`);
    expect(within(entry).getByText(`${count} events (${percentage}%)`)).toBeInTheDocument();
  });

  it('draws one contiguous slice per category with the matching color and angular share', () => {
    renderChart();

    const slices = getSlices();
    expect(slices).toHaveLength(categories.length);

    let previousEnd = [100, 20];
    slices.forEach((slice, index) => {
      const { color, percentage } = categories[index];
      expect(slice).toHaveAttribute('fill', color);

      const [, , startX, startY, radiusX, radiusY, , largeArc, sweep, endX, endY] = slice
        .getAttribute('d')
        .match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)
        .map(Number);

      expect([radiusX, radiusY, largeArc, sweep]).toEqual([80, 80, 0, 1]);
      expect(startX).toBeCloseTo(previousEnd[0]);
      expect(startY).toBeCloseTo(previousEnd[1]);

      const sweepDegrees =
        (degreesFromTop(endX, endY) - degreesFromTop(startX, startY) + 360) % 360;
      expect(sweepDegrees).toBeCloseTo((percentage / 100) * 360);

      previousEnd = [endX, endY];
    });

    expect(previousEnd[0]).toBeCloseTo(100);
    expect(previousEnd[1]).toBeCloseTo(20);
  });

  it.each([
    { darkMode: false, stroke: '#ffffff' },
    { darkMode: true, stroke: '#1C2541' },
  ])('uses the correct slice borders (darkMode=$darkMode)', ({ darkMode, stroke }) => {
    renderChart(darkMode);

    const heading = screen.getByRole('heading', { name: 'Event Type Popularity' });
    if (darkMode) {
      expect(heading).toHaveClass(styles.chartTitleDark);
    } else {
      expect(heading).not.toHaveClass(styles.chartTitleDark);
    }
    const slices = getSlices();
    expect(slices).toHaveLength(categories.length);
    slices.forEach(slice => expect(slice).toHaveAttribute('stroke', stroke));
  });
});
