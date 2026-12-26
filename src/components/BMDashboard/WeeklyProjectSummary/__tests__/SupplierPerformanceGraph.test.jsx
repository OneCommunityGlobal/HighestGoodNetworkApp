import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyMiddleware, combineReducers, createStore } from 'redux';
import { Provider } from 'react-redux';
import thunk from 'redux-thunk';
import axios from 'axios';
import { toast } from 'react-toastify';
import { themeReducer } from '../../../../reducers/themeReducer';
import { ENDPOINTS } from '../../../../utils/URL';
import SupplierPerformanceGraph from '../SupplierPerformanceGraph';
import styles from '../SupplierPerformanceGraph.module.css';

const projects = [
  { _id: 'alpha', projectName: 'Alpha Project' },
  { _id: 'beta', projectName: 'Beta Project' },
];
const suppliers = [
  { supplierName: 'Reliable Supplies', onTimeDeliveryPercentage: 75 },
  { supplierName: 'Perfect Supplies', onTimeDeliveryPercentage: 100 },
];
const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};
const flushRequests = async () => {
  // RTL 10's legacy renderer needs promise-driven effects flushed explicitly.
  await act(async () => {
    await Promise.resolve();
  });
};
const setup = (props = {}, darkMode = false) => {
  const store = createStore(
    combineReducers({ theme: themeReducer }),
    { theme: { darkMode } },
    applyMiddleware(thunk),
  );
  return {
    store,
    ...render(
      <Provider store={store}>
        <SupplierPerformanceGraph {...props} />
      </Provider>,
    ),
  };
};
const mockResponses = (performance = suppliers, projectData = projects) => {
  axios.get.mockImplementation(url =>
    Promise.resolve({ data: url === ENDPOINTS.SUPPLIER_PROJECTS ? projectData : performance }),
  );
};
const performanceCalls = () =>
  axios.get.mock.calls.filter(([url]) => url !== ENDPOINTS.SUPPLIER_PROJECTS);
