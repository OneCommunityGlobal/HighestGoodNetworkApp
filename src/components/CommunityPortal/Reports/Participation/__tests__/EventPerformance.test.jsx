import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { combineReducers, createStore } from 'redux';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { themeReducer } from '../../../../../reducers/themeReducer';
import EventPerformance from '../EventPerformance';
import styles from '../Participation.module.css';

// Test the actual component, native select, Redux reducer and sample data without module mocks.
const setup = (darkMode = false) => {
  const store = createStore(combineReducers({ theme: themeReducer }), { theme: { darkMode } });
  return {
    store,
    ...render(
      <Provider store={store}>
        <EventPerformance />
      </Provider>,
    ),
  };
};
const selector = () => screen.getByRole('combobox', { name: 'Filter Events:' });
const selectFilter = value => fireEvent.change(selector(), { target: { value } });
const rows = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1);
const eventNames = () => rows().map(row => within(row).getAllByRole('cell')[0].textContent);
// Current summary cards have no accessible region role; scope repeated figures to their label.
/* eslint-disable testing-library/no-node-access */
const card = label =>
  within(screen.getByText(label, { exact: true, selector: 'div' }).parentElement);
const barIn = (row, className) => row.querySelector(`.${className}`);
const surfaces = container => [
  [container.firstElementChild, styles.analyticsPageDark],
  ...Array.from(container.querySelectorAll(`.${styles.performanceCard}`)).map(element => [
    element,
    styles.performanceCardDark,
  ]),
  [container.querySelector(`.${styles.eventsTable}`), styles.eventsTableDark],
  [container.querySelector(`.${styles.performanceInsights}`), styles.performanceInsightsDark],
];
/* eslint-enable testing-library/no-node-access */
const summaryCases = [
  ['all', '24', '4.2', '840', '35'],
  ['completed', '4', '4.5', '160', '40'],
  ['upcoming', '20', '4', '680', '34'],
  ['high-rated', '8', '4.7', '320', '40'],
];
const sampleRows = [
  [
    'Morning Yoga Flow',
    'Yoga Class',
    '2026-12-25',
    '45/50',
    '4.8★★★★☆',
    '92%',
    '$3,600',
    'completed',
  ],
  [
    'High-Intensity Bootcamp',
    'Fitness Bootcamp',
    '2026-12-23',
    '55/60',
    '4.6★★★★☆',
    '88%',
    '$4,500',
    'completed',
  ],
  [
    'Italian Cooking Workshop',
    'Cooking Workshop',
    '2027-01-02',
    '25/30',
    '4.4★★★★☆',
    '85%',
    '$3,000',
    'upcoming',
  ],
  [
    'Salsa Dance Class',
    'Dance Class',
    '2027-01-05',
    '40/45',
    '4.2★★★★☆',
    '78%',
    '$2,400',
    'upcoming',
  ],
  [
    'Meditation & Mindfulness',
    'Yoga Class',
    '2026-12-20',
    '35/40',
    '4.7★★★★☆',
    '90%',
    '$2,800',
    'completed',
  ],
  [
    'Advanced Yoga Workshop',
    'Yoga Class',
    '2027-01-12',
    '30/35',
    '4.9★★★★☆',
    '95%',
    '$2,400',
    'upcoming',
  ],
  [
    'CrossFit Challenge',
    'Fitness Bootcamp',
    '2027-01-16',
    '50/55',
    '4.5★★★★☆',
    '87%',
    '$4,000',
    'upcoming',
  ],
  [
    'French Pastry Class',
    'Cooking Workshop',
    '2027-01-19',
    '20/25',
    '4.6★★★★☆',
    '89%',
    '$2,500',
    'upcoming',
  ],
];
const filteredNames = [
  ['completed', ['Morning Yoga Flow', 'High-Intensity Bootcamp', 'Meditation & Mindfulness']],
  [
    'upcoming',
    [
      'Italian Cooking Workshop',
      'Salsa Dance Class',
      'Advanced Yoga Workshop',
      'CrossFit Challenge',
      'French Pastry Class',
    ],
  ],
  [
    'high-rated',
    [
      'Morning Yoga Flow',
      'High-Intensity Bootcamp',
      'Meditation & Mindfulness',
      'Advanced Yoga Workshop',
      'CrossFit Challenge',
      'French Pastry Class',
    ],
  ],
];

