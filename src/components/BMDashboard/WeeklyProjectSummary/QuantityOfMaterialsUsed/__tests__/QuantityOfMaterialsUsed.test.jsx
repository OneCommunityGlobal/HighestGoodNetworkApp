import { render, screen, fireEvent, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import moment from 'moment-timezone';
import QuantityOfMaterialsUsed, {
  getMaterialKey,
  filterMaterialsByProjects,
  buildMaterialLabels,
  getRecordDay,
  toDay,
  getPeriodDays,
  isDayInRange,
} from '../QuantityOfMaterialsUsed';

// The real chart needs a canvas; this stand-in shows the labels and values it gets,
// with one button per bar that clicks it like Chart.js does
vi.mock('react-chartjs-2', () => ({
  Bar: ({ data, options }) => (
    <div
      data-testid="quantity-chart"
      data-labels={JSON.stringify(data.labels)}
      data-values={JSON.stringify(data.datasets[0]?.data || [])}
    >
      {data.labels.map((label, index) => (
        <button key={label} type="button" onClick={() => options.onClick(null, [{ index }])}>
          {`bar ${label}`}
        </button>
      ))}
    </div>
  ),
}));

vi.mock('../../../../../actions/bmdashboard/projectActions', () => ({
  fetchBMProjects: () => ({ type: 'TEST_FETCH_BM_PROJECTS' }),
}));

const mockStore = configureMockStore([]);

const building1 = { _id: 'p1', name: 'Building 1' };
const building2 = { _id: 'p2', name: 'Building 2' };
const building3 = { _id: 'p3', name: 'Building 3' };

// A day inside last week, which is the chart's default time period
const lastWeek = moment()
  .subtract(1, 'week')
  .startOf('week')
  .add(2, 'days')
  .toISOString();

const material = (id, project, itemType, used) => ({
  _id: id,
  project,
  itemType,
  updateRecord: [{ date: lastWeek, quantityUsed: used, quantityWasted: 0 }],
});

const bricks = { _id: 't1', name: 'Bricks', unit: 'pieces' };
const cement = { _id: 't2', name: 'Cement', unit: 'kg' };
// A different material type that has the same name as cement
const otherCement = { _id: 't3', name: 'Cement', unit: 'bags' };

const materials = [
  material('m1', building1, bricks, 250),
  material('m2', building1, cement, 76),
  material('m3', building2, bricks, 50),
  material('m4', building2, otherCement, 10),
];

const renderChart = (data = materials) =>
  render(
    <Provider
      store={mockStore({
        theme: { darkMode: false },
        bmProjects: [building1, building2, building3],
      })}
    >
      <QuantityOfMaterialsUsed data={data} />
    </Provider>,
  );

const chartValues = () => {
  const chart = screen.getByTestId('quantity-chart');
  const labels = JSON.parse(chart.dataset.labels);
  const values = JSON.parse(chart.dataset.values);
  return Object.fromEntries(labels.map((label, index) => [label, values[index]]));
};

const pickProject = name => {
  fireEvent.keyDown(screen.getByLabelText('Projects'), { key: 'ArrowDown' });
  fireEvent.click(screen.getByText(name));
};

describe('Quantity of Materials Used helpers', () => {
  it('groups by material type ID and skips records without a type', () => {
    expect(getMaterialKey(materials[1])).toBe('t2');
    expect(getMaterialKey(materials[3])).toBe('t3');
    expect(getMaterialKey({ itemType: null })).toBeNull();
  });

  it('keeps every project when none is selected, and only the chosen ones otherwise', () => {
    expect(filterMaterialsByProjects(materials, [])).toHaveLength(4);
    expect(filterMaterialsByProjects(materials, ['p2']).map(m => m._id)).toEqual(['m3', 'm4']);
    expect(filterMaterialsByProjects(materials, ['p3'])).toEqual([]);
    expect(filterMaterialsByProjects(undefined, ['p1'])).toEqual([]);
  });

  it('adds the unit only when two material types share a name', () => {
    const labels = buildMaterialLabels(materials);
    expect(labels.get('t1')).toBe('Bricks');
    expect(labels.get('t2')).toBe('Cement (kg)');
    expect(labels.get('t3')).toBe('Cement (bags)');
  });
});

describe('Quantity of Materials Used date helpers', () => {
  it('reads a record on its UTC calendar day, like the Updates list', () => {
    expect(getRecordDay('2026-11-03T00:00:00.000Z')).toBe('2026-11-03');
    expect(getRecordDay('2026-11-01T10:00:00.000Z')).toBe('2026-11-01');
    expect(getRecordDay('2026-11-02T23:59:59.999Z')).toBe('2026-11-02');
  });

  it('turns a picked date into the same calendar day', () => {
    expect(toDay(new Date(2026, 10, 1))).toBe('2026-11-01');
    expect(toDay(new Date(2026, 10, 2, 23, 59))).toBe('2026-11-02');
  });

  it('includes both ends of a range and nothing outside it', () => {
    const range = ['2026-11-01', '2026-11-02'];
    expect(isDayInRange('2026-11-01', range)).toBe(true);
    expect(isDayInRange('2026-11-02', range)).toBe(true);
    expect(isDayInRange('2026-10-31', range)).toBe(false);
    expect(isDayInRange('2026-11-03', range)).toBe(false);
    expect(isDayInRange('2026-11-01', null)).toBe(false);
  });

  it('builds custom ranges only once both dates are picked', () => {
    const nov1 = new Date(2026, 10, 1);
    const nov2 = new Date(2026, 10, 2);
    expect(getPeriodDays('Custom', [nov1, nov2], [nov1, nov1])).toEqual({
      one: ['2026-11-01', '2026-11-02'],
      two: ['2026-11-01', '2026-11-01'],
    });
    expect(getPeriodDays('Custom', [nov1, null], [null, null])).toEqual({ one: null, two: null });
  });

  it('builds preset periods and the period they are compared with', () => {
    const now = moment('2026-12-15T12:00:00');
    expect(getPeriodDays('Last Month', [], [], now)).toEqual({
      one: ['2026-11-01', '2026-11-30'],
      two: ['2026-10-01', '2026-10-31'],
    });
    expect(getPeriodDays('This Year', [], [], now)).toEqual({
      one: ['2026-01-01', '2026-12-31'],
      two: ['2025-01-01', '2025-12-31'],
    });
    expect(getPeriodDays('ALL', [], [], now).two).toBeNull();
    expect(getPeriodDays('Unknown', [], [], now)).toEqual({ one: null, two: null });
  });
});

// The cement test 1 case from staging: two material entries of the same type in one project.
// The 2 kg record is dated Nov 3 (UTC), which a US browser's local time puts on the evening of Nov 2.
describe('Quantity of Materials Used custom date ranges', () => {
  const originalTz = process.env.TZ;
  const cementTest1 = { _id: 'ct1', name: 'cement test 1', unit: 'Kilograms' };
  const stagingMaterials = [
    {
      _id: 'm-a',
      project: building1,
      itemType: cementTest1,
      updateRecord: [{ date: '2026-11-01T10:00:00.000Z', quantityUsed: 20, quantityWasted: 3 }],
    },
    {
      _id: 'm-b',
      project: building1,
      itemType: cementTest1,
      updateRecord: [{ date: '2026-11-03T00:00:00.000Z', quantityUsed: 2, quantityWasted: 0 }],
    },
  ];

  beforeAll(() => {
    process.env.TZ = 'America/New_York';
  });

  afterAll(() => {
    process.env.TZ = originalTz;
  });

  const renderCustomRange = (start, end) =>
    render(
      <Provider store={mockStore({ theme: { darkMode: false }, bmProjects: [building1] })}>
        <QuantityOfMaterialsUsed
          data={stagingMaterials}
          comparisonMode="Custom"
          currentDateRange={{ startDate: start, endDate: end }}
          comparisonDateRange={{ comparisonStartDate: start, comparisonEndDate: end }}
        />
      </Provider>,
    );

  it.each([
    ['Nov 1 to Nov 1', new Date(2026, 10, 1), new Date(2026, 10, 1), 20],
    ['Nov 1 to Nov 2', new Date(2026, 10, 1), new Date(2026, 10, 2), 20],
    ['Nov 1 to Nov 3', new Date(2026, 10, 1), new Date(2026, 10, 3), 22],
  ])('shows only the usage recorded from %s', (_label, start, end, expected) => {
    renderCustomRange(start, end);
    expect(chartValues()['cement test 1']).toBe(expected);
  });
});

describe('Quantity of Materials Used chart', () => {
  it('adds up all projects when no project is selected', () => {
    renderChart();
    expect(chartValues()).toEqual({ Bricks: 300, 'Cement (kg)': 76, 'Cement (bags)': 10 });
  });

  it('shows only the selected project usage', () => {
    renderChart();
    pickProject('Building 1');
    expect(chartValues()).toEqual({ Bricks: 250, Cement: 76 });
  });

  it('shows no materials for a project that has none', () => {
    renderChart();
    pickProject('Building 3');
    expect(screen.queryByTestId('quantity-chart')).toBeNull();
    expect(screen.getByText('No material usage in the selected period.')).toBeTruthy();
  });

  it('adds up only the projects that are selected', () => {
    renderChart();
    pickProject('Building 1');
    pickProject('Building 2');
    expect(chartValues()).toEqual({ Bricks: 300, 'Cement (kg)': 76, 'Cement (bags)': 10 });
  });

  it('opens the usage details for the clicked bar with only the selected project', () => {
    renderChart();
    pickProject('Building 2');
    fireEvent.click(screen.getByRole('button', { name: 'bar Bricks' }));

    const details = screen.getByRole('dialog', { name: 'Bricks – Usage Details' });
    expect(within(details).getByText('Building 2')).toBeInTheDocument();
    expect(within(details).getAllByText('50').length).toBeGreaterThan(0);
    expect(within(details).queryByText('Building 1')).not.toBeInTheDocument();
  });

  it('keeps two material types with the same name apart in the details', () => {
    renderChart();
    fireEvent.click(screen.getByRole('button', { name: 'bar Cement (bags)' }));

    const details = screen.getByRole('dialog', { name: 'Cement (bags) – Usage Details' });
    expect(within(details).getByText('Building 2')).toBeInTheDocument();
    expect(within(details).queryByText('Building 1')).not.toBeInTheDocument();
  });

  it('lists only the selected project materials in the materials dropdown', () => {
    renderChart();
    pickProject('Building 2');
    fireEvent.keyDown(screen.getByLabelText('Materials'), { key: 'ArrowDown' });
    expect(screen.getByRole('option', { name: 'Bricks' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Cement' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Cement (kg)' })).not.toBeInTheDocument();
  });
});
