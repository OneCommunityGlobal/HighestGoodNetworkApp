import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { Router } from 'react-router-dom';
import { createMemoryHistory } from 'history';
import httpService from '~/services/httpService';
import ProjectsList from '../ProjectsList';
import { exportProjectSummaries } from '../exportProjectSummaries';
import { projectKpiReport } from './projectKpiFixtures';

vi.mock('../exportProjectSummaries', () => ({
  exportProjectSummaries: vi.fn().mockResolvedValue(),
  createProjectSummariesPdf: vi.fn(),
}));
vi.mock('react-select', () => ({ default: () => <div>Select projects</div> }));
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }) => <div>{children}</div>,
  LineChart: ({ children }) => <div>{children}</div>,
  Line: () => null,
}));

const alpha = '507f1f77bcf86cd799439011';
const beta = '507f1f77bcf86cd799439012';
const projects = [
  { _id: alpha, name: 'Alpha', members: [{}] },
  { _id: beta, name: 'Beta', members: [{}, {}] },
];
const range = 'kpiStartDate=2024-03-31&kpiEndDate=2024-03-31';

function response(params, ids = [params.projectId]) {
  return {
    reportingPeriod: { startDate: params.startDate, endDate: params.endDate, timezone: 'UTC' },
    trendDays: Number(params.trendDays),
    projects: ids.map(id => projectKpiReport(id)),
  };
}

function setup(search, client) {
  const history = createMemoryHistory({ initialEntries: [`/bmdashboard?${search}`] });
  const store = createStore(() => ({ bmProjects: projects, theme: { darkMode: false } }));
  render(
    <Provider store={store}>
      <Router history={history}>
        <ProjectsList kpiClient={client} />
      </Router>
    </Provider>,
  );
  return history;
}

