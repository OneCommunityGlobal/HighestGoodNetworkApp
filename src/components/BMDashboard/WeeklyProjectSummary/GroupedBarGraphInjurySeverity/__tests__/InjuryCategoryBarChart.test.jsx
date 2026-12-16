import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import '@testing-library/jest-dom/extend-expect';
import InjuryCategoryBarChart from '../InjuryCategoryBarChart';
import { fetchInjuryData } from '../../../../../actions/bmdashboard/injuryActions';

// Recharts needs real layout to draw; render the Legend payload as a plain list instead.
vi.mock('recharts', () => {
  const PassThrough = ({ children }) => <div>{children}</div>;
  const Nothing = () => null;
  return {
    ResponsiveContainer: PassThrough,
    // Expose the chart rows and bar series so tests can check what would be drawn
    BarChart: ({ data: rows, children }) => (
      <div>
        <pre data-testid="chart-data">{JSON.stringify(rows)}</pre>
        {children}
      </div>
    ),
    Bar: ({ name }) => <span data-testid="bar">{name}</span>,
    XAxis: Nothing,
    YAxis: Nothing,
    Tooltip: Nothing,
    LabelList: Nothing,
    Legend: ({ payload }) => (
      <ul aria-label="legend">
        {payload.map(entry => (
          <li key={entry.id}>{entry.value}</li>
        ))}
      </ul>
    ),
  };
});

vi.mock('../../../../../actions/bmdashboard/injuryActions', () => ({
  fetchInjuryData: vi.fn(() => ({ type: 'FETCH_INJURY_DATA_TEST' })),
  fetchSeverities: vi.fn(() => ({ type: 'FETCH_SEVERITIES_TEST' })),
  fetchInjuryTypes: vi.fn(() => ({ type: 'FETCH_INJURY_TYPES_TEST' })),
  fetchInjuryProjects: vi.fn(() => ({ type: 'FETCH_INJURY_PROJECTS_TEST' })),
}));

const projects = [
  { _id: 'p1', name: 'Building 1' },
  { _id: 'p2', name: 'Building 2' },
  { _id: 'p3', name: 'Building 3' },
];

const data = [
  { projectId: 'p1', projectName: 'Building 1', workerCategory: 'Carpenter', totalInjuries: 10 },
  { projectId: 'p2', projectName: 'Building 2', workerCategory: 'Electrician', totalInjuries: 20 },
  { projectId: 'p3', projectName: 'Building 3', workerCategory: 'Plumber', totalInjuries: 5 },
];

const mockStore = configureMockStore([]);

const renderChart = ({ projectList = projects, rows = data } = {}) =>
  render(
    <Provider
      store={mockStore({
        bmInjury: {
          data: rows,
          loading: false,
          error: null,
          projects: projectList,
          severities: [],
          injuryTypes: [],
        },
        theme: { darkMode: false },
      })}
    >
      <InjuryCategoryBarChart />
    </Provider>,
  );

const legendItems = () =>
  within(screen.getByRole('list', { name: 'legend' }))
    .getAllByRole('listitem')
    .map(item => item.textContent);

const selectProject = name => {
  const input = screen.getByLabelText('Projects');
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  fireEvent.click(screen.getByText(name, { selector: '[class*="injurySelect__option"]' }));
};

describe('InjuryCategoryBarChart legend', () => {
  test('shows every project when no project is selected', () => {
    renderChart();
    expect(legendItems()).toEqual(['Building 1', 'Building 2', 'Building 3']);
  });

  test('shows only the selected project', () => {
    renderChart();
    selectProject('Building 1');
    expect(legendItems()).toEqual(['Building 1']);
  });

  test('shows only the selected projects when several are selected', () => {
    renderChart();
    selectProject('Building 1');
    selectProject('Building 2');
    expect(legendItems()).toEqual(['Building 1', 'Building 2']);
  });

  test('returns to every project when the selection is cleared', () => {
    renderChart();
    selectProject('Building 1');
    fireEvent.mouseDown(
      screen.getByText('', { selector: '[class*="injurySelect__clear-indicator"]' }),
    );
    expect(legendItems()).toEqual(['Building 1', 'Building 2', 'Building 3']);
  });
});

