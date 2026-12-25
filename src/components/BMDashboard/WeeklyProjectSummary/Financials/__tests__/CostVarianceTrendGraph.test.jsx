import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { combineReducers, createStore } from 'redux';
import { Provider } from 'react-redux';
import { themeReducer } from '../../../../../reducers/themeReducer';
import CostVarianceTrendGraph from '../CostVarianceTrendGraph';
import styles from '../CostVarianceTrendGraph.module.css';

// Exercise the real component, chart, dropdowns and date picker.
const setup = (darkMode = false) => {
  const store = createStore(combineReducers({ theme: themeReducer }), { theme: { darkMode } });
  return {
    store,
    ...render(
      <Provider store={store}>
        <CostVarianceTrendGraph />
      </Provider>,
    ),
  };
};
const finishLoading = () => {
  act(() => {
    vi.advanceTimersByTime(300);
  });
  act(() => {
    vi.advanceTimersByTime(2000);
  });
};
const choose = (index, name) => {
  // The existing Project/Category captions are divs without associated labels.
  const input = screen.getAllByRole('combobox')[index];
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  fireEvent.click(screen.getByRole('option', { name, exact: true }));
};
const bars = container => {
  // Recharts bar groups have no accessible role; inspect their real SVG output.
  /* eslint-disable testing-library/no-node-access, testing-library/no-container */
  return Array.from(container.querySelectorAll('.recharts-bar-rectangle'));
  /* eslint-enable testing-library/no-node-access, testing-library/no-container */
};

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      'Date',
      'setTimeout',
      'clearTimeout',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'performance',
    ],
  });
  vi.setSystemTime(new Date('2026-06-15T12:00:00Z'));
  // Supply missing jsdom browser geometry without mocking the chart library.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback) {
        this.callback = callback;
      }
      observe(target) {
        this.callback([{ target, contentRect: { width: 800, height: 420 } }]);
      }
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(420);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function bounds() {
    const isMeasurement = this.id === 'recharts_measurement_span';
    const width = isMeasurement ? this.textContent.length * 7 : 800;
    const height = isMeasurement ? 16 : 420;
    return {
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: width,
      bottom: height,
      width,
      height,
      toJSON: () => ({}),
    };
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('CostVarianceTrendGraph loading and chart foundation', () => {
  it('shows the title and loading state before data becomes available', () => {
    const { container } = setup();
    expect(screen.getByRole('heading', { name: 'Cost Variance Trend' })).toBeInTheDocument();
    expect(screen.getByText('Loading trend data...')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(bars(container)).toHaveLength(0);
    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(screen.getByText('Loading trend data...')).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByText('Loading trend data...')).not.toBeInTheDocument();
    expect(screen.getAllByRole('combobox')).toHaveLength(2);
  });

  it('cancels the pending load when unmounted', () => {
    const { unmount } = setup();
    const pending = vi.getTimerCount();
    expect(pending).toBeGreaterThan(0);
    unmount();
    expect(vi.getTimerCount()).toBe(pending - 1);
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.queryByText('Cost Variance Trend')).not.toBeInTheDocument();
  });

  it('renders all twenty embedded sample records with legends and date inputs', () => {
    const { container } = setup();
    finishLoading();
    expect(bars(container)).toHaveLength(20);
    expect(screen.getByText('Over Budget Risk (+ Variance)')).toBeInTheDocument();
    expect(screen.getByText('Budget Savings (- Variance)')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Start Date')).toHaveValue('');
    expect(screen.getByPlaceholderText('End Date')).toHaveValue('');
    expect(
      screen.queryByText('No data available for the selected filters.'),
    ).not.toBeInTheDocument();
    // The source uses built-in sample data, not a live backend request.
    expect(screen.getAllByText('ALL', { selector: '.select__single-value' })).toHaveLength(2);
  });

  it('builds unique project choices with ALL first', () => {
    setup();
    finishLoading();
    fireEvent.keyDown(screen.getAllByRole('combobox')[0], { key: 'ArrowDown' });
    expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual([
      'ALL',
      'Project A',
      'Project B',
      'Project C',
    ]);
  });

  it('builds unique category choices with ALL first', () => {
    setup();
    finishLoading();
    fireEvent.keyDown(screen.getAllByRole('combobox')[1], { key: 'ArrowDown' });
    expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual([
      'ALL',
      'Plumbing',
      'Electrical',
      'Structural',
      'Mechanical',
    ]);
  });
});

describe('CostVarianceTrendGraph project and category filters', () => {
  it.each([
    ['Project A', 7],
    ['Project B', 7],
    ['Project C', 6],
  ])('filters the chart to %s (%s records)', (project, count) => {
    const { container } = setup();
    finishLoading();
    choose(0, project);
    expect(bars(container)).toHaveLength(count);
    expect(screen.getByText(project, { selector: '.select__single-value' })).toBeInTheDocument();
  });

  it.each([
    ['Plumbing', 6],
    ['Electrical', 5],
    ['Structural', 5],
    ['Mechanical', 4],
  ])('filters the chart to %s (%s records)', (category, count) => {
    const { container } = setup();
    finishLoading();
    choose(1, category);
    expect(bars(container)).toHaveLength(count);
    expect(screen.getByText(category, { selector: '.select__single-value' })).toBeInTheDocument();
  });

  it('combines filters and restores their ALL choices independently', () => {
    const { container } = setup();
    finishLoading();
    choose(0, 'Project A');
    choose(1, 'Plumbing');
    expect(bars(container)).toHaveLength(2);
    choose(0, 'ALL');
    expect(bars(container)).toHaveLength(6);
    expect(screen.getByText('Plumbing', { selector: '.select__single-value' })).toBeInTheDocument();
    choose(1, 'ALL');
    expect(bars(container)).toHaveLength(20);
  });

  it('keeps category options available after filtering the project', () => {
    setup();
    finishLoading();
    choose(0, 'Project C');
    fireEvent.keyDown(screen.getAllByRole('combobox')[1], { key: 'ArrowDown' });
    expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual([
      'ALL',
      'Plumbing',
      'Electrical',
      'Structural',
      'Mechanical',
    ]);
  });
});

const enterDate = (name, value) => {
  const input = screen.getByPlaceholderText(name);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
};
const clearDate = name => {
  // Each real date picker exposes the same Close button label; scope by its input.
  /* eslint-disable testing-library/no-node-access */
  const wrapper = screen.getByPlaceholderText(name).closest('.react-datepicker__input-container');
  /* eslint-enable testing-library/no-node-access */
  fireEvent.click(within(wrapper).getByRole('button', { name: 'Close', exact: true }));
};
const hoverChart = (container, index = null) => {
  // Let the real bar animation settle after a filter change.
  act(() => {
    vi.advanceTimersByTime(2000);
  });
  // Read SVG coordinates from the real chart; don't invoke tooltip internals.
  /* eslint-disable testing-library/no-node-access, testing-library/no-container */
  const chart = container.querySelector('.recharts-wrapper');
  const shape = index === null ? null : bars(container)[index].querySelector('path');
  const x = shape ? Number(shape.getAttribute('x')) + Number(shape.getAttribute('width')) / 2 : 350;
  /* eslint-enable testing-library/no-node-access, testing-library/no-container */
  fireEvent.mouseMove(chart, { clientX: x, clientY: 150 });
  act(() => {
    vi.advanceTimersByTime(20);
  });
  return chart;
};

describe('CostVarianceTrendGraph date ranges and empty-state recovery', () => {
  it('includes the start date and excludes earlier sample records', () => {
    const { container } = setup();
    finishLoading();
    enterDate('Start Date', '05/08/2026');
    expect(screen.getByPlaceholderText('Start Date')).toHaveValue('05/08/2026');
    expect(bars(container)).toHaveLength(15);
    hoverChart(container, 0);
    expect(screen.getByText('Date: May 08, 2026')).toBeInTheDocument();
  });

  it('includes the end date and excludes later sample records', () => {
    const { container } = setup();
    finishLoading();
    enterDate('End Date', '05/05/2026');
    expect(bars(container)).toHaveLength(5);
    hoverChart(container, 4);
    expect(screen.getByText('Date: May 05, 2026')).toBeInTheDocument();
  });

  it('combines both date boundaries and includes their endpoints', () => {
    const { container } = setup();
    finishLoading();
    enterDate('Start Date', '05/08/2026');
    enterDate('End Date', '05/12/2026');
    expect(bars(container)).toHaveLength(5);
    hoverChart(container, 0);
    expect(screen.getByText('Date: May 08, 2026')).toBeInTheDocument();
    hoverChart(container, 4);
    expect(screen.getByText('Date: May 12, 2026')).toBeInTheDocument();
  });

  it('combines dates with project and category filters', () => {
    const { container } = setup();
    finishLoading();
    choose(0, 'Project A');
    choose(1, 'Plumbing');
    enterDate('Start Date', '05/02/2026');
    enterDate('End Date', '05/17/2026');
    expect(bars(container)).toHaveLength(1);
    hoverChart(container);
    expect(screen.getByText('Date: May 17, 2026')).toBeInTheDocument();
    expect(screen.getByText('Variance: $-100')).toBeInTheDocument();
  });

  it('supports a same-day interval and a zero-variance result', () => {
    const { container } = setup();
    finishLoading();
    enterDate('Start Date', '05/24/2026');
    enterDate('End Date', '05/24/2026');
    expect(bars(container)).toHaveLength(1);
    hoverChart(container);
    expect(screen.getByText('Date: May 24, 2026')).toBeInTheDocument();
    expect(screen.getByText('Variance: $0')).toBeInTheDocument();
  });

  it('shows an empty state and restores data after clearing both dates', () => {
    const { container } = setup();
    finishLoading();
    enterDate('Start Date', '06/01/2026');
    enterDate('End Date', '06/02/2026');
    expect(screen.getByText('No data available for the selected filters.')).toBeInTheDocument();
    expect(bars(container)).toHaveLength(0);
    clearDate('Start Date');
    expect(screen.getByPlaceholderText('Start Date')).toHaveValue('');
    expect(screen.getByPlaceholderText('End Date')).toHaveValue('06/02/2026');
    expect(bars(container)).toHaveLength(20);
    clearDate('End Date');
    expect(screen.getByPlaceholderText('End Date')).toHaveValue('');
    expect(
      screen.queryByText('No data available for the selected filters.'),
    ).not.toBeInTheDocument();
    expect(bars(container)).toHaveLength(20);
  });

  it('clears the end independently while retaining the start boundary', () => {
    const { container } = setup();
    finishLoading();
    enterDate('Start Date', '05/08/2026');
    enterDate('End Date', '05/12/2026');
    clearDate('End Date');
    expect(screen.getByPlaceholderText('Start Date')).toHaveValue('05/08/2026');
    expect(screen.getByPlaceholderText('End Date')).toHaveValue('');
    expect(bars(container)).toHaveLength(15);
  });

  it('shows empty data for a valid project/category/date combination with no match', () => {
    const { container } = setup();
    finishLoading();
    choose(0, 'Project C');
    choose(1, 'Mechanical');
    enterDate('Start Date', '05/10/2026');
    enterDate('End Date', '05/20/2026');
    expect(screen.getByText('No data available for the selected filters.')).toBeInTheDocument();
    choose(1, 'Structural');
    expect(bars(container)).toHaveLength(1);
    expect(
      screen.queryByText('No data available for the selected filters.'),
    ).not.toBeInTheDocument();
  });

  it('does not apply an invalid manually typed date to the chart', () => {
    const { container } = setup();
    finishLoading();
    enterDate('Start Date', 'not a date');
    expect(bars(container)).toHaveLength(20);
  });
});

describe('CostVarianceTrendGraph real tooltip, values and chronology', () => {
  it.each([
    ['05/01/2026', 'May 01, 2026', '$1,000', '$1,200', 'Variance: +$200'],
    ['05/02/2026', 'May 02, 2026', '$1,500', '$1,300', 'Variance: $-200'],
    ['05/24/2026', 'May 24, 2026', '$2,800', '$2,800', 'Variance: $0'],
  ])(
    'displays planned, actual and signed variance for %s',
    (date, label, planned, actual, variance) => {
      const { container } = setup();
      finishLoading();
      enterDate('Start Date', date);
      enterDate('End Date', date);
      const chart = hoverChart(container);
      expect(screen.getByText(`Date: ${label}`)).toBeInTheDocument();
      expect(screen.getByText('Planned:')).toHaveTextContent(`Planned: ${planned}`);
      expect(screen.getByText('Actual:')).toHaveTextContent(`Actual: ${actual}`);
      expect(screen.getByText(variance)).toBeInTheDocument();
      fireEvent.mouseLeave(chart);
      expect(screen.queryByText(variance)).not.toBeInTheDocument();
    },
  );

  it('keeps filtered bar dates in ascending chronological order', () => {
    const { container } = setup();
    finishLoading();
    choose(0, 'Project A');
    choose(1, 'Plumbing');
    hoverChart(container, 0);
    expect(screen.getByText('Date: May 01, 2026')).toBeInTheDocument();
    hoverChart(container, 1);
    expect(screen.getByText('Date: May 17, 2026')).toBeInTheDocument();
  });
});

describe('CostVarianceTrendGraph themes and dropdown interaction', () => {
  it.each([false, true])(
    'uses over/under colors, tooltip classes and date styling (dark: %s)',
    darkMode => {
      const { container } = setup(darkMode);
      finishLoading();
      // Theme classes and bar fills are public styling output with no accessible role.
      /* eslint-disable testing-library/no-node-access, testing-library/no-container */
      expect(
        container.querySelector(`.${styles.varianceContainer}`).classList.contains(styles.darkMode),
      ).toBe(darkMode);
      expect(
        screen.getByPlaceholderText('Start Date').classList.contains(styles.darkDateInput),
      ).toBe(darkMode);
      expect(bars(container)[0].querySelector('path')).toHaveAttribute(
        'fill',
        darkMode ? '#ff4444' : '#e74c3c',
      );
      expect(bars(container)[1].querySelector('path')).toHaveAttribute(
        'fill',
        darkMode ? '#4ade80' : '#2ecc71',
      );
      /* eslint-enable testing-library/no-node-access, testing-library/no-container */
      hoverChart(container, 0);
      expect(screen.getByText('Variance: +$200')).toHaveClass(
        darkMode ? styles.varianceOverDark : styles.varianceOverLight,
      );
      hoverChart(container, 1);
      expect(screen.getByText('Variance: $-200')).toHaveClass(
        darkMode ? styles.varianceUnderDark : styles.varianceUnderLight,
      );
    },
  );

  it('updates the theme through Redux while preserving selected filters', () => {
    const { container, store } = setup();
    finishLoading();
    choose(0, 'Project A');
    act(() => {
      store.dispatch({ type: 'SET_THEME', payload: true });
    });
    expect(bars(container)).toHaveLength(7);
    expect(
      screen.getByText('Project A', { selector: '.select__single-value' }),
    ).toBeInTheDocument();
    /* eslint-disable testing-library/no-node-access, testing-library/no-container */
    expect(container.querySelector(`.${styles.varianceContainer}`)).toHaveClass(styles.darkMode);
    /* eslint-enable testing-library/no-node-access, testing-library/no-container */
    expect(screen.queryByText('Loading trend data...')).not.toBeInTheDocument();
  });

  it.each([false, true])('styles selected and focused options for dark=%s', darkMode => {
    setup(darkMode);
    finishLoading();
    const input = screen.getAllByRole('combobox')[0];
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getByRole('option', { name: 'ALL', exact: true })).toHaveStyle({
      backgroundColor: darkMode ? '#e8a71c' : '#0d55b3',
      color: darkMode ? '#000' : '#fff',
    });
    const option = screen.getByRole('option', { name: 'Project A', exact: true });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(option).toHaveStyle({ backgroundColor: darkMode ? '#3a506b' : '#f0f0f0' });
    expect(screen.getByRole('option', { name: 'Project B', exact: true })).toHaveStyle({
      backgroundColor: darkMode ? '#253342' : '#fff',
    });
    fireEvent.click(option);
    expect(
      screen.getByText('Project A', { selector: '.select__single-value' }),
    ).toBeInTheDocument();
  });
});
