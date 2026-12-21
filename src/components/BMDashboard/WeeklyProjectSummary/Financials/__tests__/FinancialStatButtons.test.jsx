import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import FinancialStatButtons from '../FinancialStatButtons';

// Only the HTTP boundary is replaced; the component and URL helpers run unchanged.
const names = '/api/bm/projectsNames';
const namedProjects = [
  { projectId: 'alpha', projectName: 'Alpha' },
  { projectId: 'beta', projectName: 'Beta' },
];
let overrides;
let financials;

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function reply(data, status = 200) {
  return { data, status };
}

function route(url) {
  const path = new URL(url, 'http://localhost').pathname;
  if (overrides.has(path)) {
    const value = overrides.get(path);
    if (value instanceof Error) return Promise.reject(value);
    return Promise.resolve(value);
  }
  if (path === names) return Promise.resolve(reply(namedProjects));
  const project = path.includes('/beta/') ? 'beta' : 'alpha';
  const values = financials[project];
  if (path.endsWith('/total-cost')) return Promise.resolve(reply({ totalCost: values.total }));
  if (path.endsWith('/costs')) {
    return Promise.resolve(
      reply({
        materialsCost: values.materials,
        laborCost: values.labor,
        equipmentCost: values.equipment,
      }),
    );
  }
  if (path.endsWith('/mom-changes')) return Promise.resolve(reply(values.mom));
  if (path.endsWith('/expenses'))
    return Promise.resolve(reply({ totalPlannedCost: values.budget }));
  return Promise.reject(new Error(`Unexpected HTTP request: ${path}`));
}

// RTL 10 uses the legacy React renderer; flush promise-driven effects explicitly.
async function flushRequests() {
  await act(async () => {
    await Promise.resolve();
  });
}

async function ready(props = {}) {
  render(<FinancialStatButtons {...props} />);
  await flushRequests();
  return screen.findByRole('button', { name: 'Total Project Cost' });
}

function expectCurrency(name, value) {
  const expected = new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
  expect(within(screen.getByRole('button', { name })).getByText(expected)).toBeInTheDocument();
}

