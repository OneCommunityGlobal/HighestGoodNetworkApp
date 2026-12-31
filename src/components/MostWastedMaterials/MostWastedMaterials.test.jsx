import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import httpService from '~/services/httpService';
import { ENDPOINTS } from '~/utils/URL';
import MostWastedMaterials from './MostWastedMaterials';

vi.mock('~/services/httpService', () => ({ default: { get: vi.fn() } }));
const theme = vi.hoisted(() => ({ darkMode: false }));
const chartProps = vi.hoisted(() => ({ axis: null, tooltip: null }));
vi.mock('react-redux', () => ({
  useSelector: selector => selector({ theme }),
}));
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }) => <div>{children}</div>,
  BarChart: ({ data, children }) => (
    <div>
      <output aria-label="Chart rows">{JSON.stringify(data)}</output>
      {children}
    </div>
  ),
  Bar: ({ children }) => <div>{children}</div>,
  XAxis: props => {
    chartProps.axis = props;
    return null;
  },
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: props => {
    chartProps.tooltip = props;
    return React.cloneElement(props.content, {
      active: true,
      payload: [{ value: 33.33 }],
      label: 'Concrete',
    });
  },
  LabelList: () => null,
}));

const rows = [
  {
    materialId: 'a',
    materialName: 'Concrete',
    totalUsed: 2,
    totalWasted: 1,
    wastagePercentage: 33.33,
  },
  { materialId: 'b', materialName: 'Steel', totalUsed: 4, totalWasted: 0, wastagePercentage: 0 },
];
const projects = [{ _id: 'actual-project-id', name: 'Actual Project' }];
const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};
const chartRows = () => JSON.parse(screen.getByLabelText('Chart rows').textContent);

beforeEach(() => {
  vi.clearAllMocks();
  theme.darkMode = false;
  httpService.get.mockImplementation(url =>
    Promise.resolve({ data: url === ENDPOINTS.BM_PROJECTS ? projects : rows }),
  );
});
afterEach(() => vi.restoreAllMocks());

it('renders backend percentages and actual projects with combined optional filters', async () => {
  render(<MostWastedMaterials />);
  expect(screen.getByText('Loading material data...')).toBeInTheDocument();
  await screen.findByLabelText('Chart rows');
  expect(chartRows()).toEqual(rows);
  expect(screen.getByText('Waste: 33.33%')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Project Filter' }));
  fireEvent.click(screen.getByRole('option', { name: 'Actual Project' }));
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '01/01/2026' } });
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '12/01/2026' } });
  await waitFor(() =>
    expect(httpService.get).toHaveBeenLastCalledWith(
      ENDPOINTS.BM_MOST_WASTED_MATERIALS,
      expect.objectContaining({
        params: { projectId: 'actual-project-id', startDate: '2026-01-01', endDate: '2026-12-01' },
        signal: expect.any(AbortSignal),
      }),
    ),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Project Filter' }));
  fireEvent.click(screen.getByRole('option', { name: 'All Projects' }));
  await waitFor(() =>
    expect(httpService.get).toHaveBeenLastCalledWith(
      ENDPOINTS.BM_MOST_WASTED_MATERIALS,
      expect.objectContaining({ params: { startDate: '2026-01-01', endDate: '2026-12-01' } }),
    ),
  );
});

it.each(['From', 'To'])(
  'blocks requests when %s is cleared and resumes after restoring it',
  async field => {
    render(<MostWastedMaterials />);
    await screen.findByLabelText('Chart rows');
    const input = screen.getByLabelText(field);
    const originalDate = input.value;
    const count = httpService.get.mock.calls.length;

    fireEvent.change(input, { target: { value: '' } });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Enter a valid date range to view material data.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Chart rows')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export CSV' })).toBeDisabled();
    expect(httpService.get).toHaveBeenCalledTimes(count);

    fireEvent.change(input, { target: { value: originalDate } });
    await screen.findByLabelText('Chart rows');
    expect(httpService.get).toHaveBeenCalledTimes(count + 1);
    expect(httpService.get).toHaveBeenLastCalledWith(
      ENDPOINTS.BM_MOST_WASTED_MATERIALS,
      expect.objectContaining({
        params: {
          startDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          endDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        },
      }),
    );
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(
      screen.queryByText('Enter a valid date range to view material data.'),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export CSV' })).toBeEnabled();
  },
);

