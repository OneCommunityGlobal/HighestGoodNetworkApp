import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import '@testing-library/jest-dom/extend-expect';
import InjuryCategoryBarChart from '../InjuryCategoryBarChart';

// Recharts needs real layout to draw; render the Legend payload as a plain list instead.
vi.mock('recharts', () => {
  const PassThrough = ({ children }) => <div>{children}</div>;
  const Nothing = () => null;
  return {
    ResponsiveContainer: PassThrough,
    BarChart: PassThrough,
    Bar: Nothing,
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

const renderChart = () =>
  render(
    <Provider
      store={mockStore({
        bmInjury: { data, loading: false, error: null, projects, severities: [], injuryTypes: [] },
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
