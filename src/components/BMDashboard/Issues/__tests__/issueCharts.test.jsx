import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import axios from 'axios';
import IssueChart from '../issueCharts';
import { fetchIssues } from '../../../../actions/bmdashboard/issueChartActions';
import { getUserProfileBasicInfo } from '../../../../actions/userManagement';
import { ENDPOINTS } from '../../../../utils/URL';

const mocks = vi.hoisted(() => ({ chartProps: null, chart: null, selectProps: [] }));

vi.mock('axios');
vi.mock('chart.js/auto', () => ({}));

vi.mock('../../../../actions/bmdashboard/issueChartActions', () => ({
  fetchIssues: vi.fn(() => ({ type: 'FETCH_ISSUES' })),
}));

vi.mock('../../../../actions/userManagement', () => ({
  getUserProfileBasicInfo: vi.fn(() => ({ type: 'GET_USER_PROFILE_BASIC_INFO' })),
}));

// Records the latest chart props and exposes a fake Chart.js instance through the ref
vi.mock('react-chartjs-2', async () => {
  const { forwardRef, useImperativeHandle } = await import('react');
  const Bar = forwardRef((props, ref) => {
    mocks.chartProps = props;
    useImperativeHandle(ref, () => mocks.chart);
    return <div data-testid="issue-bar-chart" />;
  });
  return { Bar };
});

// Real react-select, wrapped so the props (styles, components, onChange) can be inspected
vi.mock('react-select', async importOriginal => {
  const actual = await importOriginal();
  const ActualSelect = actual.default;
  const Wrapped = props => {
    mocks.selectProps.push(props);
    return <ActualSelect {...props} />;
  };
  return { ...actual, default: Wrapped, components: actual.components };
});

const PROJECTS_URL = `${ENDPOINTS.BM_INJURY_ISSUE}/projects`;

const P1 = 'proj00alpha1';
const P2 = 'proj000beta2';
const P3 = 'proj00xyz333';
const U1 = 'user0000jane';
const U2 = 'user00noname';
const U3 = 'user00ghost3';

// Chart API counts: { issueType: { year: count } }; 'null', 'undefined' and '' are invalid keys
const API_ISSUES = {
  Technical1: { 2022: 1, 2024: 2 },
  Technical2: { 2024: 1 },
  Safety: { 2020: 1, 2022: 1, 2023: 1, 2024: 1 },
  'Electrical Wiring Problem': { 2024: 1 },
  null: { 2024: 7 },
  undefined: { 2024: 3 },
  '': { 2024: 1 },
};

const RECORDS = [
  {
    _id: 'r1',
    issueType: 'Technical1',
    issueDate: '2024-03-10T12:00:00Z',
    status: 'open',
    severity: 'High',
    projectId: P1,
    createdBy: { _id: U1 },
    issueTitle: ['Broken', 'pump'],
    issueText: ['Pump, "main" line'],
  },
  {
    _id: 'r2',
    issueType: 'Technical2',
    issueDate: '2024-01-05T12:00:00Z',
    status: 'closed',
    severity: 'Low',
    projectId: P2,
    createdBy: U2,
    issueTitle: [],
    issueText: ['Fallback text body'],
  },
  {
    _id: 'r3',
    issueType: 'Technical1',
    issueDate: '2024-03-20T12:00:00Z',
    status: 'open',
    severity: 'Critical',
    projectId: P1,
    createdBy: U3,
  },
  {
    _id: 'r4',
    issueType: 'Safety',
    issueDate: '2024-07-01T12:00:00Z',
    status: 'closed',
    severity: 'Medium',
    projectId: { _id: P1 },
    createdBy: U1,
    issueTitle: 'Plain string title',
  },
  {
    _id: 'r5',
    issueType: 'Safety',
    issueDate: '2023-05-05T12:00:00Z',
    status: 'open',
    projectId: P2,
    createdBy: U1,
  },
  { _id: 'r6', issueType: 'Safety', issueDate: '2022-02-02T12:00:00Z', severity: 'Bogus' },
  {
    _id: 'r7',
    issueType: 'Technical1',
    issueDate: '2022-08-08T12:00:00Z',
    status: 'open',
    severity: 'High',
    projectId: P1,
    createdBy: U2,
  },
  {
    _id: 'r8',
    issueType: 'Safety',
    issueDate: '2020-01-01T12:00:00Z',
    status: 'closed',
    severity: 'Low',
    projectId: P1,
    createdBy: U1,
  },
  {
    _id: 'r9',
    issueType: 'Electrical Wiring Problem',
    issueDate: '2024-12-31T23:00:00Z',
    status: 'open',
    severity: 'Medium',
    projectId: P3,
    createdBy: U3,
  },
  {
    _id: 'r10',
    issueType: 'Safety',
    issueDate: 'not-a-date',
    status: 'open',
    severity: 'Low',
    projectId: P1,
    createdBy: U1,
  },
  {
    _id: 'r11',
    issueType: 'null',
    issueDate: '2024-02-02T12:00:00Z',
    status: 'open',
    projectId: P1,
    createdBy: U1,
  },
  { _id: 'r12', issueDate: '2024-02-02T12:00:00Z', status: 'open', projectId: P1, createdBy: U1 },
];

const PROJECTS = [
  { projectId: P1, projectName: 'Alpha Tower' },
  { _id: P2, name: 'Beta Site' },
  { id: 'proj-noname' },
  null,
  { id: 'proj-zzz', name: 'Unused Zed' },
];

const PROFILES = [{ _id: U1, firstName: 'Jane', lastName: 'Doe' }, { _id: U2 }];

const LABELS = ['Electrical Wiring Problem', 'Safety', 'Technical'];

const mockStore = configureMockStore([]);

const renderChart = ({
  issues = API_ISSUES,
  darkMode = false,
  loading = false,
  error = null,
  userProfiles = PROFILES,
  recordsImpl = () => Promise.resolve({ data: RECORDS }),
  projectsImpl = () => Promise.resolve({ data: PROJECTS }),
  props = {},
} = {}) => {
  axios.get.mockImplementation(url => {
    if (url === PROJECTS_URL) return projectsImpl();
    if (url === ENDPOINTS.BM_INJURY_ISSUE) return recordsImpl();
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });
  const store = mockStore({
    theme: { darkMode },
    bmissuechart: { loading, issues, error },
    allUserProfilesBasicInfo: { userProfilesBasicInfo: userProfiles },
  });
  const view = render(
    <Provider store={store}>
      <IssueChart {...props} />
    </Provider>,
  );
  return { store, ...view };
};

const latestSelect = inputId => [...mocks.selectProps].reverse().find(p => p.inputId === inputId);

const waitForRecords = (variant = 'standalone') =>
  waitFor(() => expect(latestSelect(`project-select-${variant}`).isLoading).toBe(false));

const changeSelect = (inputId, value) => {
  act(() => {
    latestSelect(inputId).onChange(value);
  });
};

const barSeries = () =>
  Object.fromEntries(
    mocks.chartProps.data.datasets.filter(ds => ds.type !== 'line').map(ds => [ds.label, ds.data]),
  );