it('sorts and limits real rows without refetching', async () => {
  render(<MostWastedMaterials />);
  await screen.findByLabelText('Chart rows');
  fireEvent.change(screen.getByLabelText('Top N'), { target: { value: '1' } });
  expect(chartRows()).toEqual([rows[0]]);
  fireEvent.click(screen.getByTitle('Toggle sort order'));
  expect(chartRows()).toEqual([rows[1]]);
  expect(httpService.get).toHaveBeenCalledTimes(2);
});

it('shows empty data and disables CSV', async () => {
  httpService.get.mockResolvedValue({ data: [] });
  render(<MostWastedMaterials />);
  await screen.findByText('No data for the selected filters.');
  expect(screen.getByRole('button', { name: 'Export CSV' })).toBeDisabled();
});

it('retries material failures without falling back to mock data', async () => {
  httpService.get.mockImplementation(url =>
    url === ENDPOINTS.BM_PROJECTS
      ? Promise.resolve({ data: projects })
      : Promise.reject(new Error('Network error')),
  );
  render(<MostWastedMaterials />);
  await screen.findByRole('alert');
  expect(screen.queryByLabelText('Chart rows')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Export CSV' })).toBeDisabled();
  httpService.get.mockResolvedValue({ data: rows });
  fireEvent.click(screen.getByRole('button', { name: 'Retry materials' }));
  await screen.findByLabelText('Chart rows');
  expect(chartRows()).toEqual(rows);
});

it('handles project failures independently and retries', async () => {
  httpService.get.mockImplementation(url =>
    url === ENDPOINTS.BM_PROJECTS
      ? Promise.reject(new Error('Projects failed'))
      : Promise.resolve({ data: rows }),
  );
  render(<MostWastedMaterials />);
  await screen.findByText('Unable to load projects.');
  await screen.findByLabelText('Chart rows');
  httpService.get.mockResolvedValue({ data: projects });
  fireEvent.click(screen.getByRole('button', { name: 'Retry projects' }));
  await waitFor(() =>
    expect(screen.queryByText('Unable to load projects.')).not.toBeInTheDocument(),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Project Filter' }));
  expect(screen.getByRole('option', { name: 'Actual Project' })).toBeInTheDocument();
});

it.each(['resolve', 'reject'])('ignores stale request %s after filters change', async outcome => {
  const oldRequest = deferred();
  let count = 0;
  httpService.get.mockImplementation(url => {
    if (url === ENDPOINTS.BM_PROJECTS) return Promise.resolve({ data: projects });
    count += 1;
    return count === 1 ? oldRequest.promise : Promise.resolve({ data: [rows[1]] });
  });
  render(<MostWastedMaterials />);
  const oldSignal = httpService.get.mock.calls.find(
    ([url]) => url === ENDPOINTS.BM_MOST_WASTED_MATERIALS,
  )[1].signal;
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '01/01/2026' } });
  await screen.findByLabelText('Chart rows');
  expect(oldSignal.aborted).toBe(true);
  await act(async () => {
    if (outcome === 'resolve') oldRequest.resolve({ data: rows });
    else oldRequest.reject(new Error('Old error'));
  });
  expect(chartRows()).toEqual([rows[1]]);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('exports visible real rows with CSV escaping', async () => {
  const quoted = { ...rows[0], materialName: 'Concrete, "grade A"' };
  httpService.get.mockImplementation(url =>
    Promise.resolve({ data: url === ENDPOINTS.BM_PROJECTS ? projects : [quoted, rows[1]] }),
  );
  const createURL = vi.fn(() => 'blob:test');
  const revokeURL = vi.fn();
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: createURL, revokeObjectURL: revokeURL }),
  );
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  render(<MostWastedMaterials />);
  await screen.findByLabelText('Chart rows');
  fireEvent.change(screen.getByLabelText('Top N'), { target: { value: '1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
  const csv = await new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsText(createURL.mock.calls[0][0]);
  });
  expect(csv).toBe(
    'materialId,materialName,totalUsed,totalWasted,wastagePercentage\n"a","Concrete, ""grade A""","2","1","33.33"',
  );
  expect(revokeURL).toHaveBeenCalledWith('blob:test');
});

