import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { combineReducers, createStore } from 'redux';
import { Provider } from 'react-redux';
import { describe, expect, it } from 'vitest';
import { themeReducer } from '../../../../../reducers/themeReducer';
import VirtualVsInPerson from '../VirtualVsInPerson';
import styles from '../Participation.module.css';

// Exercise the actual component, native selector, sample data and Redux reducer without mocks.
const setup = (darkMode = false) => {
  const store = createStore(combineReducers({ theme: themeReducer }), { theme: { darkMode } });
  const view = render(
    <Provider store={store}>
      <VirtualVsInPerson />
    </Provider>,
  );
  return { ...view, store };
};
const selector = () => screen.getByRole('combobox', { name: 'Time Period:' });
const selectTimeframe = value => fireEvent.change(selector(), { target: { value } });
// Comparison cards and individual statistics currently have no accessible region roles.
/* eslint-disable testing-library/no-node-access */
const formatCard = name =>
  screen.getByRole('heading', { level: 3, name }).closest(`.${styles.comparisonCard}`);
const stat = (name, label) =>
  within(within(formatCard(name)).getByText(label, { exact: true }).parentElement);
/* eslint-enable testing-library/no-node-access */

// Columns: period | label | virtual events/attendance/average/growth/engagement |
// in-person events/attendance/average/growth/engagement.
const periods = [
  '3months|Last 3 Months|8|280|35|+12%|80%|4|140|35|+5%|72%',
  '6months|Last 6 Months|15|525|35|+18%|82%|9|315|35|+8%|75%',
  '1year|Last Year|28|980|35|+25%|85%|18|630|35|+12%|78%',
  'all|All Time|45|1575|35|+30%|87%|32|1120|35|+15%|80%',
].map(line => {
  const [value, label, ...values] = line.split('|');
  return { value, label, virtual: values.slice(0, 5), inPerson: values.slice(5) };
});
const statLabels = [
  'Total Events',
  'Total Attendance',
  'Avg Attendance',
  'Growth Rate',
  'Engagement',
];
const expectedComparisonValues = period =>
  [
    'Total Events',
    'Total Attendance',
    'Avg Attendance',
    'Growth Rate',
    'Engagement Rate',
  ].map((label, index) => [label, period.virtual[index], period.inPerson[index]]);
const comparisonValues = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map(row =>
      within(row)
        .getAllByRole('cell')
        .slice(0, 3)
        .map(cell => cell.textContent),
    );
const expectCardStats = (name, expected) => {
  statLabels.forEach((label, index) => {
    expect(stat(name, label).getByText(expected[index], { exact: true })).toBeVisible();
  });
};

describe('VirtualVsInPerson sample-data report — core periods and comparisons', () => {
  it('renders the main title, explanation, comparison sections and return link', () => {
    setup();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Virtual vs. In-Person Attendance Analysis' }),
    ).toBeVisible();
    expect(
      screen.getByText('Compare attendance patterns between virtual and in-person events'),
    ).toBeVisible();
    ['Virtual Events', 'In-Person Events', 'Detailed Comparison', 'Key Insights'].forEach(name => {
      expect(screen.getByRole('heading', { level: 3, name })).toBeVisible();
    });
    expect(screen.getByRole('link', { name: /Back to Participation/ })).toHaveAttribute(
      'href',
      '/communityportal/reports/participation',
    );
  });

  it('labels exactly four period choices and defaults to six months', () => {
    setup();
    expect(selector()).toHaveValue('6months');
    expect(
      within(selector())
        .getAllByRole('option')
        .map(option => [option.value, option.textContent]),
    ).toEqual(periods.map(period => [period.value, period.label]));
    expectCardStats('Virtual Events', periods[1].virtual);
    expectCardStats('In-Person Events', periods[1].inPerson);
  });

  it.each(periods)('renders all five virtual metrics for $label in the correct card', period => {
    setup();
    selectTimeframe(period.value);
    expect(selector()).toHaveValue(period.value);
    expectCardStats('Virtual Events', period.virtual);
  });

  it.each(periods)('renders all five in-person metrics for $label in the correct card', period => {
    setup();
    selectTimeframe(period.value);
    expectCardStats('In-Person Events', period.inPerson);
  });

  it('renders the comparison column headings and exactly five metric rows', () => {
    setup();
    expect(
      within(screen.getByRole('table'))
        .getAllByRole('columnheader')
        .map(cell => cell.textContent),
    ).toEqual(['Metric', 'Virtual Events', 'In-Person Events', 'Winner']);
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(6);
  });

  it.each(periods)('renders the exact ordered comparison values for $label', period => {
    setup();
    selectTimeframe(period.value);
    expect(comparisonValues()).toEqual(expectedComparisonValues(period));
  });

  it('keeps each top event associated with its event format across all periods', () => {
    setup();
    periods.forEach(period => {
      selectTimeframe(period.value);
      expect(
        within(formatCard('Virtual Events')).getByText('Top Event:', { exact: true }),
      ).toBeVisible();
      expect(within(formatCard('Virtual Events')).getByText(/Yoga Class/)).toBeVisible();
      expect(
        within(formatCard('In-Person Events')).getByText('Top Event:', { exact: true }),
      ).toBeVisible();
      expect(within(formatCard('In-Person Events')).getByText(/Fitness Bootcamp/)).toBeVisible();
    });
  });

  it('replaces previous figures during repeated period changes and restores the default period', () => {
    setup();
    [periods[3], periods[0], periods[2], periods[1]].forEach(period => {
      selectTimeframe(period.value);
      expectCardStats('Virtual Events', period.virtual);
      expectCardStats('In-Person Events', period.inPerson);
      expect(comparisonValues()).toEqual(expectedComparisonValues(period));
    });
    expect(selector()).toHaveValue('6months');
    expect(stat('Virtual Events', 'Total Attendance').queryByText('1575')).not.toBeInTheDocument();
    expect(
      stat('In-Person Events', 'Total Attendance').queryByText('1120'),
    ).not.toBeInTheDocument();
  });

  it('resets the selected period when a fresh report is mounted', () => {
    const view = setup();
    selectTimeframe('all');
    expectCardStats('Virtual Events', periods[3].virtual);
    view.unmount();
    setup();
    expect(selector()).toHaveValue('6months');
    expectCardStats('Virtual Events', periods[1].virtual);
    expectCardStats('In-Person Events', periods[1].inPerson);
  });
});

