import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { combineReducers, createStore } from 'redux';
import { Provider } from 'react-redux';
import { describe, expect, it } from 'vitest';
import { themeReducer } from '../../../../../reducers/themeReducer';
import ParticipationTrends from '../ParticipationTrends';
import styles from '../Participation.module.css';

// Exercise the actual component, native selector, Redux reducer, and sample data without mocks.
const setup = (darkMode = false) => {
  const store = createStore(combineReducers({ theme: themeReducer }), { theme: { darkMode } });
  return {
    store,
    ...render(
      <Provider store={store}>
        <ParticipationTrends />
      </Provider>,
    ),
  };
};
const selectPeriod = value =>
  fireEvent.change(screen.getByRole('combobox', { name: 'Time Period:' }), {
    target: { value },
  });
// Summary cards and chart groups currently lack accessible region/graphic roles.
/* eslint-disable testing-library/no-node-access, testing-library/no-container */
const card = label =>
  within(screen.getByText(label, { exact: true, selector: 'div' }).parentElement);
const groups = container => Array.from(container.querySelectorAll(`.${styles.trendBarGroup}`));
const bars = container => Array.from(container.querySelectorAll(`.${styles.trendBar}`));
const themedSurfaces = container => [
  [container.firstElementChild, styles.analyticsPageDark],
  ...Array.from(container.querySelectorAll(`.${styles.trendCard}`)).map(element => [
    element,
    styles.trendCardDark,
  ]),
  [container.querySelector(`.${styles.monthlyTrends}`), styles.monthlyTrendsDark],
  [container.querySelector(`.${styles.eventTypeTrends}`), styles.eventTypeTrendsDark],
  [container.querySelector(`.${styles.trendInsights}`), styles.trendInsightsDark],
];
/* eslint-enable testing-library/no-node-access, testing-library/no-container */
const firstHalf = [
  ['Jan', 35, '+5%'],
  ['Feb', 42, '+20%'],
  ['Mar', 38, '-10%'],
  ['Apr', 45, '+18%'],
  ['May', 40, '-11%'],
  ['Jun', 48, '+20%'],
];
const periods = [
  {
    value: '3months',
    label: 'Last 3 Months',
    total: '+8%',
    average: '+4%',
    count: '280',
    months: firstHalf.slice(3),
  },
  {
    value: '6months',
    label: 'Last 6 Months',
    total: '+15%',
    average: '+8%',
    count: '840',
    months: firstHalf,
  },
  {
    value: '1year',
    label: 'Last Year',
    total: '+25%',
    average: '+12%',
    count: '1680',
    months: [
      ['Jul', 32, '-15%'],
      ['Aug', 38, '+8%'],
      ['Sep', 42, '+12%'],
      ['Oct', 40, '-5%'],
      ['Nov', 45, '+18%'],
      ['Dec', 35, '-22%'],
      ...firstHalf,
    ],
  },
  {
    value: 'all',
    label: 'All Time',
    total: '+35%',
    average: '+18%',
    count: '2520',
    months: [
      ['2023-Q1', 30, '+5%'],
      ['2023-Q2', 35, '+17%'],
      ['2023-Q3', 32, '-9%'],
      ['2023-Q4', 38, '+19%'],
      ['2024-Q1', 42, '+11%'],
      ['2024-Q2', 45, '+7%'],
      ['2024-Q3', 48, '+7%'],
      ['2024-Q4', 50, '+4%'],
    ],
  },
];
const eventRows = [
  ['Yoga Class', '📈 Growing', '+25%', '180', 'Excellent'],
  ['Fitness Bootcamp', '📈 Growing', '+18%', '220', 'Excellent'],
  ['Cooking Workshop', '➡️ Stable', '+3%', '125', 'Good'],
  ['Dance Class', '📉 Declining', '-5%', '200', 'Needs Attention'],
];
const rows = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1);
const rowValues = () =>
  rows().map(row =>
    within(row)
      .getAllByRole('cell')
      .map(cell => cell.textContent),
  );
const assertSummary = period => {
  expect(card('Total Growth').getByText(period.total, { exact: true })).toBeVisible();
  expect(card('Average Growth').getByText(period.average, { exact: true })).toBeVisible();
  expect(card('Total Participants').getByText(period.count, { exact: true })).toBeVisible();
};