describe('project KPI loading integration', () => {
  it('makes no request without an injected client and keeps the members snapshot', () => {
    const request = vi.spyOn(httpService, 'get');
    setup(`bmProject=${alpha}&${range}&kpiTrendDays=7`);
    expect(request).not.toHaveBeenCalled();
    expect(
      within(screen.getByRole('article', { name: 'Members' })).getByText('1'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Verified: Normal|Warning:|Critical:/)).not.toBeInTheDocument();
    expect(screen.getByText(/not yet applied to the displayed snapshot/)).toBeInTheDocument();
    request.mockRestore();
  });

  it('waits for complete dates without calling an injected client', () => {
    const client = vi.fn();
    setup(`bmProject=${alpha}`, client);
    expect(client).not.toHaveBeenCalled();
    expect(
      within(screen.getByRole('article', { name: 'Members' })).getByText('1'),
    ).toBeInTheDocument();
  });

  it('loads selected projects, blocks sharing while loading, and exports the verified period', async () => {
    let finish;
    const client = vi.fn(
      params =>
        new Promise(resolve => {
          if (params.projectId === alpha) finish = () => resolve(response(params));
          else resolve(response(params));
        }),
    );
    setup(`bmProject=${alpha}&bmProject=${beta}&${range}&kpiTrendDays=7`, client);
    expect(await screen.findAllByText(/Loading Hours/)).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Export PDF' })).toBeDisabled();
    expect(client).toHaveBeenCalledTimes(2);
    expect(client.mock.calls[0][0]).toEqual({
      projectId: alpha,
      startDate: '2024-03-31',
      endDate: '2024-03-31',
      trendDays: '7',
    });
    await act(async () => finish());
    expect(await screen.findByText(/use the applied reporting period/)).toBeInTheDocument();
    const alphaSummary = screen.getByRole('region', { name: 'Alpha Summary' });
    expect(
      within(within(alphaSummary).getByRole('article', { name: 'Hours' })).getByText('0'),
    ).toBeInTheDocument();
    expect(within(alphaSummary).getByText(/Partial request indicator/)).toBeInTheDocument();
    expect(
      within(within(alphaSummary).getByRole('article', { name: 'Equipment Cost' })).getByText(
        'N/A',
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Export PDF' }));
    expect(exportProjectSummaries).toHaveBeenLastCalledWith(
      expect.objectContaining({
        reportContext: expect.stringContaining('2024-03-31 to 2024-03-31 (UTC)'),
      }),
    );
    await screen.findByText('PDF export created; download started.');
    fireEvent.click(screen.getByRole('button', { name: 'Email Summary' }));
    expect(screen.getByLabelText('Summary text to copy').value).toContain(
      'KPI reporting period: 2024-03-31 to 2024-03-31 (UTC)',
    );
  });

  it('requests all once and displays only projects returned by the authorized response', async () => {
    const client = vi.fn(params => Promise.resolve(response(params, [alpha])));
    setup(range, client);
    expect(await screen.findByText('Alpha Summary')).toBeInTheDocument();
    expect(screen.queryByText('Beta Summary')).not.toBeInTheDocument();
    expect(client).toHaveBeenCalledTimes(1);
    expect(client.mock.calls[0][0].projectId).toBe('all');
  });

  it('shows an empty state and does not expose a local members fallback for an empty response', async () => {
    const client = vi.fn(params => Promise.resolve(response(params, [])));
    setup(`bmProject=${alpha}&${range}`, client);
    expect(await screen.findByText('No KPI reports are available.')).toBeInTheDocument();
    expect(
      within(screen.getByRole('article', { name: 'Members' })).getByText('N/A'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export PDF' })).toBeDisabled();
  });

  it('prevents exporting incomplete selections while labeling returned reports accurately', async () => {
    const client = vi.fn(params =>
      Promise.resolve(response(params, params.projectId === alpha ? [alpha] : [])),
    );
    setup(`bmProject=${alpha}&bmProject=${beta}&${range}`, client);
    await screen.findByText(/Some KPI reports are unavailable/);
    const alphaSummary = screen.getByRole('region', { name: 'Alpha Summary' });
    const betaSummary = screen.getByRole('region', { name: 'Beta Summary' });
    expect(
      within(alphaSummary).getAllByText(/Reporting period: 2024-03-31/).length,
    ).toBeGreaterThan(0);
    expect(
      within(within(betaSummary).getByRole('article', { name: 'Members' })).getByText('N/A'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export PDF' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Email Summary' })).toBeDisabled();
  });

  it('rejects a response for an unexpected project even from an injected client', async () => {
    setup(
      `bmProject=${alpha}&${range}`,
      vi.fn(params => Promise.resolve(response(params, [beta]))),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('invalid projects');
    expect(
      within(screen.getByRole('article', { name: 'Members' })).getByText('N/A'),
    ).toBeInTheDocument();
  });

  it.each([
    'Please sign in to view KPI data.',
    'Access to KPI data was denied.',
    'Unable to reach the KPI service.',
    'The KPI service could not complete the request.',
  ])('reports failures without displaying stale or local KPI values: %s', async message => {
    setup(`bmProject=${alpha}&${range}`, vi.fn().mockRejectedValue(new Error(message)));
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(
      within(screen.getByRole('article', { name: 'Members' })).getByText('N/A'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export PDF' })).toBeDisabled();
  });

  it.each([7, 30, 90])('requests the selected %i-day trend', async days => {
    const client = vi.fn(params => Promise.resolve(response(params)));
    setup(`bmProject=${alpha}&${range}&kpiTrendDays=${days}`, client);
    await screen.findByText(/use the applied reporting period/);
    expect(client.mock.calls[0][0].trendDays).toBe(String(days));
    expect(
      screen.getByRole('img', { name: new RegExp(`trend over ${days} days`) }),
    ).toBeInTheDocument();
  });

  it('aborts obsolete requests and ignores responses that arrive after a date or trend change', async () => {
    const pending = [];
    const client = vi.fn(
      (params, { signal }) => new Promise(resolve => pending.push({ params, signal, resolve })),
    );
    const history = setup(`bmProject=${alpha}&${range}&kpiTrendDays=7`, client);
    expect(pending).toHaveLength(1);
    act(() =>
      history.push(
        `/bmdashboard?bmProject=${alpha}&kpiStartDate=2024-03-01&kpiEndDate=2024-03-31&kpiTrendDays=90`,
      ),
    );
    expect(pending).toHaveLength(2);
    expect(pending[0].signal.aborted).toBe(true);
    await act(async () => pending[1].resolve(response(pending[1].params)));
    expect(screen.getByText(/use the applied reporting period/)).toBeInTheDocument();
    await act(async () => pending[0].resolve(response(pending[0].params)));
    expect(screen.getByRole('img', { name: /trend over 90 days/ })).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /trend over 7 days/ })).not.toBeInTheDocument();
  });

  it('discards an old project response when selection changes', async () => {
    const pending = [];
    const client = vi.fn(
      (params, { signal }) => new Promise(resolve => pending.push({ params, signal, resolve })),
    );
    const history = setup(`bmProject=${alpha}&${range}`, client);
    act(() => history.push(`/bmdashboard?bmProject=${beta}&${range}`));
    expect(pending[0].signal.aborted).toBe(true);
    await act(async () => pending[1].resolve(response(pending[1].params)));
    await act(async () => pending[0].resolve(response(pending[0].params)));
    expect(screen.getByText('Beta Summary')).toBeInTheDocument();
    expect(screen.queryByText('Alpha Summary')).not.toBeInTheDocument();
  });
});