beforeEach(() => {
  vi.useFakeTimers();
  // Both UTC and Pacific see December 30. Literal expectations cross the year boundary.
  vi.setSystemTime(new Date('2026-12-30T20:00:00.000Z'));
});
afterEach(() => vi.useRealTimers());

describe('EventPerformance sample-data report — core rendering and filtering', () => {
  it('renders the report heading, explanation, section headings and participation link', () => {
    setup();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Event Performance Metrics' }),
    ).toBeVisible();
    expect(screen.getByText('Detailed performance metrics for individual events')).toBeVisible();
    ['Event Performance Details', 'Performance Insights'].forEach(name => {
      expect(screen.getByRole('heading', { level: 3, name })).toBeVisible();
    });
    expect(screen.getByRole('link', { name: /Back to Participation/ })).toHaveAttribute(
      'href',
      '/communityportal/reports/participation',
    );
  });

  it('defaults to All Events and exposes exactly four labeled filter options', () => {
    setup();
    expect(selector()).toHaveValue('all');
    expect(
      within(selector())
        .getAllByRole('option')
        .map(option => [option.value, option.textContent]),
    ).toEqual([
      ['all', 'All Events'],
      ['completed', 'Completed Events'],
      ['upcoming', 'Upcoming Events'],
      ['high-rated', 'High-Rated Events (4.5+)'],
    ]);
    expect(eventNames()).toEqual(sampleRows.map(row => row[0]));
  });

  it.each(summaryCases)(
    'renders the configured %s summary values in their correct cards',
    (filter, total, rating, participants, attendance) => {
      setup();
      selectFilter(filter);
      expect(card('Total Events').getByText(total, { exact: true })).toBeVisible();
      expect(card('Average Rating').getByText(rating, { exact: true })).toBeVisible();
      expect(card('Total Participants').getByText(participants, { exact: true })).toBeVisible();
      expect(card('Avg Attendance').getByText(attendance, { exact: true })).toBeVisible();
      expect(card('Average Rating').getByText('Out of 5.0')).toBeVisible();
    },
  );

  it('renders the complete eight-column table header in the intended order', () => {
    setup();
    expect(
      within(screen.getByRole('table'))
        .getAllByRole('columnheader')
        .map(cell => cell.textContent),
    ).toEqual([
      'Event Name',
      'Type',
      'Date',
      'Attendance',
      'Rating',
      'Engagement',
      'Value',
      'Status',
    ]);
    expect(rows()).toHaveLength(8);
  });

  it.each(sampleRows)(
    'renders the full %s sample row with the correct date and formatted values',
    (...expected) => {
      setup();
      const row = within(screen.getByRole('table')).getByRole('row', {
        name: new RegExp(`^${expected[0]} `),
      });
      expect(
        within(row)
          .getAllByRole('cell')
          .map(cell => cell.textContent),
      ).toEqual(expected);
    },
  );

  it.each(filteredNames)(
    'shows exactly the expected %s events in original order',
    (filter, names) => {
      setup();
      selectFilter(filter);
      expect(selector()).toHaveValue(filter);
      expect(eventNames()).toEqual(names);
      sampleRows
        .map(row => row[0])
        .filter(name => !names.includes(name))
        .forEach(name => {
          expect(
            within(screen.getByRole('table')).queryByText(name, { exact: true }),
          ).not.toBeInTheDocument();
        });
    },
  );

  it('replaces stale rows across repeated filter changes and restores all eight events', () => {
    setup();
    [
      filteredNames[0],
      filteredNames[2],
      filteredNames[1],
      ['all', sampleRows.map(row => row[0])],
    ].forEach(([filter, names]) => {
      selectFilter(filter);
      expect(eventNames()).toEqual(names);
    });
    expect(selector()).toHaveValue('all');
    expect(card('Total Events').getByText('24', { exact: true })).toBeVisible();
  });

  it('resets the filter after unmounting and mounting a fresh report', () => {
    const view = setup();
    selectFilter('completed');
    expect(eventNames()).toEqual(filteredNames[0][1]);
    view.unmount();
    setup();
    expect(selector()).toHaveValue('all');
    expect(eventNames()).toEqual(sampleRows.map(row => row[0]));
  });
});

