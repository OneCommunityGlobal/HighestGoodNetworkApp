import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import httpService from '~/services/httpService';
import { ENDPOINTS } from '~/utils/URL';
import MostWastedMaterials from './MostWastedMaterials';

vi.mock('~/services/httpService', () => ({ default: { get: vi.fn() } }));
vi.mock('react-redux', () => ({
  useSelector: selector => selector({ theme: { darkMode: false } }),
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
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: ({ content }) =>
    React.cloneElement(content, { active: true, payload: [{ value: 33.33 }], label: 'Concrete' }),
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
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-01-01' } });
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-01' } });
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
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '' } });
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '' } });
  await waitFor(() =>
    expect(httpService.get).toHaveBeenLastCalledWith(
      ENDPOINTS.BM_MOST_WASTED_MATERIALS,
      expect.objectContaining({ params: {} }),
    ),
  );
});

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
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-01-01' } });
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
