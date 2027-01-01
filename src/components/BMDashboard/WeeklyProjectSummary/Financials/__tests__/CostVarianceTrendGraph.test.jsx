import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import axios from 'axios';
import '@testing-library/jest-dom/extend-expect';
import { ENDPOINTS } from '../../../../../utils/URL';
import CostVarianceTrendGraph from '../CostVarianceTrendGraph';

vi.mock('axios');

// Recharts needs real layout to draw; render the trend points as a plain list instead.
vi.mock('recharts', () => {
  const Nothing = () => null;
  return {
    ResponsiveContainer: ({ children }) => <div>{children}</div>,
    BarChart: ({ data }) => (
      <ul aria-label="trend">
        {data.map(d => (
          <li key={d.date}>{`${d.date}: ${d.variance}`}</li>
        ))}
      </ul>
    ),
    Bar: Nothing,
    XAxis: Nothing,
    YAxis: Nothing,
    Tooltip: Nothing,
    Cell: Nothing,
    ReferenceLine: Nothing,
  };
});

const B1 = '65419e61105441587e2dec99';
const B2 = '654946b2bc5772e8caf7e962';
const projectNames = [
  { projectId: B1, projectName: 'Building 1' },
  { projectId: B2, projectName: 'Building 2' },
];
const point = (date, variance) => ({
  date,
  actual: 100,
  cumulativeActual: 100,
  planned: 1000,
  variance,
});
const trends = {
  all: { totalPlanned: 3000, points: [point('2026-05-01', -2000), point('2026-05-09', 500)] },
  [B1]: { totalPlanned: 1000, points: [point('2026-05-01', -900)] },
};

const mockApi = (trendData = trends) =>
  axios.get.mockImplementation((url, config) => {
    if (url === ENDPOINTS.BM_PROJECTS_NAMES) return Promise.resolve({ data: projectNames });
    const id = config?.params?.projectId;
    return Promise.resolve({ data: trendData[id || 'all'] || { totalPlanned: 0, points: [] } });
  });

const trendCalls = () =>
  axios.get.mock.calls.filter(([url]) => url === ENDPOINTS.BM_COST_VARIANCE_TREND);
const points = () =>
  within(screen.getByRole('list', { name: 'trend' }))
    .getAllByRole('listitem')
    .map(li => li.textContent);

const renderGraph = (darkMode = false) =>
  render(
    <Provider store={configureMockStore([])({ theme: { darkMode } })}>
      <CostVarianceTrendGraph />
    </Provider>,
  );

const openMenu = index =>
  fireEvent.keyDown(screen.getAllByRole('combobox')[index], { key: 'ArrowDown' });
const openProjectMenu = () => openMenu(0);

describe('CostVarianceTrendGraph', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApi();
  });

  it('lists real BM projects in the Project dropdown, not demo projects', async () => {
    renderGraph();
    await screen.findByRole('list', { name: 'trend' });
    openProjectMenu();
    expect(await screen.findByText('Building 1')).toBeInTheDocument();
    expect(screen.getByText('Building 2')).toBeInTheDocument();
    expect(screen.queryByText('Project A')).not.toBeInTheDocument();
  });

  it('shows the aggregated trend for All', async () => {
    renderGraph();
    await screen.findByRole('list', { name: 'trend' });
    expect(trendCalls()[0][1].params).toEqual({
      projectId: undefined,
      category: undefined,
      startDate: undefined,
      endDate: undefined,
    });
    expect(points()).toEqual(['2026-05-01: -2000', '2026-05-09: 500']);
  });

  it('requests and shows the trend for the selected project', async () => {
    renderGraph();
    await screen.findByRole('list', { name: 'trend' });
    openProjectMenu();
    fireEvent.click(await screen.findByText('Building 1'));

    await waitFor(() => expect(trendCalls().at(-1)[1].params.projectId).toBe(B1));
    await waitFor(() => expect(points()).toEqual(['2026-05-01: -900']));
  });

  it('shows the empty state when there are no actual costs', async () => {
    mockApi({});
    renderGraph();
    expect(
      await screen.findByText('No data available for the selected filters.'),
    ).toBeInTheDocument();
  });
  it('requests the trend for the selected category', async () => {
    renderGraph();
    await screen.findByRole('list', { name: 'trend' });
    openMenu(1);
    fireEvent.click(await screen.findByText('Plumbing'));

    await waitFor(() => expect(trendCalls().at(-1)[1].params.category).toBe('Plumbing'));
    expect(trendCalls().at(-1)[1].params.projectId).toBeUndefined();
  });

  it('shows an error message when the trend request fails', async () => {
    axios.get.mockImplementation(url =>
      url === ENDPOINTS.BM_PROJECTS_NAMES
        ? Promise.resolve({ data: projectNames })
        : Promise.reject(new Error('network')),
    );
    renderGraph();
    expect(
      await screen.findByText('Something went wrong while loading trend data.'),
    ).toBeInTheDocument();
  });

  it('uses the dark theme container class in dark mode', async () => {
    renderGraph(true);
    const title = await screen.findByText('Cost Variance Trend');
    // eslint-disable-next-line testing-library/no-node-access
    expect(title.parentElement.className).toMatch(/darkMode/);
  });
});
