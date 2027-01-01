import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { combineReducers, createStore } from 'redux';
import { Provider } from 'react-redux';
import { describe, expect, it } from 'vitest';
import { themeReducer } from '../../../../../reducers/themeReducer';
import EventValue from '../EventValue';
import styles from '../Participation.module.css';

// No component, Redux, formatter, or data-helper mocks. The source renders sample data.
const setup = (darkMode = false) => {
  const store = createStore(combineReducers({ theme: themeReducer }), { theme: { darkMode } });
  return {
    store,
    ...render(
      <Provider store={store}>
        <EventValue />
      </Provider>,
    ),
  };
};

// Cards and CSS bar groups have no accessible region/graphic roles in the current markup.
/* eslint-disable testing-library/no-node-access, testing-library/no-container */
const contentFor = label => screen.getByText(label, { exact: true }).parentElement;
const groups = container => Array.from(container.querySelectorAll(`.${styles.trendBarGroup}`));
const bars = container => Array.from(container.querySelectorAll(`.${styles.trendBar}`));
const surfaces = container => [
  container.firstElementChild,
  ...container.querySelectorAll(`.${styles.valueCard}`),
  container.querySelector(`.${styles.eventTypeValues}`),
  container.querySelector(`.${styles.valueTrends}`),
  container.querySelector(`.${styles.valueInsights}`),
];
/* eslint-enable testing-library/no-node-access, testing-library/no-container */
const selectMetric = value =>
  fireEvent.change(screen.getByRole('combobox', { name: 'View Metric:' }), {
    target: { value },
  });
const growth = () => within(contentFor('Value Growth'));
const tableRows = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1);

const expectedRows = [
  ['Fitness Bootcamp', '$4,500', '55', '$82', '340%'],
  ['Yoga Class', '$3,600', '45', '$80', '320%'],
  ['Cooking Workshop', '$3,000', '25', '$120', '280%'],
  ['Dance Class', '$2,400', '40', '$60', '240%'],
];
const expectedMonths = [
  ['Jan', '$18k', '6 events', 72],
  ['Feb', '$22k', '8 events', 88],
  ['Mar', '$19.5k', '7 events', 78],
  ['Apr', '$25k', '9 events', 100],
  ['May', '$21k', '8 events', 84],
  ['Jun', '$24k', '10 events', 96],
];