const clickBar = (base, year) => {
  const { data, options } = mocks.chartProps;
  const datasetIndex = data.datasets.findIndex(ds => ds.label === String(year));
  const index = data.labels.indexOf(base);
  act(() => {
    options.onClick(null, [{ datasetIndex, index }], { data });
  });
};

const drillRegion = () => screen.queryByRole('region', { name: /issues in \d{4}$/ });

const getPlugin = id => mocks.chartProps.plugins.find(plugin => plugin.id === id);

const readBlob = blob =>
  new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsText(blob);
  });

const deferred = () => {
  const handlers = {};
  handlers.promise = new Promise((resolve, reject) => {
    handlers.resolve = resolve;
    handlers.reject = reject;
  });
  return handlers;
};

const setInnerWidth = width => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
};

describe('IssueChart', () => {
  let downloads;
  let blobs;
  let canvasFills;

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.chartProps = null;
    mocks.selectProps.length = 0;
    mocks.chart = { canvas: { width: 320, height: 160 } };
    setInnerWidth(1024);

    downloads = [];
    blobs = [];
    canvasFills = [];
    vi.spyOn(URL, 'createObjectURL').mockImplementation(blob => {
      blobs.push(blob);
      return 'blob:issue-chart';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click() {
      downloads.push({ download: this.download, href: this.href });
    });
    const context = {
      fillStyle: '',
      fillRect: vi.fn(function fillRect() {
        canvasFills.push(this.fillStyle);
      }),
      drawImage: vi.fn(),
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
      'data:image/png;base64,AAAA',
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    setInnerWidth(1024);
  });

  describe('loading data', () => {
    it('dispatches the chart and user-profile actions and requests issue records and projects', async () => {
      const { store } = renderChart();
      await waitForRecords();

      expect(fetchIssues).toHaveBeenCalledTimes(1);
      expect(getUserProfileBasicInfo).toHaveBeenCalledWith({ source: 'IssueChart' });
      expect(store.getActions().map(action => action.type)).toEqual([
        'FETCH_ISSUES',
        'GET_USER_PROFILE_BASIC_INFO',
      ]);
      expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.BM_INJURY_ISSUE);
      expect(axios.get).toHaveBeenCalledWith(PROJECTS_URL);
    });

    it('shows the loading message instead of the chart', () => {
      renderChart({ loading: true });
      expect(screen.getByText('Loading...')).toBeInTheDocument();
      expect(screen.queryByTestId('issue-bar-chart')).not.toBeInTheDocument();
    });

    it('shows the error message instead of the chart', () => {
      renderChart({ error: 'Request failed' });
      expect(screen.getByText('Error: Request failed')).toBeInTheDocument();
      expect(screen.queryByTestId('issue-bar-chart')).not.toBeInTheDocument();
    });

    it('uses the chart API counts and hides the open-issue share until records load', () => {
      renderChart({
        issues: { Safety: { 2023: 4, 2024: 7 } },
        recordsImpl: () => new Promise(() => {}),
      });

      expect(latestSelect('project-select-standalone').isLoading).toBe(true);
      expect(barSeries()).toEqual({ 2023: [4], 2024: [7] });
      expect(screen.getByText('11')).toBeInTheDocument();
      expect(screen.queryByText(/open issues/)).not.toBeInTheDocument();
    });

    it('shows a retryable error in the drill-down when issue records fail to load', async () => {
      const retry = deferred();
      const recordsImpl = vi
        .fn()
        .mockRejectedValueOnce(new Error('down'))
        .mockImplementationOnce(() => retry.promise)
        .mockResolvedValueOnce({ data: RECORDS });
      renderChart({ recordsImpl });
      await waitForRecords();

      // Falls back to the API counts
      expect(barSeries()['2024']).toEqual([1, 1, 3]);
      expect(screen.queryByText(/open issues/)).not.toBeInTheDocument();

      clickBar('Technical', 2024);
      const region = drillRegion();
      expect(within(region).getByRole('heading', { level: 3 })).toHaveTextContent(
        /^Technical · 2024$/,
      );
      expect(within(region).getByText('Loading issues…')).toBeInTheDocument();
      expect(within(region).getByRole('button', { name: 'Export CSV' })).toBeDisabled();

      await act(async () => {
        retry.reject(new Error('still down'));
      });
      expect(within(drillRegion()).getByRole('alert')).toHaveTextContent(
        'Could not load issue details. Click the bar again to retry.',
      );
      expect(within(drillRegion()).getByRole('button', { name: 'Export CSV' })).toBeDisabled();

      clickBar('Technical', 2024);
      await waitFor(() =>
        expect(within(drillRegion()).getByRole('heading', { level: 3 })).toHaveTextContent(
          'Technical · 2024 — 3 issues',
        ),
      );
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(recordsImpl).toHaveBeenCalledTimes(3);
    });

    it('treats non-array record and project payloads as empty', async () => {
      renderChart({
        recordsImpl: () => Promise.resolve({ data: { unexpected: true } }),
        projectsImpl: () => Promise.resolve({ data: { unexpected: true } }),
      });
      await waitForRecords();

      expect(barSeries()['2024']).toEqual([0, 0, 0]);
      expect(screen.getByText('No issues found for the selected filters.')).toBeInTheDocument();
      expect(screen.getByText('Highest-impact type (0, 0%)')).toBeInTheDocument();
      expect(screen.getByText('▬ no change').className).toMatch(/issueTrendFlat/);
      expect(screen.getByText('No open issues')).toBeInTheDocument();
      expect(latestSelect('project-select-standalone').options).toEqual([]);
    });

    it('falls back to short project ids when the project-name request fails', async () => {
      renderChart({ projectsImpl: () => Promise.reject(new Error('no projects')) });
      await waitForRecords();

      expect(latestSelect('project-select-standalone').options).toEqual([
        { value: P2, label: 'Project 0beta2' },
        { value: P1, label: 'Project alpha1' },
        { value: P3, label: 'Project xyz333' },
      ]);
    });
  });

  describe('chart data', () => {
    it('groups numbered issue types into one bar, drops invalid keys and adds an average line', async () => {
      renderChart();
      await waitForRecords();

      const { data } = mocks.chartProps;
      expect(data.labels).toEqual(LABELS);
      expect(data.datasets[0]).toMatchObject({
        type: 'line',
        label: 'Average per year',
        data: [0.3, 1, 1],
        borderColor: '#ca8a04',
        order: 0,
      });
      expect(barSeries()).toEqual({
        2020: [0, 1, 0],
        2022: [0, 1, 1],
        2023: [0, 1, 0],
        2024: [1, 1, 3],
      });
      expect(data.datasets.slice(1).map(ds => [ds.type, ds.order, ds.backgroundColor])).toEqual([
        ['bar', 1, '#2563EB'],
        ['bar', 1, '#F97316'],
        ['bar', 1, '#16A34A'],
        ['bar', 1, '#DC2626'],
      ]);
      expect(screen.getByText('Technical issues peak in 2024 (3).')).toBeInTheDocument();
      expect(screen.getByText('3 Issue Types | 2020–2024')).toBeInTheDocument();
    });

    it('builds grouped issue-type and year dropdown options', async () => {
      renderChart();
      await waitForRecords();

      const typeSelect = latestSelect('issue-type-select-standalone');
      expect(typeSelect.options.map(option => option.label)).toEqual([
        'Technical (e.g., Technical1, Technical2)',
        'Safety',
        'Electrical Wiring Problem',
      ]);
      expect(typeSelect.options[0].options.map(option => option.value)).toEqual([
        'Technical1',
        'Technical2',
      ]);
      // Initial filters select every valid type and year
      expect(typeSelect.value.map(option => option.value)).toEqual([
        'Technical1',
        'Technical2',
        'Safety',
        'Electrical Wiring Problem',
      ]);
      expect(latestSelect('year-select-standalone').options).toEqual([
        { label: '2020', value: 2020 },
        { label: '2022', value: 2022 },
        { label: '2023', value: 2023 },
        { label: '2024', value: 2024 },
      ]);
    });

    it('shortens long issue-type groups and keeps numeric-only types', async () => {
      renderChart({
        issues: {
          Technical10: { 2024: 1 },
          Technical2: { 2024: 1 },
          Technical1: { 2024: 1 },
          Technical3: { 2024: 1 },
          42: { 2024: 2 },
        },
        recordsImpl: () => Promise.resolve({ data: [] }),
      });
      await waitForRecords();

      const { options } = latestSelect('issue-type-select-standalone');
      expect(options.map(option => option.label)).toEqual([
        '42',
        'Technical (e.g., Technical1, Technical2, Technical3, …)',
      ]);
      expect(options[1].options.map(option => option.value)).toEqual([
        'Technical1',
        'Technical2',
        'Technical3',
        'Technical10',
      ]);
      expect(mocks.chartProps.data.labels).toEqual(['42', 'Technical']);
    });

    it('shows an empty chart without a summary when there is no issue data', async () => {
      renderChart({ issues: null, recordsImpl: () => Promise.resolve({ data: [] }) });
      await waitForRecords();

      expect(mocks.chartProps.data).toEqual({ labels: [], datasets: [] });
      expect(screen.getByText('0 Issue Types | No years')).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Issue summary' })).not.toBeInTheDocument();
      expect(screen.getByText('No issues found for the selected filters.')).toBeInTheDocument();

      // No top issue type, so bar colors are left unchanged
      const { backgroundColor } = mocks.chartProps.options.datasets.bar;
      expect(
        backgroundColor({ dataIndex: 0, dataset: { backgroundColor: 'hsl(1, 2%, 3%)' } }),
      ).toBe('hsl(1, 2%, 3%)');

      fireEvent.click(screen.getByRole('button', { name: 'Single Year' }));
      expect(screen.getByText('0 Issue Types | No year')).toBeInTheDocument();
    });

    it('shows an empty chart for an empty issues object', () => {
      renderChart({ issues: {}, recordsImpl: () => new Promise(() => {}) });
      expect(mocks.chartProps.data).toEqual({ labels: [], datasets: [] });
      expect(latestSelect('issue-type-select-standalone').options).toEqual([]);
    });
  });

  describe('summary', () => {
    it('shows totals, the top type, the year trend, the largest increase and the open share', async () => {
      renderChart();
      await waitForRecords();

      const summary = screen.getByRole('region', { name: 'Issue summary' });
      expect(within(summary).getByText('9')).toBeInTheDocument();
      expect(within(summary).getByText('Safety')).toBeInTheDocument();
      expect(within(summary).getByText('Highest-impact type (4, 44%)')).toBeInTheDocument();
      expect(within(summary).getByText('▲ +4 (400%)').className).toMatch(/issueTrendUp/);
      expect(within(summary).getByText('2024 vs 2023')).toBeInTheDocument();
      expect(within(summary).getByText('60%')).toBeInTheDocument();
      expect(within(summary).getByText('of 5 open issues are Technical')).toBeInTheDocument();
      expect(
        within(summary).getByText(
          (_, element) =>
            element.tagName === 'P' &&
            element.textContent === 'Largest increase: Technical (+3 vs 2023)',
        ),
      ).toBeInTheDocument();
    });

    it('shows a downward trend with a percentage and no largest-increase note', async () => {
      renderChart();
      await waitForRecords();

      changeSelect('year-select-standalone', [{ value: 2022 }, { value: 2023 }]);
      expect(screen.getByText('▼ -1 (50%)').className).toMatch(/issueTrendDown/);
      expect(screen.getByText('2023 vs 2022')).toBeInTheDocument();
      expect(screen.queryByText(/Largest increase/)).not.toBeInTheDocument();
      expect(screen.getByText('3 Issue Types | 2022–2023')).toBeInTheDocument();
    });

    it('shows a flat trend when the latest year matches the previous one', async () => {
      renderChart();
      await waitForRecords();

      changeSelect('issue-type-select-standalone', [{ value: 'Safety', label: 'Safety' }]);
      changeSelect('year-select-standalone', [{ value: 2022 }, { value: 2023 }]);
      expect(screen.getByText('▬ no change').className).toMatch(/issueTrendFlat/);
    });

    it('omits the percentage when the previous year had no issues', async () => {
      renderChart();
      await waitForRecords();

      changeSelect('issue-type-select-standalone', [{ value: 'Electrical Wiring Problem' }]);
      expect(screen.getByText('▲ +1')).toBeInTheDocument();
      expect(
        screen.getByText(
          (_, element) =>
            element.tagName === 'P' &&
            element.textContent === 'Largest increase: Electrical Wiring Problem (+1 vs 2023)',
        ),
      ).toBeInTheDocument();
    });

    it('shows a dash when the year before the latest shown year has no data', async () => {
      renderChart();
      await waitForRecords();

      changeSelect('year-select-standalone', [{ value: 2022 }]);
      const summary = screen.getByRole('region', { name: 'Issue summary' });
      expect(within(summary).getByText('—')).toBeInTheDocument();
      expect(within(summary).getByText('2022 vs 2021')).toBeInTheDocument();
      expect(screen.getByText('3 Issue Types | 2022–2022')).toBeInTheDocument();
    });

    it('reports no open issues when every matching record is resolved', async () => {
      renderChart();
      await waitForRecords();

      changeSelect('severity-select-standalone', [{ value: 'Low', label: 'Low' }]);
      const summary = screen.getByRole('region', { name: 'Issue summary' });
      expect(within(summary).getByText('No open issues')).toBeInTheDocument();
      expect(within(summary).getByText('0')).toBeInTheDocument();
    });
  });

  describe('filters', () => {
    it('filters by project and lists project names', async () => {
      renderChart();
      await waitForRecords();

      expect(latestSelect('project-select-standalone').options).toEqual([
        { value: P1, label: 'Alpha Tower' },
        { value: P2, label: 'Beta Site' },
        { value: P3, label: 'Project xyz333' },
      ]);

      changeSelect('project-select-standalone', [{ value: P2, label: 'Beta Site' }]);
      expect(barSeries()).toEqual({
        2020: [0, 0, 0],
        2022: [0, 0, 0],
        2023: [0, 1, 0],
        2024: [0, 0, 1],
      });
      expect(latestSelect('project-select-standalone').value).toEqual([
        { value: P2, label: 'Beta Site' },
      ]);
      expect(
        screen.getByText('3 Issue Types | 2020–2024 | Project/Reporter/Severity filtered'),
      ).toBeInTheDocument();

      changeSelect('project-select-standalone', null);
      expect(barSeries()['2024']).toEqual([1, 1, 3]);
      expect(screen.getByText('3 Issue Types | 2020–2024')).toBeInTheDocument();
    });

    it('filters by reporter and names reporters from user profiles', async () => {
      renderChart();
      await waitForRecords();

      expect(latestSelect('reporter-select-standalone').options).toEqual([
        { value: U1, label: 'Jane Doe' },
        { value: U3, label: 'User ghost3' },
        { value: U2, label: 'User noname' },
      ]);

      changeSelect('reporter-select-standalone', [{ value: U3 }]);
      expect(barSeries()).toEqual({
        2020: [0, 0, 0],
        2022: [0, 0, 0],
        2023: [0, 0, 0],
        2024: [1, 0, 1],
      });

      changeSelect('reporter-select-standalone', null);
      expect(barSeries()['2024']).toEqual([1, 1, 3]);
    });

    it('uses short user ids for reporters when user profiles are not loaded', async () => {
      renderChart({ userProfiles: null });
      await waitForRecords();

      expect(latestSelect('reporter-select-standalone').options.map(o => o.label)).toEqual([
        'User 00jane',
        'User ghost3',
        'User noname',
      ]);
    });

    it('filters by severity, treating missing or unknown severities as Unspecified', async () => {
      renderChart();
      await waitForRecords();

      expect(latestSelect('severity-select-standalone').options.map(o => o.value)).toEqual([
        'Low',
        'Medium',
        'High',
        'Critical',
        'Unspecified',
      ]);

      changeSelect('severity-select-standalone', [{ value: 'Unspecified' }]);
      expect(barSeries()).toEqual({
        2020: [0, 0, 0],
        2022: [0, 1, 0],
        2023: [0, 1, 0],
        2024: [0, 0, 0],
      });

      changeSelect('severity-select-standalone', null);
      expect(barSeries()['2024']).toEqual([1, 1, 3]);
    });

    it('filters issue types and ignores "all" placeholder options', async () => {
      renderChart();
      await waitForRecords();

      changeSelect('issue-type-select-standalone', [
        { value: 'all' },
        { value: 'Select All' },
        { value: '__all__' },
        null,
        { label: 'no value' },
        { value: 'Safety', label: 'Safety' },
      ]);
      expect(mocks.chartProps.data.labels).toEqual(['Safety']);
      expect(latestSelect('issue-type-select-standalone').value).toEqual([
        { value: 'Safety', label: 'Safety' },
      ]);
      expect(screen.getByText('1 Issue Types | 2020–2024')).toBeInTheDocument();

      // An empty selection shows every type
      changeSelect('issue-type-select-standalone', null);
      expect(mocks.chartProps.data.labels).toEqual(LABELS);
      expect(latestSelect('issue-type-select-standalone').value).toEqual([]);
    });

    it('filters years', async () => {
      renderChart();
      await waitForRecords();

      changeSelect('year-select-standalone', [{ value: 2023 }, { value: 2024 }]);
      expect(barSeries()).toEqual({ 2023: [0, 1, 0], 2024: [1, 1, 3] });
      expect(mocks.chartProps.data.datasets[0].data).toEqual([0.5, 1, 1.5]);
    });

    it('shows a zero bar for a selected issue type that is missing from the data', async () => {
      renderChart();
      await waitForRecords();

      changeSelect('issue-type-select-standalone', [{ value: 'Ghost' }]);
      expect(mocks.chartProps.data.labels).toEqual(['Ghost']);
      expect(barSeries()['2024']).toEqual([0]);
      expect(screen.getByText('No issues found for the selected filters.')).toBeInTheDocument();
    });

    it('draws no year datasets when issue types have no years', async () => {
      renderChart({ issues: { Safety: {} }, recordsImpl: () => Promise.resolve({ data: [] }) });
      await waitForRecords();

      expect(mocks.chartProps.data).toEqual({ labels: ['Safety'], datasets: [] });
      expect(screen.getByText('1 Issue Types | No years')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Single Year' }));
      expect(mocks.chartProps.data).toEqual({ labels: ['Safety'], datasets: [] });
      expect(screen.getByText('1 Issue Types | No year')).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Issue summary' })).not.toBeInTheDocument();
    });

    it('selects every issue type and year from the menu "Select All" button', async () => {
      renderChart();
      await waitForRecords();

      changeSelect('issue-type-select-standalone', [{ value: 'Safety' }]);
      fireEvent.keyDown(screen.getByLabelText('Filter issues by type'), { key: 'ArrowDown' });
      fireEvent.click(screen.getByRole('button', { name: 'Select All' }));
      expect(latestSelect('issue-type-select-standalone').value).toHaveLength(4);
      expect(screen.queryByRole('button', { name: 'Select All' })).not.toBeInTheDocument();

      changeSelect('year-select-standalone', [{ value: 2022 }]);
      fireEvent.keyDown(screen.getByLabelText('Filter issues by year'), { key: 'ArrowDown' });
      fireEvent.click(screen.getByRole('button', { name: 'Select All' }));
      expect(latestSelect('year-select-standalone').value.map(o => o.value)).toEqual([
        2020,
        2022,
        2023,
        2024,
      ]);
    });

    it('renders the filter menu list safely without select props or a close handler', async () => {
      renderChart();
      await waitForRecords();

      changeSelect('issue-type-select-standalone', [{ value: 'Safety' }]);
      const { MenuList } = latestSelect('issue-type-select-standalone').components;
      const baseProps = { cx: () => '', getStyles: () => ({}), getClassNames: () => '' };

      const { unmount: unmountBare } = render(
        <MenuList {...baseProps}>
          <span>bare child</span>
        </MenuList>,
      );
      expect(screen.getByText('bare child')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Select All' }));
      expect(latestSelect('issue-type-select-standalone').value).toHaveLength(1);
      unmountBare();

      render(
        <MenuList {...baseProps} selectProps={{ filterField: 'issueTypes', onMenuClose: 'no' }}>
          <span>child</span>
        </MenuList>,
      );
      fireEvent.click(screen.getByRole('button', { name: 'Select All' }));
      expect(latestSelect('issue-type-select-standalone').value).toHaveLength(4);
    });

    it('switches between single-year and compare-years views', async () => {
      renderChart();
      await waitForRecords();

      fireEvent.click(screen.getByRole('button', { name: 'Single Year' }));
      expect(screen.getByRole('button', { name: 'Single Year' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      const yearSelect = latestSelect('year-select-standalone');
      expect(yearSelect.isMulti).toBeUndefined();
      expect(yearSelect.placeholder).toBe('Select a year');
      expect(yearSelect.value).toEqual({ label: '2024', value: 2024 });
      // One year only, so there is no average line
      expect(mocks.chartProps.data.datasets.map(ds => ds.label)).toEqual(['2024']);
      expect(screen.getByText('3 Issue Types | 2024')).toBeInTheDocument();

      changeSelect('year-select-standalone', { value: 2022, label: '2022' });
      expect(barSeries()).toEqual({ 2022: [0, 1, 1] });
      expect(screen.getByText('3 Issue Types | 2022')).toBeInTheDocument();

      changeSelect('year-select-standalone', null);
      expect(screen.getByText('3 Issue Types | 2024')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Compare Years' }));
      expect(screen.getByRole('button', { name: 'Compare Years' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(latestSelect('year-select-standalone').isMulti).toBe(true);
      expect(Object.keys(barSeries())).toEqual(['2020', '2022', '2023', '2024']);
    });

    it('clears every filter and closes the drill-down', async () => {
      renderChart();
      await waitForRecords();

      clickBar('Technical', 2024);
      expect(drillRegion()).toBeInTheDocument();

      changeSelect('issue-type-select-standalone', [{ value: 'Safety' }]);
      changeSelect('year-select-standalone', [{ value: 2022 }]);
      changeSelect('project-select-standalone', [{ value: P1 }]);
      changeSelect('reporter-select-standalone', [{ value: U1 }]);
      changeSelect('severity-select-standalone', [{ value: 'Low' }]);
      expect(
        screen.getByText('1 Issue Types | 2022–2022 | Project/Reporter/Severity filtered'),
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Clear all issue chart filters' }));
      expect(screen.getByText('3 Issue Types | 2020–2024')).toBeInTheDocument();
      expect(drillRegion()).not.toBeInTheDocument();
      [
        'issue-type-select-standalone',
        'year-select-standalone',
        'project-select-standalone',
        'reporter-select-standalone',
        'severity-select-standalone',
      ].forEach(id => expect(latestSelect(id).value).toEqual([]));
      expect(barSeries()['2024']).toEqual([1, 1, 3]);
      expect(screen.getByText('of 5 open issues are Technical')).toBeInTheDocument();

      // With no type filter, the drill-down and tooltip use every valid type
      clickBar('Technical', 2024);
      expect(within(drillRegion()).getByRole('heading', { level: 3 })).toHaveTextContent(
        'Technical · 2024 — 3 issues',
      );
      const { afterLabel } = mocks.chartProps.options.plugins.tooltip.callbacks;
      expect(afterLabel({ label: 'Technical', dataset: { label: '2024' }, raw: 3 })).toEqual([
        'Change vs 2023: ▲ +3',
        'Unresolved: 2 · Resolved: 1',
      ]);

      // Clearing also resets the chosen single year
      fireEvent.click(screen.getByRole('button', { name: 'Single Year' }));
      changeSelect('year-select-standalone', { value: 2022 });
      expect(screen.getByText('3 Issue Types | 2022')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Clear all issue chart filters' }));
      expect(screen.getByText('3 Issue Types | 2024')).toBeInTheDocument();
    });
  });

  describe('drill-down', () => {
    it('lists the issues behind a bar with month, project and sub-category breakdowns', async () => {
      renderChart();
      await waitForRecords();

      clickBar('Technical', 2024);
      const region = screen.getByRole('region', { name: 'Technical issues in 2024' });
      expect(within(region).getByRole('heading', { level: 3 })).toHaveTextContent(
        'Technical · 2024 — 3 issues',
      );

      const breakdown = () =>
        within(region)
          .getAllByRole('listitem')
          .map(item => item.textContent);
      expect(within(region).getByRole('button', { name: 'Month' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(breakdown()).toEqual(['Jan1', 'Mar2']);

      fireEvent.click(within(region).getByRole('button', { name: 'Project' }));
      expect(within(region).getByRole('button', { name: 'Project' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(breakdown()).toEqual(['Alpha Tower2', 'Beta Site1']);

      fireEvent.click(within(region).getByRole('button', { name: 'Sub-category' }));
      expect(breakdown()).toEqual(['Technical12', 'Technical21']);

      const rows = within(region)
        .getAllByRole('row')
        .slice(1)
        .map(row =>
          within(row)
            .getAllByRole('cell')
            .map(cell => cell.textContent),
        );
      expect(rows).toEqual([
        ['2024-01-05', 'Fallback text body', 'Beta Site', 'Technical2', 'Low', 'closed'],
        ['2024-03-10', 'Broken pump', 'Alpha Tower', 'Technical1', 'High', 'open'],
        ['2024-03-20', '—', 'Alpha Tower', 'Technical1', 'Critical', 'open'],
      ]);
      expect(within(region).getByText('Broken pump')).toHaveAttribute('title', 'Pump, "main" line');
    });

    it('exports the drilled issues as an escaped CSV', async () => {
      renderChart();
      await waitForRecords();

      clickBar('Technical', 2024);
      fireEvent.click(within(drillRegion()).getByRole('button', { name: 'Export CSV' }));

      expect(downloads).toEqual([
        { download: 'issues-technical-2024.csv', href: 'blob:issue-chart' },
      ]);
      expect(blobs[0].type).toBe('text/csv;charset=utf-8;');
      expect(await readBlob(blobs[0])).toBe(
        [
          'Date,Title,Description,Project,Sub-category,Severity,Status',
          '2024-01-05,,Fallback text body,Beta Site,Technical2,Low,closed',
          '2024-03-10,Broken pump,"Pump, ""main"" line",Alpha Tower,Technical1,High,open',
          '2024-03-20,,,Alpha Tower,Technical1,Critical,open',
        ].join('\n'),
      );
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:issue-chart');
    });

    it('shows fallbacks for issues without a title, project, severity or status', async () => {
      renderChart();
      await waitForRecords();

      clickBar('Safety', 2022);
      const region = screen.getByRole('region', { name: 'Safety issues in 2022' });
      const cells = within(within(region).getAllByRole('row')[1])
        .getAllByRole('cell')
        .map(cell => cell.textContent);
      expect(cells).toEqual(['2022-02-02', '—', '—', 'Safety', 'Unspecified', '']);

      fireEvent.click(within(region).getByRole('button', { name: 'Project' }));
      expect(
        within(region)
          .getAllByRole('listitem')
          .map(item => item.textContent),
      ).toEqual(['—1']);

      fireEvent.click(within(region).getByRole('button', { name: 'Export CSV' }));
      expect(await readBlob(blobs[0])).toBe(
        [
          'Date,Title,Description,Project,Sub-category,Severity,Status',
          '2022-02-02,,,—,Safety,Unspecified,',
        ].join('\n'),
      );
    });

    it('labels unnamed projects with a short id and slugs the CSV file name', async () => {
      renderChart();
      await waitForRecords();

      clickBar('Electrical Wiring Problem', 2024);
      const region = screen.getByRole('region', {
        name: 'Electrical Wiring Problem issues in 2024',
      });
      expect(within(region).getByText('Project xyz333')).toBeInTheDocument();

      fireEvent.click(within(region).getByRole('button', { name: 'Export CSV' }));
      expect(downloads[0].download).toBe('issues-electrical-wiring-problem-2024.csv');
    });

    it('shows a message when a bar has no matching issue records', async () => {
      renderChart();
      await waitForRecords();

      clickBar('Electrical Wiring Problem', 2020);
      const region = drillRegion();
      expect(within(region).getByRole('heading', { level: 3 })).toHaveTextContent(
        'Electrical Wiring Problem · 2020 — 0 issues',
      );
      expect(within(region).getByText('No issue records found for this bar.')).toBeInTheDocument();
      expect(within(region).queryByRole('table')).not.toBeInTheDocument();
      expect(within(region).getByRole('button', { name: 'Export CSV' })).toBeDisabled();
    });

    it('closes from the close button', async () => {
      renderChart();
      await waitForRecords();

      clickBar('Technical', 2024);
      fireEvent.click(screen.getByRole('button', { name: 'Close issue details' }));
      expect(drillRegion()).not.toBeInTheDocument();
    });

    it('ignores clicks on empty space, the average line and unknown bars', async () => {
      renderChart();
      await waitForRecords();

      const { data, options } = mocks.chartProps;
      act(() => {
        options.onClick(null, [], { data });
        options.onClick(null, undefined, { data });
        options.onClick(null, [{ datasetIndex: 0, index: 0 }], { data });
        options.onClick(null, [{ datasetIndex: 1, index: 99 }], { data });
        options.onClick(null, [{ datasetIndex: 99, index: 0 }], { data });
      });
      expect(drillRegion()).not.toBeInTheDocument();
    });

    it('hides the drill-down when filters remove its bar', async () => {
      renderChart();
      await waitForRecords();

      clickBar('Technical', 2024);
      changeSelect('issue-type-select-standalone', [{ value: 'Safety' }]);
      expect(drillRegion()).not.toBeInTheDocument();

      changeSelect('issue-type-select-standalone', null);
      expect(drillRegion()).toBeInTheDocument();

      changeSelect('year-select-standalone', [{ value: 2022 }]);
      expect(drillRegion()).not.toBeInTheDocument();
    });

    it('only counts issues that match the record filters', async () => {
      renderChart();
      await waitForRecords();

      changeSelect('reporter-select-standalone', [{ value: U1 }]);
      clickBar('Technical', 2024);
      expect(within(drillRegion()).getByRole('heading', { level: 3 })).toHaveTextContent(
        'Technical · 2024 — 1 issues',
      );
      expect(within(drillRegion()).getByText('Broken pump')).toBeInTheDocument();
    });
  });

  describe('chart options', () => {
    it('sets the cursor on hover', async () => {
      renderChart();
      await waitForRecords();

      const { onHover } = mocks.chartProps.options;
      const target = { style: {} };
      onHover({ native: { target } }, [{}]);
      expect(target.style.cursor).toBe('pointer');
      onHover({ native: { target } }, []);
      expect(target.style.cursor).toBe('default');
      onHover({ native: { target } }, undefined);
      expect(target.style.cursor).toBe('default');
      expect(() => onHover({}, [{}])).not.toThrow();
      expect(() => onHover(undefined, [])).not.toThrow();
    });

    it('builds tooltip titles, labels and year-over-year details', async () => {
      renderChart();
      await waitForRecords();

      const { title, label, afterLabel } = mocks.chartProps.options.plugins.tooltip.callbacks;
      expect(title([{ label: 'Safety' }])).toBe('Safety');
      expect(title([])).toBe('');
      expect(title(undefined)).toBe('');

      expect(label({ dataset: { label: '2024' }, raw: 3 })).toBe('2024: 3 (60.0%)');
      expect(label({ dataset: { label: '1999' }, raw: undefined })).toBe('1999: 0 (0.0%)');
      expect(label({ dataset: { label: 'Average per year', type: 'line' }, raw: 1.5 })).toBe(
        'Average per year: 1.5',
      );

      expect(afterLabel({ label: 'Technical', dataset: { label: '2024' }, raw: 3 })).toEqual([
        'Change vs 2023: ▲ +3',
        'Unresolved: 2 · Resolved: 1',
      ]);
      expect(afterLabel({ label: 'Technical', dataset: { label: '2023' }, raw: 0 })).toEqual([
        'Change vs 2022: ▼ -1 (100%)',
      ]);
      expect(afterLabel({ label: 'Technical', dataset: { label: '2022' }, raw: 1 })).toEqual([
        'No data for 2021 to compare',
        'Unresolved: 1 · Resolved: 0',
      ]);
      expect(afterLabel({ label: 'Safety', dataset: { label: '2024' } })).toEqual([
        'Change vs 2023: ▼ -1 (100%)',
        'Unresolved: 0 · Resolved: 1',
      ]);
      expect(afterLabel({ label: 'Average per year', dataset: { type: 'line' } })).toEqual([]);
    });

    it('highlights the top issue type in bar colors and borders', async () => {
      renderChart();
      await waitForRecords();

      const { backgroundColor, borderWidth } = mocks.chartProps.options.datasets.bar;
      const hsl = { backgroundColor: 'hsl(200, 50%, 40%)' };
      // Safety (index 1) has the highest total
      expect(backgroundColor({ dataIndex: 1, dataset: hsl })).toBe('hsla(200, 50%, 40%, 0.9)');
      expect(backgroundColor({ dataIndex: 0, dataset: hsl })).toBe('hsla(200, 50%, 40%, 0.55)');
      expect(backgroundColor({ dataIndex: 1, dataset: { backgroundColor: '#2563EB' } })).toBe(
        '#2563EB',
      );
      expect(borderWidth({ dataIndex: 1 })).toBe(2);
      expect(borderWidth({ dataIndex: 0 })).toBe(1.5);
    });

    it('toggles a dataset from the legend', async () => {
      renderChart();
      await waitForRecords();

      const { onClick } = mocks.chartProps.options.plugins.legend;
      const chart = {
        isDatasetVisible: vi.fn(() => true),
        setDatasetVisibility: vi.fn(),
        update: vi.fn(),
      };
      onClick({}, { datasetIndex: 2 }, { chart });
      expect(chart.setDatasetVisibility).toHaveBeenCalledWith(2, false);
      expect(chart.update).toHaveBeenCalledTimes(1);

      chart.isDatasetVisible.mockReturnValue(false);
      onClick({}, { datasetIndex: 2 }, { chart });
      expect(chart.setDatasetVisibility).toHaveBeenLastCalledWith(2, true);
    });

    it('wraps long desktop x-axis labels and falls back to tick labels or values', async () => {
      renderChart();
      await waitForRecords();

      const { callback } = mocks.chartProps.options.scales.x.ticks;
      expect(callback(0, 0)).toEqual(['Electrical', 'Wiring', 'Problem']);
      expect(callback(1, 1)).toBe('Safety');
      expect(callback(2, 2)).toBe('Technical');
      expect(callback('x', 7, { 7: { label: 'Maintenance' } })).toEqual(['Maintenance']);
      expect(callback(5, 5, undefined)).toBe('5');
    });

    it('uses standalone layout, title and tick settings in light mode', async () => {
      renderChart();
      await waitForRecords();

      const { options } = mocks.chartProps;
      expect(options.layout.padding.bottom).toBe(56);
      expect(options.plugins.title).toMatchObject({ display: true, color: '#232323' });
      expect(options.plugins.issueChartCardTickRotation).toEqual({
        enabled: false,
        isMobile: false,
        narrowChartWidth: 440,
      });
      expect(options.scales.x.ticks).toMatchObject({ maxRotation: 0, font: { size: 12 } });
      expect(options.plugins.issueChartBarValueLabels.color).toBe('#1f2937');
      expect(screen.getByRole('heading', { name: 'Number of Issues Reported by Type' })).toBe(
        screen.getByRole('heading', { level: 2 }),
      );
    });
  });

  describe('chart plugins', () => {
    it('shades every other x-axis band in light and dark mode', async () => {
      const draw = () => {
        const fills = [];
        const ctx = {
          save: vi.fn(),
          restore: vi.fn(),
          fillRect: vi.fn(function fillRect(...args) {
            fills.push([this.fillStyle, ...args]);
          }),
        };
        const plugin = getPlugin('xAxisBackground');
        plugin.beforeDraw({ ctx, chartArea: { top: 10, bottom: 110 }, scales: {} });
        expect(ctx.save).not.toHaveBeenCalled();
        plugin.beforeDraw({
          ctx,
          chartArea: { top: 10, bottom: 110 },
          scales: {
            x: {
              ticks: [{}, {}, {}, {}, {}],
              left: 0,
              right: 500,
              getPixelForTick: index => 50 + 100 * index,
            },
          },
        });
        expect(ctx.restore).toHaveBeenCalledTimes(1);
        return fills;
      };

      const { unmount: unmountLight } = renderChart({ recordsImpl: () => new Promise(() => {}) });
      expect(draw()).toEqual([
        ['rgba(0,0,0,0.08)', 0, 10, 100, 100],
        ['rgba(0,0,0,0.08)', 200, 10, 100, 100],
        ['rgba(0,0,0,0.08)', 400, 10, 100, 100],
      ]);
      unmountLight();

      renderChart({ darkMode: true, recordsImpl: () => new Promise(() => {}) });
      expect(draw()[0][0]).toBe('rgba(255,255,255,0.05)');
    });

    it('rotates card x-axis ticks for mobile and narrow charts only', () => {
      renderChart({ recordsImpl: () => new Promise(() => {}) });
      const plugin = getPlugin('issueChartCardTickRotation');
      const makeChart = extra => ({
        options: { scales: { x: { ticks: {} } } },
        data: { labels: ['Gas Leak Detected'] },
        ...extra,
      });
      const enabled = { enabled: true, isMobile: false, narrowChartWidth: 440 };

      const untouched = makeChart({ width: 800 });
      plugin.beforeUpdate(untouched, {});
      plugin.beforeUpdate(untouched, {}, { enabled: false });
      expect(untouched.options.scales.x.ticks).toEqual({});
      expect(() => plugin.beforeUpdate({ options: {} }, {}, enabled)).not.toThrow();

      const wide = makeChart({ width: 800 });
      plugin.beforeUpdate(wide, {}, enabled);
      expect(wide.options.scales.x.ticks.maxRotation).toBe(0);
      expect(wide.options.scales.x.ticks.minRotation).toBe(0);
      expect(wide.options.scales.x.ticks.callback(0, 0)).toEqual(['Gas Leak', 'Detected']);

      const narrow = makeChart({ width: 0, canvas: { clientWidth: 300 } });
      plugin.beforeUpdate(narrow, {}, enabled);
      expect(narrow.options.scales.x.ticks.maxRotation).toBe(45);
      expect(narrow.options.scales.x.ticks.callback(0, 0)).toBe('Gas Leak Detected');

      const mobile = makeChart({ width: 300 });
      plugin.beforeUpdate(mobile, {}, { ...enabled, isMobile: true });
      expect(mobile.options.scales.x.ticks.minRotation).toBe(90);
      expect(mobile.options.scales.x.ticks.callback(0, 0)).toBe('Gas Leak Detected');

      const unmeasured = { options: { scales: { x: { ticks: {} } } } };
      plugin.beforeUpdate(unmeasured, {}, enabled);
      expect(unmeasured.options.scales.x.ticks.maxRotation).toBe(0);
      expect(unmeasured.options.scales.x.ticks.callback(3, 0, [{ label: 'From Tick' }])).toBe(
        'From Tick',
      );
    });

    it('draws bar value labels sized to the bar width', () => {
      renderChart({ recordsImpl: () => new Promise(() => {}) });
      const plugin = getPlugin('issueChartBarValueLabels');
      expect(() => plugin.afterDatasetsDraw({}, {})).not.toThrow();

      const makeCtx = () => {
        const calls = [];
        return {
          calls,
          save: vi.fn(),
          restore: vi.fn(),
          fillText: vi.fn(function fillText(text, x, y) {
            calls.push([this.fillStyle, this.font, text, x, y]);
          }),
        };
      };
      const metas = {
        1: {
          data: [{}, { x: 10, y: 50, width: 20 }, { x: 20, y: 60, width: 4 }, {}, { x: 40, y: 80 }],
        },
        3: { data: [{ x: 1, y: 1 }] },
      };
      const chart = ctx => ({
        ctx,
        data: {
          datasets: [
            { type: 'line', data: [5] },
            { data: [0, 5, '3', undefined, 2] },
            { data: [9] },
            {},
          ],
        },
        isDatasetVisible: index => index !== 2,
        getDatasetMeta: index => metas[index],
      });

      const ctx = makeCtx();
      plugin.afterDatasetsDraw(chart(ctx), {}, { enabled: true, color: '#abcdef' });
      expect(ctx.textAlign).toBe('center');
      expect(ctx.textBaseline).toBe('bottom');
      expect(ctx.calls).toEqual([
        ['#abcdef', '600 12px sans-serif', '5', 10, 48],
        ['#abcdef', '600 8px sans-serif', '3', 20, 58],
        ['#abcdef', '600 9px sans-serif', '2', 40, 78],
      ]);
      expect(ctx.restore).toHaveBeenCalledTimes(1);

      const defaultCtx = makeCtx();
      plugin.afterDatasetsDraw(chart(defaultCtx), {}, { enabled: true });
      expect(defaultCtx.calls[0][0]).toBe('#232323');
    });
  });

  describe('themes, variants and screen size', () => {
    it('applies dark-mode colors to the wrapper, chart and average line', async () => {
      const { container } = renderChart({ darkMode: true });
      await waitForRecords();

      // eslint-disable-next-line testing-library/no-node-access
      expect(container.firstChild).toHaveClass('bg-oxford-blue', 'text-light', 'dark');
      const { data, options } = mocks.chartProps;
      expect(data.datasets[0]).toMatchObject({
        borderColor: '#facc15',
        backgroundColor: '#facc15',
      });
      expect(options.plugins.legend.labels.color).toBe('#cfd7e3');
      expect(options.plugins.tooltip.backgroundColor).toBe('#232323');
      expect(options.plugins.issueChartBarValueLabels.color).toBe('#f3f4f6');

      clickBar('Technical', 2024);
      expect(drillRegion().className).toMatch(/issueDrillDownDark/);
      fireEvent.click(screen.getByRole('button', { name: 'Single Year' }));
      expect(screen.getByLabelText('Select a year')).toBeInTheDocument();
      expect(latestSelect('year-select-standalone').className).toMatch(/issueChartSelectDark/);
    });

    it('styles every select part for light and dark mode', async () => {
      const { unmount: unmountLight } = renderChart();
      await waitForRecords();
      const lightStyles = latestSelect('issue-type-select-standalone').styles;
      unmountLight();
      mocks.selectProps.length = 0;

      renderChart({ darkMode: true });
      await waitForRecords();
      const darkStyles = latestSelect('issue-type-select-standalone').styles;

      const resolve = (styles, state = {}) =>
        Object.fromEntries(
          Object.entries(styles).map(([key, fn]) => [key, fn({ provided: true }, state)]),
        );
      const lightResolved = resolve(lightStyles, { isFocused: false });
      const darkResolved = resolve(darkStyles, { isFocused: false });

      Object.values(lightResolved).forEach(style => expect(style.provided).toBe(true));
      expect(lightResolved.control).toMatchObject({
        backgroundColor: '#ffffff',
        borderColor: '#ccc',
      });
      expect(darkResolved.control).toMatchObject({
        backgroundColor: '#22272e',
        borderColor: '#3d444d',
      });
      expect(lightResolved.control['&:hover'].borderColor).toBe('#bbb');
      expect(darkResolved.control['&:hover'].borderColor).toBe('#3d444d');
      expect(lightResolved.valueContainer.flexWrap).toBe('wrap');
      expect(lightResolved.menuList.maxHeight).toBe(220);
      expect(lightResolved.indicatorsContainer.paddingRight).toBe(6);
      expect(lightResolved.multiValueRemove.display).toBe('flex');
      [
        ['input', 'color', '#333', '#cfd7e3'],
        ['menu', 'backgroundColor', '#ffffff', '#1e1e1e'],
        ['groupHeading', 'color', '#4a5568', '#cfd7e3'],
        ['singleValue', 'color', '#333', '#cfd7e3'],
        ['multiValue', 'backgroundColor', '#e2e8f0', '#3d444d'],
        ['multiValueLabel', 'color', '#333', '#cfd7e3'],
        ['placeholder', 'color', '#6b7280', '#aab1bf'],
        ['indicatorsSeparator', 'backgroundColor', '#e5e7eb', '#3d444d'],
        ['option', 'color', '#333', '#cfd7e3'],
        ['option', 'backgroundColor', 'transparent', 'transparent'],
      ].forEach(([part, prop, lightValue, darkValue]) => {
        expect(lightResolved[part][prop]).toBe(lightValue);
        expect(darkResolved[part][prop]).toBe(darkValue);
      });

      expect(lightStyles.option({}, { isFocused: true })).toMatchObject({
        backgroundColor: '#e2e8f0',
        color: '#1a202c',
      });
      expect(darkStyles.option({}, { isFocused: true })).toMatchObject({
        backgroundColor: '#4caf50',
        color: '#fff',
      });
    });

    it('renders the card variant without the page wrapper or chart title', async () => {
      const { container } = renderChart({ props: { variant: 'card' } });
      await waitForRecords('card');

      // eslint-disable-next-line testing-library/no-node-access
      expect(container.firstChild).toBe(screen.getByRole('region', { name: 'Issues bar chart' }));
      expect(
        screen.getByRole('heading', { name: 'Number of Issues Reported by Type' }),
      ).toBeInTheDocument();
      expect(screen.getByLabelText('Filter issues by type')).toHaveAttribute(
        'id',
        'issue-type-select-card',
      );
      const { options } = mocks.chartProps;
      expect(options.plugins.title.display).toBe(false);
      expect(options.layout.padding.bottom).toBe(8);
      expect(options.plugins.issueChartCardTickRotation.enabled).toBe(true);
      expect(options.scales.x.ticks.font.size).toBe(8);
    });

    it('hides the heading when showTitle is false', () => {
      renderChart({ props: { showTitle: false }, recordsImpl: () => new Promise(() => {}) });
      expect(
        screen.queryByRole('heading', { name: 'Number of Issues Reported by Type' }),
      ).not.toBeInTheDocument();
    });

    it('switches to mobile tick settings when the window shrinks', async () => {
      renderChart({ props: { variant: 'card' } });
      await waitForRecords('card');
      expect(mocks.chartProps.options.plugins.issueChartCardTickRotation.isMobile).toBe(false);

      setInnerWidth(500);
      act(() => {
        window.dispatchEvent(new Event('resize'));
      });
      const { options } = mocks.chartProps;
      expect(options.plugins.issueChartCardTickRotation.isMobile).toBe(true);
      expect(options.scales.x.ticks).toMatchObject({
        maxRotation: 90,
        minRotation: 90,
        font: { size: 12 },
      });
    });

    it('keeps long labels unwrapped on a mobile-width first render', async () => {
      setInnerWidth(500);
      renderChart();
      await waitForRecords();

      expect(mocks.chartProps.options.scales.x.ticks.callback(0, 0)).toBe(
        'Electrical Wiring Problem',
      );
    });
  });

  describe('exports', () => {
    it('exports the chart data as CSV', async () => {
      renderChart();
      await waitForRecords();

      fireEvent.click(screen.getByRole('button', { name: 'Export chart data (CSV)' }));
      expect(downloads).toEqual([
        { download: 'issue-chart-summary.csv', href: 'blob:issue-chart' },
      ]);
      expect(await readBlob(blobs[0])).toBe(
        [
          'Issue Type,2020,2022,2023,2024',
          'Electrical Wiring Problem,0,0,0,1',
          'Safety,1,1,1,1',
          'Technical,0,1,0,3',
        ].join('\n'),
      );
    });

    it('exports a PNG on a solid background', async () => {
      renderChart();
      await waitForRecords();

      fireEvent.click(screen.getByRole('button', { name: 'Export PNG' }));
      expect(canvasFills).toEqual(['#ffffff']);
      expect(downloads).toEqual([
        { download: 'issue-chart.png', href: 'data:image/png;base64,AAAA' },
      ]);
    });

    it('uses the dark background for a dark-mode PNG', async () => {
      renderChart({ darkMode: true });
      await waitForRecords();

      fireEvent.click(screen.getByRole('button', { name: 'Export PNG' }));
      expect(canvasFills).toEqual(['#1c2541']);
    });

    it('prints the chart image from a hidden frame for PDF export', async () => {
      renderChart();
      await waitForRecords();

      const frameWindow = { focus: vi.fn(), print: vi.fn() };
      vi.spyOn(HTMLIFrameElement.prototype, 'contentWindow', 'get').mockReturnValue(frameWindow);
      const appendSpy = vi.spyOn(document.body, 'appendChild');
      vi.useFakeTimers();

      fireEvent.click(screen.getByRole('button', { name: 'Export PDF' }));
      const frame = appendSpy.mock.calls
        .map(([node]) => node)
        .find(node => node.tagName === 'IFRAME');
      expect(frame.style.position).toBe('fixed');
      expect(frame.srcdoc).toContain('<title>Issue Chart</title>');
      expect(frame.srcdoc).toContain('<img src="data:image/png;base64,AAAA"');

      frame.onload();
      expect(frameWindow.focus).toHaveBeenCalled();
      expect(frameWindow.print).toHaveBeenCalled();
      expect(document.body).toContainElement(frame);

      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(document.body).not.toContainElement(frame);
    });

    it('does nothing for PNG or PDF export when the chart has no canvas', async () => {
      mocks.chart = null;
      renderChart();
      await waitForRecords();

      const appendSpy = vi.spyOn(document.body, 'appendChild');
      fireEvent.click(screen.getByRole('button', { name: 'Export PNG' }));
      fireEvent.click(screen.getByRole('button', { name: 'Export PDF' }));
      expect(downloads).toEqual([]);
      expect(appendSpy).not.toHaveBeenCalled();
      expect(HTMLCanvasElement.prototype.toDataURL).not.toHaveBeenCalled();
    });
  });
});