beforeEach(() => {
  vi.stubEnv('REACT_APP_APIENDPOINT', '');
  overrides = new Map();
  financials = {
    alpha: { total: 1200, materials: 600, labor: 400, equipment: 200, budget: 1500, mom: {} },
    beta: { total: 2400, materials: 1200, labor: 800, equipment: 400, budget: 2000, mom: {} },
  };
  axios.get.mockReset();
  axios.get.mockImplementation(route);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('FinancialStatButtons loading and selection', () => {
  it('shows loading until financial requests finish', async () => {
    const total = deferred();
    overrides.set('/api/financials/project/alpha/total-cost', total.promise);
    render(<FinancialStatButtons />);
    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Total Project Cost' })).not.toBeInTheDocument();
    await act(async () => total.resolve(reply({ totalCost: 1200 })));
    await screen.findByRole('button', { name: 'Total Project Cost' });
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument();
  });

  it('renders the four accessible cost cards and selects the first named project', async () => {
    await ready();
    expect(screen.getByRole('combobox', { name: 'Project' })).toHaveValue('alpha');
    expect(screen.getAllByRole('button')).toHaveLength(4);
    expectCurrency('Total Project Cost', 1200);
    expectCurrency('Material Cost', 600);
    expectCurrency('Labor Cost', 400);
    expectCurrency('Equipment Cost', 200);
  });

  it('preserves an explicitly selected default project', async () => {
    await ready({ defaultProjectId: 'beta' });
    expect(screen.getByRole('combobox', { name: 'Project' })).toHaveValue('beta');
    expectCurrency('Total Project Cost', 2400);
    expect(axios.get).not.toHaveBeenCalledWith('/api/financials/project/alpha/total-cost');
  });

  it('loads all figures and budget for a newly selected project', async () => {
    await ready();
    fireEvent.change(screen.getByRole('combobox', { name: 'Project' }), {
      target: { value: 'beta' },
    });
    await screen.findByText('Near Limit (+20.0%)');
    expectCurrency('Total Project Cost', 2400);
    expectCurrency('Material Cost', 1200);
    expectCurrency('Labor Cost', 800);
    expectCurrency('Equipment Cost', 400);
    expect(axios.get).toHaveBeenCalledWith(expect.stringContaining('/bm/project/beta/expenses'));
  });

  it('filters invalid project entries and uses an ID when the project name is absent', async () => {
    overrides.set(names, reply([null, {}, { projectId: '' }, { projectId: 'alpha' }]));
    await ready();
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByRole('option', { name: 'alpha' })).toHaveValue('alpha');
  });

  it('supports changing the theme without refetching financial data', async () => {
    const { container, rerender } = render(<FinancialStatButtons darkMode={false} />);
    await flushRequests();
    await screen.findByRole('button', { name: 'Total Project Cost' });
    const calls = axios.get.mock.calls.length;
    // The theme is expressed as a class on the root rather than accessible text.
    // eslint-disable-next-line testing-library/no-node-access
    expect(container.firstChild.className).not.toMatch(/darkMode/);
    rerender(<FinancialStatButtons darkMode />);
    // eslint-disable-next-line testing-library/no-node-access
    expect(container.firstChild.className).toMatch(/darkMode/);
    expect(axios.get).toHaveBeenCalledTimes(calls);
  });

  it('ignores a late financial response from the previously selected project', async () => {
    const old = deferred();
    overrides.set('/api/financials/project/alpha/total-cost', old.promise);
    render(<FinancialStatButtons />);
    await screen.findByRole('option', { name: 'Beta' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Project' }), {
      target: { value: 'beta' },
    });
    await screen.findByRole('button', { name: 'Total Project Cost' });
    await act(async () => old.resolve(reply({ totalCost: 999999 })));
    expectCurrency('Total Project Cost', 2400);
  });

  it('ignores a late failure from the previous project', async () => {
    const old = deferred();
    overrides.set('/api/financials/project/alpha/total-cost', old.promise);
    render(<FinancialStatButtons />);
    await screen.findByRole('option', { name: 'Beta' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Project' }), {
      target: { value: 'beta' },
    });
    await screen.findByRole('button', { name: 'Total Project Cost' });
    await act(async () => old.reject(new Error('late failure')));
    expect(screen.queryByText('Failed to load financials')).not.toBeInTheDocument();
    expectCurrency('Total Project Cost', 2400);
  });

  it('does not request financials after project discovery finishes following unmount', async () => {
    const projects = deferred();
    overrides.set(names, projects.promise);
    const { unmount } = render(<FinancialStatButtons />);
    unmount();
    await act(async () => projects.resolve(reply(namedProjects)));
    expect(axios.get).toHaveBeenCalledTimes(1);
  });
});

describe('FinancialStatButtons project endpoint compatibility', () => {
  it('tries the legacy names endpoint after an HTTP failure', async () => {
    overrides.set(names, new Error('not found'));
    overrides.set('/bm/projectsNames', reply(namedProjects));
    await ready();
    expect(axios.get.mock.calls.slice(0, 2).map(([url]) => url)).toEqual([
      names,
      '/bm/projectsNames',
    ]);
  });

  it('continues endpoint discovery after a non-success status', async () => {
    overrides.set(names, reply({}, 404));
    overrides.set('/bm/projectsNames', reply(namedProjects));
    await ready();
    expect(screen.getByRole('option', { name: 'Alpha' })).toBeInTheDocument();
  });

  it.each([
    ['array', ['alpha']],
    ['projectIds', { projectIds: ['alpha'] }],
    ['ids', { ids: ['alpha'] }],
    ['projects', { projects: ['alpha'] }],
  ])('accepts the %s ID response shape', async (_name, payload) => {
    overrides.set(names, reply([]));
    overrides.set('/api/bm/projects-cost/ids', reply(payload));
    await ready();
    expect(screen.getByRole('option', { name: 'Project 1' })).toHaveValue('alpha');
  });

  it.each(['/bm/projects-cost/ids', '/api/projects-cost/ids', '/projects-cost/ids'])(
    'discovers projects through %s when earlier endpoints fail',
    async endpoint => {
      overrides.set(names, reply({ unexpected: true }));
      overrides.set(endpoint, reply(['alpha']));
      await ready();
      expect(screen.getByRole('combobox', { name: 'Project' })).toHaveValue('alpha');
      expect(axios.get).toHaveBeenCalledWith(endpoint);
    },
  );

  it.each(['', 'https://example.test', 'https://example.test/', 'https://example.test/api/'])(
    'builds financial and discovery URLs with API base %s',
    async base => {
      vi.stubEnv('REACT_APP_APIENDPOINT', base);
      // Normalize only this external test server's routes, retaining actual requested URLs.
      axios.get.mockImplementation(url => route(url.replace('https://example.test/api/', '/api/')));
      await ready();
      const prefix = base.replace(/\/$/, '');
      const expected = prefix.endsWith('/api')
        ? `${prefix}/financials`
        : `${prefix}/api/financials`;
      expect(axios.get).toHaveBeenCalledWith(`${expected}/project/alpha/total-cost`);
    },
  );

  it('documents indefinite loading when no projects are available', async () => {
    overrides.set(names, reply([]));
    overrides.set('/api/bm/projects-cost/ids', reply({}));
    render(<FinancialStatButtons />);
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('combobox', { name: 'Project' })).toHaveValue('');
    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Total Project Cost' })).not.toBeInTheDocument();
  });

  it('documents indefinite loading when every project discovery endpoint fails', async () => {
    overrides.set(names, new Error('offline'));
    render(<FinancialStatButtons />);
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(6));
    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(screen.queryByText('Failed to load projects')).not.toBeInTheDocument();
  });
});

