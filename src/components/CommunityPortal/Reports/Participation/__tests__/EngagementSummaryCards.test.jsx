import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { describe, expect, it } from 'vitest';
import EngagementSummaryCards from '../EngagementSummaryCards';
import styles from '../Participation.module.css';

function renderSummary(darkMode = false) {
  const store = configureStore({
    reducer: { theme: () => ({ darkMode }) },
  });

  render(
    <Provider store={store}>
      <EngagementSummaryCards />
    </Provider>,
  );
}

describe('EngagementSummaryCards', () => {
  it('displays the four engagement measures and their context', () => {
    renderSummary();

    expect(screen.getByRole('heading', { name: 'Engagement Summary', level: 2 })).toBeVisible();
    const metrics = [
      ['Average Attendance', '35', 'Across all events'],
      ['Highest Rated Event', '4.8', 'Yoga Class'],
      ['Most Popular Event', '55', 'Fitness Bootcamp +12%'],
      ['Overall Engagement', '78%', 'Event participation rate'],
    ];

    for (const [label, value, context] of metrics) {
      expect(screen.getByText(label, { selector: `.${styles.cardLabel}` })).toBeVisible();
      expect(screen.getByText(value, { selector: `.${styles.cardValue}` })).toBeVisible();
      expect(screen.getByText(context, { selector: `.${styles.cardSubtext}` })).toBeVisible();
    }
  });

  it.each([false, true])('uses the expected title styles with dark mode set to %s', darkMode => {
    renderSummary(darkMode);
    const heading = screen.getByRole('heading', { name: 'Engagement Summary', level: 2 });

    expect(heading).toHaveClass(styles.sectionTitle);
    if (darkMode) {
      expect(heading).toHaveClass(styles.sectionTitleDark);
    } else {
      expect(heading).not.toHaveClass(styles.sectionTitleDark);
    }
  });
});