describe('EventPerformance visual data, theme integration and date edges', () => {
  it('scales every attendance bar to the event capacity and colors the actual sample ratios green', () => {
    setup();
    const ratios = [
      [45, 50],
      [55, 60],
      [25, 30],
      [40, 45],
      [35, 40],
      [30, 35],
      [50, 55],
      [20, 25],
    ];
    rows().forEach((row, index) => {
      const bar = barIn(row, styles.attendanceFill);
      expect(parseFloat(bar.style.width)).toBeCloseTo(
        (ratios[index][0] / ratios[index][1]) * 100,
        8,
      );
      expect(bar).toHaveStyle({ backgroundColor: '#4CAF50' });
    });
    // French Pastry is exactly 80%, the green threshold, not the orange band.
    expect(barIn(rows()[7], styles.attendanceFill)).toHaveStyle({ width: '80%' });
  });

  it('renders the correct engagement widths and includes the exact 85% green boundary', () => {
    setup();
    [92, 88, 85, 78, 90, 95, 87, 89].forEach((engagement, index) => {
      expect(barIn(rows()[index], styles.engagementFill)).toHaveStyle({
        width: `${engagement}%`,
        backgroundColor: index === 3 ? '#FF9800' : '#4CAF50',
      });
    });
  });

  it('pairs completed and upcoming status text with the correct badge classes', () => {
    setup();
    [
      'completed',
      'completed',
      'upcoming',
      'upcoming',
      'completed',
      'upcoming',
      'upcoming',
      'upcoming',
    ].forEach((status, index) => {
      expect(within(rows()[index]).getByText(status, { exact: true })).toHaveClass(
        styles.statusBadge,
        status === 'completed' ? styles.statusCompleted : styles.statusUpcoming,
      );
    });
  });

  it('keeps bar values and status badges attached to their event after filtering', () => {
    setup();
    selectFilter('upcoming');
    const crossFit = within(screen.getByRole('table')).getByRole('row', {
      name: /^CrossFit Challenge /,
    });
    expect(parseFloat(barIn(crossFit, styles.attendanceFill).style.width)).toBeCloseTo(
      (100 * 50) / 55,
      8,
    );
    expect(barIn(crossFit, styles.engagementFill)).toHaveStyle({
      width: '87%',
      backgroundColor: '#4CAF50',
    });
    expect(within(crossFit).getByText('upcoming')).toHaveClass(styles.statusUpcoming);
  });

  it('includes events at rating 4.5 and excludes events below the high-rated threshold', () => {
    setup();
    selectFilter('high-rated');
    const table = within(screen.getByRole('table'));
    expect(table.getByRole('row', { name: /^CrossFit Challenge / })).toBeVisible();
    expect(
      table.queryByRole('row', { name: /^Italian Cooking Workshop / }),
    ).not.toBeInTheDocument();
    expect(table.queryByRole('row', { name: /^Salsa Dance Class / })).not.toBeInTheDocument();
  });

  it.each([false, true])(
    'applies all report surface and heading theme classes with darkMode=%s',
    darkMode => {
      const { container } = setup(darkMode);
      const title = screen.getByRole('heading', { level: 1 });
      const subtitle = screen.getByText('Detailed performance metrics for individual events');
      surfaces(container).forEach(([element, className]) => {
        if (darkMode) expect(element).toHaveClass(className);
        else expect(element).not.toHaveClass(className);
      });
      if (darkMode) {
        expect(title).toHaveClass(styles.pageTitleDark);
        expect(subtitle).toHaveClass(styles.pageSubtitleDark);
      } else {
        expect(title).not.toHaveClass(styles.pageTitleDark);
        expect(subtitle).not.toHaveClass(styles.pageSubtitleDark);
      }
    },
  );

  it('responds to real Redux theme changes without resetting the filter or changing event data', () => {
    const { container, store } = setup();
    selectFilter('high-rated');
    const originalRows = rows().map(row => row.textContent);
    [true, false].forEach(darkMode => {
      act(() =>
        store.dispatch(darkMode ? { type: 'TOGGLE_THEME' } : { type: 'SET_THEME', payload: false }),
      );
      expect(selector()).toHaveValue('high-rated');
      expect(rows().map(row => row.textContent)).toEqual(originalRows);
      surfaces(container).forEach(([element, className]) => {
        if (darkMode) expect(element).toHaveClass(className);
        else expect(element).not.toHaveClass(className);
      });
    });
  });

  it.each([
    ['Top Performer', 'Morning Yoga Flow leads with 4.8 rating and 92% engagement'],
    ['Capacity Utilization', 'Average 87% capacity utilization across all events'],
    ['Value Generation', 'High-Intensity Bootcamp generates highest value at $4,500'],
    ['Recommendation', 'Focus on expanding successful event formats and improving underperformers'],
  ])('renders the existing default %s insight', (title, text) => {
    setup();
    expect(screen.getByRole('heading', { level: 4, name: title })).toBeVisible();
    expect(screen.getByText(text, { exact: true })).toBeVisible();
  });

  it.each([
    [
      '2026-03-08T20:00:00.000Z',
      [
        '2026-03-03',
        '2026-03-01',
        '2026-03-11',
        '2026-03-14',
        '2026-02-26',
        '2026-03-21',
        '2026-03-25',
        '2026-03-28',
      ],
    ],
    [
      '2026-11-01T20:00:00.000Z',
      [
        '2026-10-27',
        '2026-10-25',
        '2026-11-04',
        '2026-11-07',
        '2026-10-22',
        '2026-11-14',
        '2026-11-18',
        '2026-11-21',
      ],
    ],
    [
      '2028-02-29T20:00:00.000Z',
      [
        '2028-02-24',
        '2028-02-22',
        '2028-03-03',
        '2028-03-06',
        '2028-02-19',
        '2028-03-13',
        '2028-03-17',
        '2028-03-20',
      ],
    ],
  ])('renders calendar-day offsets across a DST/month boundary with clock %s', (clock, dates) => {
    vi.setSystemTime(new Date(clock));
    setup();
    expect(rows().map(row => within(row).getAllByRole('cell')[2].textContent)).toEqual(dates);
    selectFilter('completed');
    expect(eventNames()).toEqual(filteredNames[0][1]);
    selectFilter('upcoming');
    expect(eventNames()).toEqual(filteredNames[1][1]);
  });

  it('recomputes relative event dates on a later render without resetting the filter', () => {
    setup();
    selectFilter('completed');
    vi.setSystemTime(new Date('2026-12-31T20:00:00.000Z'));
    selectFilter('upcoming');
    expect(selector()).toHaveValue('upcoming');
    expect(within(rows()[0]).getAllByRole('cell')[2]).toHaveTextContent('2027-01-03');
    selectFilter('completed');
    expect(within(rows()[0]).getAllByRole('cell')[2]).toHaveTextContent('2026-12-26');
  });
});