const comparisonRow = metric =>
  within(screen.getByRole('row', { name: new RegExp(`^${metric} `) }));
const expectTheme = (container, darkMode) => {
  const surfaces = [
    ['analyticsPage', 'analyticsPageDark'],
    ['virtualCard', 'virtualCardDark'],
    ['inPersonCard', 'inPersonCardDark'],
    ['comparisonTable', 'comparisonTableDark'],
    ['insightsSection', 'insightsSectionDark'],
    ['pageTitle', 'pageTitleDark'],
    ['pageSubtitle', 'pageSubtitleDark'],
  ];
  surfaces.forEach(([base, dark]) => {
    // CSS surfaces have no separate semantic roles; inspect only rendered class membership.
    // eslint-disable-next-line testing-library/no-node-access
    const surface = container.querySelector(`.${styles[base]}`);
    expect(surface).toBeInTheDocument();
    if (darkMode) expect(surface).toHaveClass(styles[dark]);
    else expect(surface).not.toHaveClass(styles[dark]);
  });
};

describe('VirtualVsInPerson winners, insights and Redux themes', () => {
  it.each(periods)(
    'awards numeric metrics to Virtual and equal averages to Tie for $label',
    period => {
      setup();
      selectTimeframe(period.value);
      ['Total Events', 'Total Attendance', 'Engagement Rate'].forEach(metric => {
        const cells = comparisonRow(metric).getAllByRole('cell');
        expect(cells[3]).toHaveTextContent(/^💻 Virtual$/);
      });
      const average = comparisonRow('Avg Attendance').getAllByRole('cell');
      expect(average.map(cell => cell.textContent)).toEqual([
        'Avg Attendance',
        '35',
        '35',
        '🤝 Tie',
      ]);
    },
  );

  // Three/six-month growth winners are a separately reproduced existing bug, not a correct contract.
  it.each(periods.slice(2))('awards the higher growth percentage to Virtual for $label', period => {
    setup();
    selectTimeframe(period.value);
    expect(
      comparisonRow('Growth Rate')
        .getAllByRole('cell')
        .map(cell => cell.textContent),
    ).toEqual(['Growth Rate', period.virtual[3], period.inPerson[3], '💻 Virtual']);
  });

  it('shows the four six-month insights with figures matching the default cards', () => {
    setup();
    [
      'Virtual events show 18% growth vs 8% for in-person events',
      'Virtual events have higher engagement rates (82% vs 75%)',
      'Both formats maintain similar average attendance (35 participants)',
      'Recommendation: Continue hybrid approach with focus on virtual growth',
    ].forEach(text => expect(screen.getByText(text, { exact: true })).toBeVisible());
    expectCardStats('Virtual Events', periods[1].virtual);
    expectCardStats('In-Person Events', periods[1].inPerson);
  });

  it.each([false, true])('applies all report theme surfaces with darkMode=%s', darkMode => {
    const { container } = setup(darkMode);
    expectTheme(container, darkMode);
    expect(comparisonValues()).toEqual(expectedComparisonValues(periods[1]));
  });

  it.each(periods)(
    'preserves $label data through Redux theme changes in both directions',
    period => {
      const { store, container } = setup();
      selectTimeframe(period.value);
      act(() => store.dispatch({ type: 'TOGGLE_THEME' }));
      expectTheme(container, true);
      expect(selector()).toHaveValue(period.value);
      expectCardStats('Virtual Events', period.virtual);
      expectCardStats('In-Person Events', period.inPerson);
      expect(comparisonValues()).toEqual(expectedComparisonValues(period));
      act(() => store.dispatch({ type: 'SET_THEME', payload: false }));
      expectTheme(container, false);
      expect(selector()).toHaveValue(period.value);
      expect(comparisonValues()).toEqual(expectedComparisonValues(period));
      expect(comparisonRow('Avg Attendance').getAllByRole('cell')[3]).toHaveTextContent('🤝 Tie');
    },
  );
});