const requestedFilters = () => {
  const url = new URL(performanceCalls().slice(-1)[0][0]);
  return {
    path: url.pathname,
    project: url.searchParams.get('projectId'),
    start: url.searchParams.get('startDate'),
    end: url.searchParams.get('endDate'),
  };
};
const choose = async (label, option) => {
  fireEvent.keyDown(screen.getByLabelText(label), { key: 'ArrowDown' });
  fireEvent.click(screen.getByRole('option', { name: option, exact: true }));
  await flushRequests();
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2024-06-15T12:00:00Z'));
  mockResponses();
  // jsdom has no layout. Supply browser geometry, while keeping Recharts real.
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(420);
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
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function bounds() {
    const width = this.id === 'recharts_measurement_span' ? this.textContent.length * 7 : 800;
    const height = this.id === 'recharts_measurement_span' ? 16 : 420;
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

describe('SupplierPerformanceGraph loading and HTTP integration', () => {
  it('renders named filters and loading until the performance request finishes', async () => {
    const pending = deferred();
    axios.get.mockImplementation(url =>
      url === ENDPOINTS.SUPPLIER_PROJECTS ? Promise.resolve({ data: projects }) : pending.promise,
    );
    setup();
    expect(
      screen.getByRole('heading', { name: 'Supplier Performance by On-Time Delivery %' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Dates')).toBeInTheDocument();
    expect(screen.getByLabelText('Project')).toBeInTheDocument();
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    expect(screen.queryByText('No supplier performance data available.')).not.toBeInTheDocument();
    pending.resolve({ data: [] });
    await flushRequests();
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
    expect(screen.getByText('No supplier performance data available.')).toBeInTheDocument();
  });

  it('loads project choices and all-time supplier data through the real thunks and URLs', async () => {
    setup();
    await flushRequests();
    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.SUPPLIER_PROJECTS);
    expect(performanceCalls()).toHaveLength(1);
    expect(requestedFilters()).toEqual({
      path: '/api/suppliers/performance',
      project: 'all',
      start: '1970-01-01',
      end: '2024-06-15',
    });
    expect(screen.getByText('ALL')).toBeInTheDocument();
    expect(screen.getByText('ALL Projects')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByLabelText('Project'), { key: 'ArrowDown' });
    expect(screen.getByRole('option', { name: 'Alpha Project' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Beta Project' })).toBeInTheDocument();
  });

  it.each([[], null, undefined, { supplierName: 'Not an array' }])(
    'shows the empty state for a non-list/empty response: %s',
    async data => {
      mockResponses(data);
      // Passing undefined to the helper uses its default argument; set it explicitly.
      axios.get.mockImplementation(url =>
        Promise.resolve({ data: url === ENDPOINTS.SUPPLIER_PROJECTS ? projects : data }),
      );
      const onDataLoaded = vi.fn();
      setup({ onDataLoaded });
      await flushRequests();
      expect(screen.getByText('No supplier performance data available.')).toBeInTheDocument();
      expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
      expect(onDataLoaded).toHaveBeenCalledExactlyOnceWith(data);
    },
  );

  it.each([null, { projects }])(
    'keeps ALL Projects when the project response is not an array: %s',
    async data => {
      mockResponses([], data);
      setup();
      await flushRequests();
      fireEvent.keyDown(screen.getByLabelText('Project'), { key: 'ArrowDown' });
      expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual([
        'ALL Projects',
      ]);
    },
  );

  it('reports project lookup failure and lets a later filter fetch clear the error', async () => {
    const error = new Error('project lookup offline');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    axios.get.mockImplementation(url =>
      url === ENDPOINTS.SUPPLIER_PROJECTS
        ? Promise.reject(error)
        : Promise.resolve({ data: suppliers }),
    );
    setup();
    await flushRequests();
    expect(screen.getByText('Failed to load projects')).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith('Failed to fetch projects with supplier data');
    await choose('Dates', 'Last Year');
    expect(screen.queryByText('Failed to load projects')).not.toBeInTheDocument();
    expect(await screen.findByText('Reliable Supplies')).toBeInTheDocument();
    expect(
      axios.get.mock.calls.filter(([url]) => url === ENDPOINTS.SUPPLIER_PROJECTS),
    ).toHaveLength(1);
  });

  it('documents the existing swallowed performance failure as empty data with a toast', async () => {
    const error = new Error('performance offline');
    axios.get.mockImplementation(url =>
      url === ENDPOINTS.SUPPLIER_PROJECTS
        ? Promise.resolve({ data: projects })
        : Promise.reject(error),
    );
    const onDataLoaded = vi.fn();
    setup({ onDataLoaded });
    await flushRequests();
    expect(toast.error).toHaveBeenCalledWith('Failed to fetch supplier performance data');
    expect(screen.getByText('No supplier performance data available.')).toBeInTheDocument();
    expect(screen.queryByText('Failed to load supplier performance')).not.toBeInTheDocument();
    expect(onDataLoaded).toHaveBeenCalledExactlyOnceWith(undefined);
    mockResponses();
    await choose('Project', 'Alpha Project');
    expect(await screen.findByText('Reliable Supplies')).toBeInTheDocument();
    expect(onDataLoaded).toHaveBeenLastCalledWith(suppliers);
  });

  it('passes the original array to onDataLoaded after successful loading', async () => {
    const onDataLoaded = vi.fn();
    setup({ onDataLoaded });
    await flushRequests();
    expect(onDataLoaded).toHaveBeenCalledExactlyOnceWith(suppliers);
    expect(await screen.findByText('Reliable Supplies')).toBeInTheDocument();
  });

  it.each([null, 'not a function'])(
    'ignores an invalid optional callback: %s',
    async onDataLoaded => {
      setup({ onDataLoaded });
      await flushRequests();
      expect(await screen.findByText('Reliable Supplies')).toBeInTheDocument();
      expect(screen.queryByText('Failed to load supplier performance')).not.toBeInTheDocument();
    },
  );

  it('shows a performance error when the caller callback throws, then recovers', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const onDataLoaded = vi.fn().mockImplementationOnce(() => {
      throw new Error('consumer failed');
    });
    setup({ onDataLoaded });
    await flushRequests();
    expect(screen.getByText('Failed to load supplier performance')).toBeInTheDocument();
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
    expect(screen.queryByText('Reliable Supplies')).not.toBeInTheDocument();
    await choose('Dates', 'Last Year');
    expect(screen.queryByText('Failed to load supplier performance')).not.toBeInTheDocument();
    expect(await screen.findByText('Reliable Supplies')).toBeInTheDocument();
    expect(onDataLoaded).toHaveBeenCalledTimes(2);
  });
});

describe('supplier filters', () => {
  it.each([
    ['Last 30 Days', '2024-05-15'],
    ['Last 3 Months', '2024-03-15'],
    ['Last Year', '2023-06-15'],
  ])('uses the current calendar offset for %s', async (option, start) => {
    setup();
    await flushRequests();
    await choose('Dates', option);
    expect(requestedFilters()).toEqual({
      path: '/api/suppliers/performance',
      project: 'all',
      start,
      end: '2024-06-15',
    });
    expect(performanceCalls()).toHaveLength(2);
  });

  it('combines project/date filters and restores ALL choices', async () => {
    setup();
    await flushRequests();
    await choose('Project', 'Beta Project');
    expect(requestedFilters()).toEqual({
      path: '/api/suppliers/performance',
      project: 'beta',
      start: '1970-01-01',
      end: '2024-06-15',
    });
    await choose('Dates', 'Last 30 Days');
    expect(requestedFilters()).toEqual({
      path: '/api/suppliers/performance',
      project: 'beta',
      start: '2024-05-15',
      end: '2024-06-15',
    });
    await choose('Project', 'ALL Projects');
    await choose('Dates', 'ALL');
    expect(requestedFilters()).toEqual({
      path: '/api/suppliers/performance',
      project: 'all',
      start: '1970-01-01',
      end: '2024-06-15',
    });
    expect(
      axios.get.mock.calls.filter(([url]) => url === ENDPOINTS.SUPPLIER_PROJECTS),
    ).toHaveLength(1);
  });

  it('waits for replacement data while a changed-filter request is pending', async () => {
    const pending = deferred();
    const onDataLoaded = vi.fn();
    setup({ onDataLoaded });
    await flushRequests();
    axios.get.mockImplementation(() => pending.promise);
    await choose('Project', 'Alpha Project');
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    expect(screen.queryByText('Reliable Supplies')).not.toBeInTheDocument();
    pending.resolve({ data: [{ supplierName: 'Alpha Supplier', onTimeDeliveryPercentage: 50 }] });
    await flushRequests();
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
    expect(await screen.findByText('Alpha Supplier')).toBeInTheDocument();
    expect(screen.queryByText('Reliable Supplies')).not.toBeInTheDocument();
    expect(onDataLoaded).toHaveBeenLastCalledWith([
      { supplierName: 'Alpha Supplier', onTimeDeliveryPercentage: 50 },
    ]);
  });
});

describe('real chart rendering and theme', () => {
  it('renders supplier names, axis titles and percent labels including zero and 100', async () => {
    mockResponses([
      { supplierName: 'No Deliveries On Time', onTimeDeliveryPercentage: 0 },
      { supplierName: 'All Deliveries On Time', onTimeDeliveryPercentage: 100 },
    ]);
    setup();
    await flushRequests();
    expect(await screen.findByText('No Deliveries On Time')).toBeInTheDocument();
    expect(screen.getByText('All Deliveries On Time')).toBeInTheDocument();
    expect(screen.getByText('Supplier Name')).toBeInTheDocument();
    expect(screen.getByText('On-time performance (%)')).toBeInTheDocument();
    expect(
      await screen.findByText('0%', { selector: 'tspan' }, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(screen.getByText('100%', { selector: 'tspan' })).toBeInTheDocument();
  });

  it('renders and dismisses the real custom tooltip on chart hover', async () => {
    mockResponses([suppliers[0]]);
    const { container } = setup();
    await flushRequests();
    expect(await screen.findByText('Reliable Supplies')).toBeInTheDocument();
    // Recharts exposes no role for its mouse-coordinate surface.
    /* eslint-disable testing-library/no-node-access, testing-library/no-container */
    const chart = container.querySelector('.recharts-wrapper');
    /* eslint-enable testing-library/no-node-access, testing-library/no-container */
    fireEvent.mouseMove(chart, { clientX: 350, clientY: 100 });
    expect(await screen.findByText('On-Time Delivery: 75%')).toBeInTheDocument();
    fireEvent.mouseLeave(chart);
    await waitFor(() =>
      expect(screen.queryByText('On-Time Delivery: 75%')).not.toBeInTheDocument(),
    );
  });

  it.each([false, true])(
    'uses theme-specific chart labels and a custom height (dark: %s)',
    async darkMode => {
      const { container } = setup({ height: 560 }, darkMode);
      await flushRequests();
      const supplierLabel = await screen.findByText('Reliable Supplies');
      // SVG tick color is applied to the parent text element, not its tspan.
      /* eslint-disable testing-library/no-node-access */
      expect(supplierLabel.closest('text')).toHaveAttribute('fill', darkMode ? '#e0e0e0' : '#333');
      /* eslint-enable testing-library/no-node-access */
      expect(
        await screen.findByText('75%', { selector: 'tspan' }, { timeout: 3000 }),
      ).toBeInTheDocument();
      /* eslint-disable testing-library/no-node-access, testing-library/no-container */
      expect(container.querySelector('.recharts-responsive-container')).toHaveStyle({
        height: '560px',
      });
      expect(
        container
          .querySelector(`.${styles['supplier-performance-card']}`)
          .classList.contains(styles['supplier-performance-dark-mode']),
      ).toBe(darkMode);
      /* eslint-enable testing-library/no-node-access, testing-library/no-container */
    },
  );
});

describe('controlled inputs and asynchronous updates', () => {
  it('renders performance while projects are still loading, then populates the choices', async () => {
    const pending = deferred();
    axios.get.mockImplementation(url =>
      url === ENDPOINTS.SUPPLIER_PROJECTS ? pending.promise : Promise.resolve({ data: suppliers }),
    );
    setup();
    await flushRequests();
    expect(await screen.findByText('Reliable Supplies')).toBeInTheDocument();
    pending.resolve({ data: projects });
    await flushRequests();
    await choose('Project', 'Alpha Project');
    expect(requestedFilters().project).toBe('alpha');
  });

  it('updates chart theme through the real Redux store without refetching data', async () => {
    const { store, container } = setup();
    await flushRequests();
    expect(await screen.findByText('Reliable Supplies')).toBeInTheDocument();
    act(() => {
      store.dispatch({ type: 'SET_THEME', payload: true });
    });
    /* eslint-disable testing-library/no-node-access, testing-library/no-container */
    expect(container.querySelector(`.${styles['supplier-performance-card']}`)).toHaveClass(
      styles['supplier-performance-dark-mode'],
    );
    expect(screen.getByText('Reliable Supplies').closest('text')).toHaveAttribute(
      'fill',
      '#e0e0e0',
    );
    /* eslint-enable testing-library/no-node-access, testing-library/no-container */
    expect(performanceCalls()).toHaveLength(1);
  });

  it('reloads for a replaced callback and delivers results to the new callback', async () => {
    const first = vi.fn();
    const second = vi.fn();
    const { store, rerender } = setup({ onDataLoaded: first });
    await flushRequests();
    rerender(
      <Provider store={store}>
        <SupplierPerformanceGraph onDataLoaded={second} />
      </Provider>,
    );
    await flushRequests();
    expect(first).toHaveBeenCalledExactlyOnceWith(suppliers);
    expect(second).toHaveBeenCalledExactlyOnceWith(suppliers);
    expect(performanceCalls()).toHaveLength(2);
    expect(
      axios.get.mock.calls.filter(([url]) => url === ENDPOINTS.SUPPLIER_PROJECTS),
    ).toHaveLength(1);
  });

  it('uses the default height and accepts a later custom height without a reload', async () => {
    const { store, container, rerender } = setup();
    await flushRequests();
    /* eslint-disable testing-library/no-node-access, testing-library/no-container */
    expect(container.querySelector('.recharts-responsive-container')).toHaveStyle({
      height: '420px',
    });
    rerender(
      <Provider store={store}>
        <SupplierPerformanceGraph height={300} />
      </Provider>,
    );
    expect(container.querySelector('.recharts-responsive-container')).toHaveStyle({
      height: '300px',
    });
    /* eslint-enable testing-library/no-node-access, testing-library/no-container */
    await flushRequests();
    expect(performanceCalls()).toHaveLength(1);
  });

  it.each([
    ['2024-01-15T12:00:00Z', 'Last 30 Days', '2023-12-15', '2024-01-15'],
    ['2024-01-15T12:00:00Z', 'Last 3 Months', '2023-10-15', '2024-01-15'],
  ])('crosses the calendar year for clock %s and option %s', async (clock, option, start, end) => {
    vi.setSystemTime(new Date(clock));
    setup();
    await flushRequests();
    await choose('Dates', option);
    expect(requestedFilters()).toEqual({
      path: '/api/suppliers/performance',
      project: 'all',
      start,
      end,
    });
  });
});