it.each(['01/0', '02/30/2026', '02/29/2025', 'invalid', '2026-01-01'])(
  'blocks malformed or incomplete manual date %s and recovers',
  async value => {
    render(<MostWastedMaterials />);
    await screen.findByLabelText('Chart rows');
    const count = httpService.get.mock.calls.length;
    fireEvent.change(screen.getByLabelText('From'), { target: { value } });
    expect(screen.getByLabelText('From')).toHaveValue(value);
    expect(screen.getByText('Enter a valid date range to view material data.')).toBeInTheDocument();
    expect(screen.queryByText('No data for the selected filters.')).not.toBeInTheDocument();
    expect(screen.getByText('Enter a valid date in MM/DD/YYYY format.')).toBeInTheDocument();
    expect(screen.getByLabelText('From')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('button', { name: 'Export CSV' })).toBeDisabled();
    expect(screen.queryByLabelText('Chart rows')).not.toBeInTheDocument();
    expect(httpService.get).toHaveBeenCalledTimes(count);
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '02/29/2024' } });
    await screen.findByLabelText('Chart rows');
    expect(httpService.get).toHaveBeenLastCalledWith(
      ENDPOINTS.BM_MOST_WASTED_MATERIALS,
      expect.objectContaining({ params: expect.objectContaining({ startDate: '2024-02-29' }) }),
    );
    expect(screen.queryByText('Enter a valid date in MM/DD/YYYY format.')).not.toBeInTheDocument();
  },
);

it('blocks reversed dates including changes to other filters until repaired', async () => {
  render(<MostWastedMaterials />);
  await screen.findByLabelText('Chart rows');
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '12/31/2023' } });
  const count = httpService.get.mock.calls.length;
  expect(screen.getByText('To date must be on or after From date.')).toBeInTheDocument();
  expect(screen.getByText('Enter a valid date range to view material data.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Project Filter' }));
  fireEvent.click(screen.getByRole('option', { name: 'Actual Project' }));
  expect(httpService.get).toHaveBeenCalledTimes(count);
  expect(screen.getByRole('button', { name: 'Export CSV' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '01/01/2024' } });
  await screen.findByLabelText('Chart rows');
  expect(httpService.get).toHaveBeenLastCalledWith(
    ENDPOINTS.BM_MOST_WASTED_MATERIALS,
    expect.objectContaining({
      params: { projectId: 'actual-project-id', startDate: '2024-01-01', endDate: '2024-01-01' },
    }),
  );
});

it('cancels in-flight data and ignores its response while input is incomplete', async () => {
  const pending = deferred();
  httpService.get.mockImplementation(url =>
    url === ENDPOINTS.BM_PROJECTS ? Promise.resolve({ data: projects }) : pending.promise,
  );
  render(<MostWastedMaterials />);
  const signal = httpService.get.mock.calls.find(
    ([url]) => url === ENDPOINTS.BM_MOST_WASTED_MATERIALS,
  )[1].signal;
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '12/' } });
  expect(signal.aborted).toBe(true);
  await act(async () => pending.resolve({ data: rows }));
  expect(screen.queryByLabelText('Chart rows')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Export CSV' })).toBeDisabled();
});