describe('ParticipationTrends sample-data report', () => {
  it('renders the heading, explanatory text, report sections, and back link', () => {
    setup();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Participation Trends Analysis' }),
    ).toBeVisible();
    expect(
      screen.getByText('Track participation trends over time and identify patterns'),
    ).toBeVisible();
    [
      'Monthly Participation Trends',
      'Event Type Participation Trends',
      'Trend Analysis & Recommendations',
    ].forEach(name => {
      expect(screen.getByRole('heading', { level: 3, name })).toBeVisible();
    });
    expect(screen.getByRole('link', { name: /Back to Participation/ })).toHaveAttribute(
      'href',
      '/communityportal/reports/participation',
    );
  });

  it('labels all four native selector options and defaults to six months', () => {
    setup();
    const selector = screen.getByRole('combobox', { name: 'Time Period:' });
    expect(selector).toHaveValue('6months');
    expect(
      within(selector)
        .getAllByRole('option')
        .map(option => [option.value, option.textContent]),
    ).toEqual(periods.map(period => [period.value, period.label]));
    assertSummary(periods[1]);
  });

  it.each(periods)('updates all period-dependent summary cards for $label', period => {
    setup();
    selectPeriod(period.value);
    expect(screen.getByRole('combobox', { name: 'Time Period:' })).toHaveValue(period.value);
    assertSummary(period);
  });

  it.each([
    ['Total Growth', 'Overall participation increase'],
    ['Average Growth', 'Monthly average'],
    ['Peak Attendance', 'In June'],
    ['Total Participants', 'All events combined'],
  ])('keeps the explanatory context with the %s card', (label, context) => {
    setup();
    expect(card(label).getByText(context, { exact: true })).toBeVisible();
  });

  it.each(periods)(
    'renders the exact ordered labels, attendance and signed growth for $label',
    period => {
      const { container } = setup();
      selectPeriod(period.value);
      const monthlyGroups = groups(container);
      expect(monthlyGroups).toHaveLength(period.months.length);
      period.months.forEach(([month, attendance, growth], index) => {
        const group = within(monthlyGroups[index]);
        [month, String(attendance), growth].forEach(value =>
          expect(group.getByText(value, { exact: true })).toBeVisible(),
        );
      });
    },
  );

  it.each(periods)('normalizes each $label bar to that period’s highest attendance', period => {
    const { container } = setup();
    selectPeriod(period.value);
    const chartBars = bars(container);
    expect(chartBars).toHaveLength(period.months.length);
    const maximum = Math.max(...period.months.map(month => month[1]));
    chartBars.forEach((bar, index) => {
      expect(parseFloat(bar.style.height)).toBeCloseTo(
        (period.months[index][1] / maximum) * 100,
        8,
      );
    });
    expect(chartBars.filter(bar => bar.style.height === '100%')).toHaveLength(1);
  });

  it('replaces old period bars on repeated changes and restores the original six-month view', () => {
    const { container } = setup();
    [periods[3], periods[0], periods[2], periods[1]].forEach(period => {
      selectPeriod(period.value);
      assertSummary(period);
      expect(
        groups(container).map(
          group =>
            within(group).getByText(period.months[groups(container).indexOf(group)][0], {
              exact: true,
            }).textContent,
        ),
      ).toEqual(period.months.map(month => month[0]));
      expect(bars(container)).toHaveLength(period.months.length);
    });
    expect(screen.queryByText('2024-Q4', { exact: true })).not.toBeInTheDocument();
    expect(screen.queryByText('Jul', { exact: true })).not.toBeInTheDocument();
    expect(card('Total Participants').queryByText('2520')).not.toBeInTheDocument();
  });

  it('renders the six-month peak attendance and month together', () => {
    setup();
    expect(card('Peak Attendance').getByText('48', { exact: true })).toBeVisible();
    expect(card('Peak Attendance').getByText('In June', { exact: true })).toBeVisible();
  });

  it('renders all attendance-axis ticks and caption', () => {
    const { container } = setup();
    // Axis elements have no accessible role; scope these repeated numbers to the real axis.
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    const axis = within(container.querySelector(`.${styles.yAxis}`));
    ['0', '20', '40', '60', 'Attendance'].forEach(value =>
      expect(axis.getByText(value, { exact: true })).toBeVisible(),
    );
  });

  it('renders the exact table header order and four complete event rows', () => {
    setup();
    expect(
      within(screen.getByRole('table'))
        .getAllByRole('columnheader')
        .map(cell => cell.textContent),
    ).toEqual(['Event Type', 'Trend', 'Growth', 'Total Participants', 'Status']);
    expect(rowValues()).toEqual(eventRows);
  });

  it.each(eventRows)(
    'renders %s trend, growth, participant total and status together',
    (...expected) => {
      setup();
      const row = within(screen.getByRole('table')).getByRole('row', { name: expected.join(' ') });
      expect(
        within(row)
          .getAllByRole('cell')
          .map(cell => cell.textContent),
      ).toEqual(expected);
    },
  );

  it('applies the corresponding good, neutral and warning status classes', () => {
    setup();
    [styles.statusGood, styles.statusGood, styles.statusNeutral, styles.statusWarning].forEach(
      (className, index) => {
        expect(within(rows()[index]).getByText(eventRows[index][4], { exact: true })).toHaveClass(
          className,
        );
      },
    );
  });

  it('keeps the source’s static event-type table across all period selections', () => {
    setup();
    periods.forEach(period => {
      selectPeriod(period.value);
      expect(rowValues()).toEqual(eventRows);
    });
  });

  it.each([false, true])(
    'applies all surface, title and subtitle theme classes with darkMode=%s',
    darkMode => {
      const { container } = setup(darkMode);
      themedSurfaces(container).forEach(([element, className]) => {
        if (darkMode) expect(element).toHaveClass(className);
        else expect(element).not.toHaveClass(className);
      });
      const title = screen.getByRole('heading', { level: 1 });
      const subtitle = screen.getByText(
        'Track participation trends over time and identify patterns',
      );
      if (darkMode) {
        expect(title).toHaveClass(styles.pageTitleDark);
        expect(subtitle).toHaveClass(styles.pageSubtitleDark);
      } else {
        expect(title).not.toHaveClass(styles.pageTitleDark);
        expect(subtitle).not.toHaveClass(styles.pageSubtitleDark);
      }
    },
  );

  it.each([false, true])(
    'uses the expected bar color for every time period with darkMode=%s',
    darkMode => {
      const { container } = setup(darkMode);
      periods.forEach(period => {
        selectPeriod(period.value);
        bars(container).forEach(bar =>
          expect(bar).toHaveStyle({ backgroundColor: darkMode ? '#4CAF50' : '#2196F3' }),
        );
      });
    },
  );

  it('responds to actual Redux theme changes while retaining the selected period and chart', () => {
    const { container, store } = setup();
    selectPeriod('all');
    [true, false].forEach(darkMode => {
      act(() =>
        store.dispatch(darkMode ? { type: 'TOGGLE_THEME' } : { type: 'SET_THEME', payload: false }),
      );
      expect(screen.getByRole('combobox', { name: 'Time Period:' })).toHaveValue('all');
      assertSummary(periods[3]);
      expect(bars(container)).toHaveLength(8);
      bars(container).forEach(bar =>
        expect(bar).toHaveStyle({ backgroundColor: darkMode ? '#4CAF50' : '#2196F3' }),
      );
      themedSurfaces(container).forEach(([element, className]) => {
        if (darkMode) expect(element).toHaveClass(className);
        else expect(element).not.toHaveClass(className);
      });
    });
  });

  it.each([
    [
      'Strong Growth Pattern',
      'Overall participation shows consistent 15% growth with peak in June',
    ],
    ['Top Performers', 'Yoga Class and Fitness Bootcamp show strongest growth trends'],
    ['Attention Needed', 'Dance Class participation declining - review format and timing'],
    ['Recommendation', 'Focus on expanding successful formats and revitalizing declining ones'],
  ])('renders the existing %s recommendation', (title, text) => {
    setup();
    expect(screen.getByRole('heading', { level: 4, name: title })).toBeVisible();
    expect(screen.getByText(text, { exact: true })).toBeVisible();
  });

  it('resets to six months after unmounting and mounting a new report', () => {
    const first = setup();
    selectPeriod('all');
    first.unmount();
    const { container } = setup();
    expect(screen.getByRole('combobox', { name: 'Time Period:' })).toHaveValue('6months');
    assertSummary(periods[1]);
    expect(bars(container)).toHaveLength(6);
  });
});
