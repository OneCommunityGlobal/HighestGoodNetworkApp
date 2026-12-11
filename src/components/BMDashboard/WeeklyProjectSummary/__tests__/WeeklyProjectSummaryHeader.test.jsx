import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import WeeklyProjectSummaryHeader from '../WeeklyProjectSummaryHeader';
import {
  SET_COMPARISON_PERIOD_FILTER,
  SET_DATE_RANGE_FILTER,
} from '../../../../constants/bmdashboard/weeklyProjectSummaryConstants';

const mockStore = configureMockStore([]);

const renderHeader = (comparisonPeriodFilter = 'Week Over Week') => {
  const store = mockStore({
    theme: { darkMode: false },
    weeklyProjectSummary: {
      projectFilter: 'One Community',
      dateRangeFilter: '',
      comparisonPeriodFilter,
    },
  });
  render(
    <Provider store={store}>
      <WeeklyProjectSummaryHeader handleSaveAsPDF={vi.fn()} />
    </Provider>,
  );
  return { store };
};

const dispatchedPayload = (store, type) =>
  store
    .getActions()
    .filter(action => action.type === type)
    .map(action => action.payload);

describe('WeeklyProjectSummaryHeader default comparison', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const setToday = isoDate => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(`${isoDate}T12:00:00`));
  };

  // The comparison dropdown now offers literal date ranges relative to whichever week is
  // selected (e.g. "Oct 18, 26 - Oct 24, 26"), not semantic types like "Week Over Week" —
  // see comparisonEnabled's comment in WeeklyProjectSummary.jsx. "No Comparison" is always
  // the first/default option, and any stale seeded value not in the current option list
  // (like the reducer's own "Week Over Week" default) gets corrected via a dispatch on
  // mount — redux-mock-store doesn't apply that dispatch back into the rendered state, so
  // the toggle button here still shows the seeded "Week Over Week" label, same as a real
  // store would for one render until the correction's dispatch is processed.
  it('defaults to the last full week with no comparison selected (mid-week)', () => {
    setToday('2026-11-06'); // Friday
    const { store } = renderHeader();

    expect(dispatchedPayload(store, SET_DATE_RANGE_FILTER)).toEqual(['Oct 25, 26 - Oct 31, 26']);
    expect(dispatchedPayload(store, SET_COMPARISON_PERIOD_FILTER)).toEqual(['No Comparison']);
    expect(screen.getByRole('button', { name: 'Week Over Week' })).toBeInTheDocument();
  });

  it('never uses the partial current week on a Saturday', () => {
    setToday('2026-11-07'); // Saturday, current week not finished
    const { store } = renderHeader();

    expect(dispatchedPayload(store, SET_DATE_RANGE_FILTER)).toEqual(['Oct 25, 26 - Oct 31, 26']);
  });

  it('moves to the just-completed week on a Sunday', () => {
    setToday('2026-11-08'); // Sunday
    const { store } = renderHeader();

    expect(dispatchedPayload(store, SET_DATE_RANGE_FILTER)).toEqual(['Nov 01, 26 - Nov 07, 26']);
  });

  it('lets users pick another comparison period', () => {
    setToday('2026-11-06');
    const { store } = renderHeader();

    fireEvent.click(screen.getByRole('button', { name: 'Week Over Week' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Oct 18, 26 - Oct 24, 26' }));

    expect(dispatchedPayload(store, SET_COMPARISON_PERIOD_FILTER)).toEqual([
      'No Comparison',
      'Oct 18, 26 - Oct 24, 26',
    ]);
  });
});