describe('FinancialStatButtons financial values and failures', () => {
  it.each(['total-cost', 'costs', 'mom-changes'])(
    'shows an error and hides cards if %s fails',
    async endpoint => {
      overrides.set(`/api/financials/project/alpha/${endpoint}`, new Error('offline'));
      render(<FinancialStatButtons />);
      await flushRequests();
      await screen.findByText('Failed to load financials');
      expect(screen.queryByText('Loading…')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Total Project Cost' })).not.toBeInTheDocument();
    },
  );

  it('recovers from a financial failure when another project is selected', async () => {
    overrides.set('/api/financials/project/alpha/costs', new Error('offline'));
    render(<FinancialStatButtons />);
    await flushRequests();
    await screen.findByText('Failed to load financials');
    fireEvent.change(screen.getByRole('combobox', { name: 'Project' }), {
      target: { value: 'beta' },
    });
    await screen.findByRole('button', { name: 'Total Project Cost' });
    expect(screen.queryByText('Failed to load financials')).not.toBeInTheDocument();
  });

  it('keeps cost figures visible without a planned-budget response', async () => {
    axios.get.mockImplementation(url =>
      url.endsWith('/expenses') ? Promise.reject(new Error('not available')) : route(url),
    );
    await ready();
    expectCurrency('Total Project Cost', 1200);
    expect(screen.queryByText(/Budget|Limit|Slightly Over/)).not.toBeInTheDocument();
  });

  it.each([null, undefined, 'invalid', '1250.6', -150, 0])(
    'formats cost value %s without displaying NaN',
    async value => {
      Object.assign(financials.alpha, {
        total: value,
        materials: value,
        labor: value,
        equipment: value,
        budget: null,
      });
      await ready();
      const number = value == null || Number.isNaN(Number(value)) ? 0 : Number(value);
      ['Total Project Cost', 'Material Cost', 'Labor Cost', 'Equipment Cost'].forEach(name =>
        expectCurrency(name, number),
      );
    },
  );

  it('defaults missing financial response bodies to zero with no trend', async () => {
    ['total-cost', 'costs', 'mom-changes'].forEach(endpoint => {
      overrides.set(`/api/financials/project/alpha/${endpoint}`, {});
    });
    await ready();
    expectCurrency('Total Project Cost', 0);
    expectCurrency('Material Cost', 0);
    expectCurrency('Labor Cost', 0);
    expectCurrency('Equipment Cost', 0);
    expect(screen.queryByText(/[▲▼]/)).not.toBeInTheDocument();
  });

  it('uses the currency fallback when Intl formatting is unavailable', async () => {
    vi.spyOn(Intl, 'NumberFormat').mockImplementation(() => {
      throw new Error('unavailable');
    });
    financials.alpha.total = 1234.6;
    await ready();
    expect(
      within(screen.getByRole('button', { name: 'Total Project Cost' })).getByText('$1235'),
    ).toBeInTheDocument();
  });

  it.each([
    [1250, 'Over Budget (+25.0%)'],
    [1200, 'Near Limit (+20.0%)'],
    [1100, 'Slightly Over (+10.0%)'],
    [1000, 'On Budget (0.0%)'],
    [800, 'On Budget (-20.0%)'],
  ])('shows the correct budget boundary for total %s', async (total, badge) => {
    Object.assign(financials.alpha, { total, budget: 1000 });
    await ready();
    expect(screen.getByText(badge)).toBeInTheDocument();
  });

  it.each([null, undefined, 0, -1])(
    'omits budget status for unavailable/invalid budget %s',
    async budget => {
      financials.alpha.budget = budget;
      await ready();
      expect(screen.queryByText(/Budget|Limit|Slightly Over/)).not.toBeInTheDocument();
    },
  );

  it.each([
    [12.34, '▲ 12.3%'],
    [-4.56, '▼ 4.6%'],
    [0, '▼ 0.0%'],
  ])('shows equipment trend %s', async (change, expected) => {
    financials.alpha.mom = { equipmentCostChange: change };
    await ready();
    expect(
      within(screen.getByRole('button', { name: 'Equipment Cost' })).getByText(expected),
    ).toBeInTheDocument();
  });
});