it.each([false, true])('supports calendar month/year selection in darkMode=%s', async darkMode => {
  theme.darkMode = darkMode;
  render(<MostWastedMaterials />);
  await screen.findByLabelText('Chart rows');
  fireEvent.click(screen.getByLabelText('From'));
  const month = screen.getByRole('combobox', { name: 'Month' });
  fireEvent.click(screen.getByRole('button', { name: 'Select year' }));
  const year = screen.getByRole('listbox', { name: 'Year' });
  expect(year).toHaveFocus();
  expect(screen.getByRole('option', { name: '1900' })).toBeInTheDocument();
  expect(screen.getByRole('option', { name: '2100' })).toBeInTheDocument();
  fireEvent.change(year, { target: { value: '2025' } });
  fireEvent.keyDown(year, { key: 'Enter' });
  expect(screen.queryByRole('listbox', { name: 'Year' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Select year' })).toHaveFocus();
  fireEvent.click(screen.getByRole('button', { name: 'Select year' }));
  expect(screen.getByRole('listbox', { name: 'Year' })).toHaveValue('2025');
  fireEvent.keyDown(screen.getByRole('listbox', { name: 'Year' }), { key: 'Escape' });
  fireEvent.change(month, { target: { value: '2' } });
  fireEvent.click(screen.getByRole('option', { name: /Choose Sunday, March 9th, 2025/ }));
  await waitFor(() => expect(screen.getByLabelText('From')).toHaveValue('03/09/2025'));
  expect(httpService.get).toHaveBeenLastCalledWith(
    ENDPOINTS.BM_MOST_WASTED_MATERIALS,
    expect.objectContaining({ params: expect.objectContaining({ startDate: '2025-03-09' }) }),
  );
});

it.each([1, 8, 20])(
  'keeps horizontal, complete labels for Top N=%s with a themed tooltip highlight',
  async count => {
    const name = 'Weather resistant reinforced construction material';
    httpService.get.mockImplementation(url =>
      Promise.resolve({
        data:
          url === ENDPOINTS.BM_PROJECTS
            ? projects
            : Array.from({ length: 20 }, (_, index) => ({
                ...rows[0],
                materialId: String(index),
                materialName: name,
              })),
      }),
    );
    render(<MostWastedMaterials />);
    await screen.findByLabelText('Chart rows');
    fireEvent.change(screen.getByLabelText('Top N'), { target: { value: String(count) } });
    expect(chartRows()).toHaveLength(count);
    expect(chartProps.axis.angle).toBeUndefined();
    expect(chartProps.axis.interval).toBe(0);
    expect(chartProps.tooltip.cursor).toEqual({ fill: 'rgb(243 244 246 / 70%)' });
    expect(screen.getByRole('region', { name: 'Material wastage chart' })).toHaveAttribute(
      'tabindex',
      '0',
    );
    const tick = chartProps.axis.tick.type({
      ...chartProps.axis.tick.props,
      x: 100,
      y: 300,
      payload: { value: name },
    });
    const { children: labelLines } = tick.props;
    const lines = React.Children.toArray(labelLines);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.map(({ props: { children: label } }) => label).join(' ')).toBe(name);
    expect(tick.props.textAnchor).toBe('middle');
    expect(chartProps.axis.height).toBeGreaterThan(lines.length * 18);
  },
);

it('wraps long unbroken names without losing characters', async () => {
  const name = 'Reinforced'.repeat(20);
  httpService.get.mockImplementation(url =>
    Promise.resolve({
      data: url === ENDPOINTS.BM_PROJECTS ? projects : [{ ...rows[0], materialName: name }],
    }),
  );
  render(<MostWastedMaterials />);
  await screen.findByLabelText('Chart rows');
  const tick = chartProps.axis.tick.type({
    ...chartProps.axis.tick.props,
    x: 100,
    y: 300,
    payload: { value: name },
  });
  const { children: labelLines } = tick.props;
  const lines = React.Children.toArray(labelLines);
  expect(lines.length).toBeLessThanOrEqual(5);
  expect(lines.map(({ props: { children: label } }) => label).join('')).toBe(name);
  expect(
    screen.getByText('Wastage (%) = Quantity Wasted / (Quantity Used + Quantity Wasted) × 100'),
  ).toBeInTheDocument();
});
