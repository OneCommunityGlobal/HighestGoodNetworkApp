import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import '@testing-library/jest-dom/extend-expect';
import { ENDPOINTS } from '../../../../../utils/URL';
import ExpenseBarChart from '../ExpenseBarChart';

vi.mock('axios');

// Recharts needs real layout to draw; render the bar data as a plain list instead.
vi.mock('recharts', () => {
  const Nothing = () => null;
  return {
    ResponsiveContainer: ({ children }) => <div>{children}</div>,
    BarChart: ({ data }) => (
      <ul aria-label="bars">
        {data.map(d => (
          <li key={d.projectId}>{`${d.project}: planned ${d.planned}, actual ${d.actual}`}</li>
        ))}
      </ul>
    ),
    Bar: Nothing,
    XAxis: Nothing,
    YAxis: Nothing,
    Tooltip: Nothing,
    LabelList: Nothing,
    Cell: Nothing,
  };
});

const B1 = '65419e61105441587e2dec99';
const B2 = '654946b2bc5772e8caf7e962';
const projectNames = [
  { projectId: B2, projectName: 'Building 2' },
  { projectId: B1, projectName: 'Building 1' },
];
const rows = {
  all: [
    { projectId: B1, projectName: 'Building 1', planned: 1000, actual: 1200 },
    { projectId: B2, projectName: 'Building 2', planned: 2000, actual: 1500 },
  ],
  [B1]: [{ projectId: B1, projectName: 'Building 1', planned: 1000, actual: 1200 }],
};

const mockApi = (costRows = rows) =>
  axios.get.mockImplementation((url, config) => {
    if (url === ENDPOINTS.BM_PROJECTS_NAMES) return Promise.resolve({ data: projectNames });
    const id = config?.params?.projectId;
    return Promise.resolve({ data: costRows[id || 'all'] || [] });
  });

const costCalls = () =>
  axios.get.mock.calls.filter(([url]) => url === ENDPOINTS.BM_PLANNED_VS_ACTUAL_COST);
const bars = () =>
  within(screen.getByRole('list', { name: 'bars' }))
    .getAllByRole('listitem')
    .map(li => li.textContent);

describe('ExpenseBarChart (Planned vs Actual Cost)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApi();
  });

  it('lists real BM projects in the Project dropdown, not demo projects', async () => {
    render(<ExpenseBarChart darkMode={false} />);
    const select = screen.getByLabelText('Project');
    await within(select).findByRole('option', { name: 'Building 1' });
    expect(
      within(select)
        .getAllByRole('option')
        .map(o => o.textContent),
    ).toEqual(['All', 'Building 1', 'Building 2']);
    expect(screen.queryByText('Project A')).not.toBeInTheDocument();
  });

  it('shows every project with cost data when All is selected', async () => {
    render(<ExpenseBarChart darkMode={false} />);
    await screen.findByRole('list', { name: 'bars' });
    expect(costCalls()[0][1]).toEqual({ params: {} });
    expect(bars()).toEqual([
      'Building 1: planned 1000, actual 1200',
      'Building 2: planned 2000, actual 1500',
    ]);
  });

  it('requests and shows only the selected project with the category filter', async () => {
    render(<ExpenseBarChart darkMode={false} />);
    const select = screen.getByLabelText('Project');
    await within(select).findByRole('option', { name: 'Building 1' });

    fireEvent.change(select, { target: { value: B1 } });
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Plumbing' } });

    await waitFor(() =>
      expect(costCalls().at(-1)[1]).toEqual({ params: { projectId: B1, category: 'Plumbing' } }),
    );
    await waitFor(() => expect(bars()).toEqual(['Building 1: planned 1000, actual 1200']));
  });

  it('shows the empty state when there is no cost data', async () => {
    mockApi({});
    render(<ExpenseBarChart darkMode={false} />);
    expect(
      await screen.findByText('No data available for the selected filters.'),
    ).toBeInTheDocument();
  });

  it('shows an error when the cost request fails', async () => {
    axios.get.mockImplementation(url =>
      url === ENDPOINTS.BM_PROJECTS_NAMES
        ? Promise.resolve({ data: projectNames })
        : Promise.reject(new Error('boom')),
    );
    render(<ExpenseBarChart darkMode={false} />);
    expect(
      await screen.findByText('Something went wrong while loading chart data.'),
    ).toBeInTheDocument();
  });
});