describe('InjuryCategoryBarChart projects that share a legacy project ID', () => {
  // Legacy injury rows reuse one projectId across different project names
  const sharedId = '688d0890f53efb004d5192a6';
  const sharedProjects = [
    { _id: sharedId, name: 'akv_test' },
    { _id: sharedId, name: 'Building 1' },
    { _id: sharedId, name: 'Building 2' },
  ];
  const sharedRows = [
    { projectId: sharedId, projectName: 'akv_test', workerCategory: 'Carpenter', totalInjuries: 1 },
    {
      projectId: sharedId,
      projectName: 'Building 1',
      workerCategory: 'Carpenter',
      totalInjuries: 2,
    },
    {
      projectId: sharedId,
      projectName: 'Building 2',
      workerCategory: 'Carpenter',
      totalInjuries: 3,
    },
  ];

  const projectOptions = () => {
    fireEvent.keyDown(screen.getByLabelText('Projects'), { key: 'ArrowDown' });
    return screen
      .getAllByText(/.+/, { selector: '[class*="injurySelect__option"]' })
      .map(option => option.textContent);
  };

  test('lists every project name once', () => {
    renderChart({ projectList: sharedProjects, rows: sharedRows });
    expect(projectOptions()).toEqual(['akv_test', 'Building 1', 'Building 2']);
  });

  test('shows a legend entry for every project name', () => {
    renderChart({ projectList: sharedProjects, rows: sharedRows });
    expect(legendItems()).toEqual(['akv_test', 'Building 1', 'Building 2']);
  });

  test('shows only the selected project bars without asking the API to filter by project', () => {
    renderChart({ projectList: sharedProjects, rows: sharedRows });
    selectProject('Building 1');
    expect(screen.getAllByTestId('bar').map(bar => bar.textContent)).toEqual(['building 1']);
    expect(fetchInjuryData).not.toHaveBeenCalledWith(
      expect.objectContaining({ projectIds: expect.anything() }),
    );
    expect(fetchInjuryData).not.toHaveBeenCalledWith(
      expect.objectContaining({ projectNames: expect.anything() }),
    );
  });
});

describe('InjuryCategoryBarChart rows saved without a project name', () => {
  const sharedId = '688d0890f53efb004d5192a6';
  const projectsWithIds = [
    { _id: 'b1', name: 'Building 1', projectIds: ['b1', sharedId] },
    { _id: sharedId, name: 'Building 2', projectIds: [sharedId] },
  ];

  test('joins the project its ID belongs to when only one project uses that ID', () => {
    renderChart({
      projectList: projectsWithIds,
      rows: [
        { projectId: 'b1', projectName: 'Building 1', workerCategory: 'Laborer', totalInjuries: 5 },
        { projectId: 'b1', projectName: '', workerCategory: 'Laborer', totalInjuries: 1 },
      ],
    });
    expect(legendItems()).toEqual(['Building 1', 'Building 2']);
  });

  test('keeps the same total when its project is selected', () => {
    renderChart({
      projectList: projectsWithIds,
      rows: [
        { projectId: 'b1', projectName: 'Building 1', workerCategory: 'Laborer', totalInjuries: 5 },
        { projectId: 'b1', projectName: '', workerCategory: 'Laborer', totalInjuries: 1 },
      ],
    });
    selectProject('Building 1');
    expect(JSON.parse(screen.getByTestId('chart-data').textContent)).toEqual([
      { workerCategory: 'Laborer', 'building 1': 6 },
    ]);
  });

  test('stays Unknown Project when several projects share its ID', () => {
    renderChart({
      projectList: projectsWithIds,
      rows: [{ projectId: sharedId, projectName: '', workerCategory: 'Laborer', totalInjuries: 1 }],
    });
    expect(legendItems()).toEqual(['Building 1', 'Building 2', 'Unknown Project']);
  });
});