describe('EventValue sample-data report', () => {
  it('renders the report title, explanation, sections, and participation link', () => {
    setup();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Estimated Event Value Analysis' }),
    ).toBeVisible();
    expect(
      screen.getByText('Calculate and analyze the estimated value of different event types'),
    ).toBeVisible();
    ['Event Type Value Breakdown', 'Monthly Value Trends', 'Value Analysis Insights'].forEach(
      name => {
        expect(screen.getByRole('heading', { level: 3, name })).toBeVisible();
      },
    );
    expect(screen.getByRole('link', { name: /Back to Participation/ })).toHaveAttribute(
      'href',
      '/communityportal/reports/participation',
    );
  });

  it('labels the native metric selector and exposes exactly the four supported choices', () => {
    setup();
    const selector = screen.getByRole('combobox', { name: 'View Metric:' });
    expect(selector).toHaveValue('total');
    expect(
      within(selector)
        .getAllByRole('option')
        .map(option => [option.value, option.textContent]),
    ).toEqual([
      ['total', 'Total Value'],
      ['average', 'Average Value'],
      ['roi', 'ROI Analysis'],
      ['trends', 'Value Trends'],
    ]);
  });

  it.each([
    ['Total Event Value', '$57,600', 'All events combined'],
    ['Average Event Value', '$2,400', 'Per event'],
    ['Highest Value Event', '$4,500', 'Fitness Bootcamp'],
    ['Value Growth', '+22%', 'This quarter'],
  ])('renders the %s sample value and its context', (label, value, context) => {
    setup();
    const card = within(contentFor(label));
    expect(card.getByText(value, { exact: true })).toBeVisible();
    expect(card.getByText(context, { exact: true })).toBeVisible();
  });

  it.each([
    ['average', '+15%'],
    ['roi', '+28%'],
    ['trends', '+35%'],
    ['total', '+22%'],
  ])('selects %s and renders its actual growth result', (metric, expected) => {
    setup();
    selectMetric(metric);
    expect(screen.getByRole('combobox', { name: 'View Metric:' })).toHaveValue(metric);
    expect(growth().getByText(expected, { exact: true })).toBeVisible();
  });

  it('replaces the previous growth value across repeated selections and restores Total Value', () => {
    setup();
    for (const [metric, expected, previous] of [
      ['roi', '+28%', '+22%'],
      ['average', '+15%', '+28%'],
      ['trends', '+35%', '+15%'],
      ['total', '+22%', '+35%'],
    ]) {
      selectMetric(metric);
      expect(growth().getByText(expected, { exact: true })).toBeVisible();
      expect(growth().queryByText(previous, { exact: true })).not.toBeInTheDocument();
    }
  });

  it('keeps the source’s static financial totals and event rows when the selected metric changes', () => {
    setup();
    for (const metric of ['average', 'roi', 'trends']) {
      selectMetric(metric);
      expect(within(contentFor('Total Event Value')).getByText('$57,600')).toBeVisible();
      expect(within(contentFor('Average Event Value')).getByText('$2,400')).toBeVisible();
      expect(within(contentFor('Highest Value Event')).getByText('$4,500')).toBeVisible();
      expect(
        tableRows().map(row =>
          within(row)
            .getAllByRole('cell')
            .map(cell => cell.textContent),
        ),
      ).toEqual(expectedRows);
    }
  });

  it('uses correctly ordered table headings and exactly four event rows', () => {
    setup();
    expect(
      within(screen.getByRole('table'))
        .getAllByRole('columnheader')
        .map(cell => cell.textContent),
    ).toEqual(['Event Type', 'Estimated Value', 'Participants', 'Cost per Person', 'ROI']);
    expect(tableRows()).toHaveLength(4);
    expect(tableRows().map(row => within(row).getAllByRole('cell')[0].textContent)).toEqual(
      expectedRows.map(row => row[0]),
    );
  });

  it.each(expectedRows)(
    'renders the complete %s row without mixing another event’s figures',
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

  it('renders the four monetary axis ticks and the value-axis caption', () => {
    setup();
    ['$0k', '$10k', '$20k', '$30k', 'Value ($)'].forEach(text => {
      expect(screen.getByText(text, { exact: true })).toBeVisible();
    });
  });

  it('renders all six monthly labels, values and event counts in chronological order', () => {
    const { container } = setup();
    const monthlyGroups = groups(container);
    expect(monthlyGroups).toHaveLength(6);
    expectedMonths.forEach(([month, value, events], index) => {
      const group = within(monthlyGroups[index]);
      [month, value, events].forEach(text =>
        expect(group.getByText(text, { exact: true })).toBeVisible(),
      );
    });
  });

  it('scales every bar to the largest month, with April at 100 percent', () => {
    const { container } = setup();
    expect(bars(container)).toHaveLength(6);
    bars(container).forEach((bar, index) => {
      expect(bar.style.height).toBe(`${expectedMonths[index][3]}%`);
    });
  });

  it('preserves monthly bar values and heights across metric selections', () => {
    const { container } = setup();
    for (const metric of ['roi', 'average', 'trends', 'total']) {
      selectMetric(metric);
      expect(bars(container).map(bar => bar.style.height)).toEqual(
        expectedMonths.map(month => `${month[3]}%`),
      );
      expectedMonths.forEach(([, value]) =>
        expect(screen.getByText(value, { exact: true })).toBeVisible(),
      );
    }
  });

  it.each([
    [false, '#2196F3'],
    [true, '#4CAF50'],
  ])('uses the expected chart color with darkMode=%s', (darkMode, color) => {
    const { container } = setup(darkMode);
    expect(bars(container)).toHaveLength(6);
    bars(container).forEach(bar => expect(bar).toHaveStyle({ backgroundColor: color }));
  });

  it.each([false, true])(
    'applies all report surface and heading theme classes with darkMode=%s',
    darkMode => {
      const { container } = setup(darkMode);
      const darkClasses = [
        styles.analyticsPageDark,
        ...Array(4).fill(styles.valueCardDark),
        styles.eventTypeValuesDark,
        styles.valueTrendsDark,
        styles.valueInsightsDark,
      ];
      surfaces(container).forEach((surface, index) => {
        if (darkMode) expect(surface).toHaveClass(darkClasses[index]);
        else expect(surface).not.toHaveClass(darkClasses[index]);
      });
      const heading = screen.getByRole('heading', { level: 1 });
      const subtitle = screen.getByText(
        'Calculate and analyze the estimated value of different event types',
      );
      if (darkMode) {
        expect(heading).toHaveClass(styles.pageTitleDark);
        expect(subtitle).toHaveClass(styles.pageSubtitleDark);
      } else {
        expect(heading).not.toHaveClass(styles.pageTitleDark);
        expect(subtitle).not.toHaveClass(styles.pageSubtitleDark);
      }
    },
  );

  it('responds to real Redux theme changes without resetting the selected metric', () => {
    const { container, store } = setup();
    selectMetric('roi');
    act(() => store.dispatch({ type: 'TOGGLE_THEME' }));
    expect(screen.getByRole('combobox', { name: 'View Metric:' })).toHaveValue('roi');
    expect(growth().getByText('+28%')).toBeVisible();
    expect(surfaces(container)[0]).toHaveClass(styles.analyticsPageDark);
    bars(container).forEach(bar => expect(bar).toHaveStyle({ backgroundColor: '#4CAF50' }));
    act(() => store.dispatch({ type: 'SET_THEME', payload: false }));
    expect(surfaces(container)[0]).not.toHaveClass(styles.analyticsPageDark);
    bars(container).forEach(bar => expect(bar).toHaveStyle({ backgroundColor: '#2196F3' }));
    expect(growth().getByText('+28%')).toBeVisible();
  });

  it.each([
    ['Highest ROI Event', 'Fitness Bootcamp generates the highest return on investment at 340%'],
    ['Cost Efficiency', 'Dance Class offers the best cost per person at $60 with 240% ROI'],
    ['Growth Opportunity', 'Focus on expanding high-value events like Fitness Bootcamp'],
    ['Trend Analysis', 'Event values are trending upward with 22% quarterly growth'],
  ])('renders the existing %s insight', (title, description) => {
    setup();
    expect(screen.getByRole('heading', { level: 4, name: title })).toBeVisible();
    expect(screen.getByText(description, { exact: true })).toBeVisible();
  });

  it('resets the metric when the report is unmounted and mounted again', () => {
    const first = setup();
    selectMetric('trends');
    expect(growth().getByText('+35%')).toBeVisible();
    first.unmount();
    setup();
    expect(screen.getByRole('combobox', { name: 'View Metric:' })).toHaveValue('total');
    expect(growth().getByText('+22%')).toBeVisible();
  });
});
