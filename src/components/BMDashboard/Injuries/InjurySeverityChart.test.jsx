import React from 'react';
import { render, screen } from '@testing-library/react';
import InjurySeverityDashboard from './InjurySeverityChart';
import { vi } from 'vitest';

const mockDispatch = vi.fn(() => Promise.resolve());

const mockProjects = [
  { _id: 'project-1', name: 'Building 1' },
  { _id: 'project-2', name: 'Building 1' },
];

const mockInjuries = [
  {
    projectId: 'project-1',
    projectName: 'Building 1',
    severity: 'Minor',
    department: 'Welding',
    totalInjuries: 5,
  },
  {
    projectId: 'project-2',
    projectName: 'Building 1',
    severity: 'Minor',
    department: 'Welding',
    totalInjuries: 8,
  },
];

vi.mock('react-redux', () => ({
  connect: () => Component => Component,
  useDispatch: () => mockDispatch,
  useSelector: selector =>
    selector({
      bmProjects: mockProjects,
      bmInjury: { severityData: mockInjuries },
    }),
}));

vi.mock('../../../actions/bmdashboard/injuryActions', () => ({
  fetchInjurySeverity: vi.fn(() => ({ type: 'FETCH_INJURIES' })),
}));

vi.mock('../../../actions/bmdashboard/projectActions', () => ({
  fetchBMProjects: vi.fn(() => ({ type: 'FETCH_PROJECTS' })),
}));

vi.mock('recharts', () => {
  const React = require('react');

  const Container = ({ children }) => <div>{children}</div>;

  const Bar = ({ children, dataKey, stackId }) => (
    <div data-testid="chart-bar" data-key={dataKey} data-stack={stackId}>
      {children}
    </div>
  );

  const LabelList = ({ dataKey, content }) => {
    if (typeof dataKey !== 'function' || !content) return null;

    return (
      <div data-testid="project-label">
        {content({
          x: 0,
          width: 40,
          value: dataKey({}),
          viewBox: { x: 0, y: 0, width: 40, height: 20 },
        })}
      </div>
    );
  };

  return {
    ResponsiveContainer: Container,
    BarChart: Container,
    CartesianGrid: () => null,
    XAxis: () => null,
    YAxis: () => null,
    Tooltip: () => null,
    Legend: () => null,
    Bar,
    LabelList,
  };
});
vi.mock('antd', () => {
  function MockSelect({ children }) {
    return <div>{children}</div>;
  }

  function MockOption({ children }) {
    return <div>{children}</div>;
  }

  function MockRangePicker() {
    return <div />;
  }

  function MockSpin() {
    return <div />;
  }

  MockSelect.Option = MockOption;

  return {
    Select: MockSelect,
    DatePicker: { RangePicker: MockRangePicker },
    Spin: MockSpin,
  };
});
describe('InjurySeverityChart project labels', () => {
  test('renders project names using LabelList', async () => {
    render(<InjurySeverityDashboard darkMode={false} />);

    const labels = await screen.findAllByTestId('project-label');

    expect(labels).toHaveLength(2);
    expect(labels[0]).toHaveTextContent('Building 1');
    expect(labels[1]).toHaveTextContent('Building 1');
  });

  test('keeps projects with identical names separate using their IDs', async () => {
    render(<InjurySeverityDashboard darkMode={false} />);

    const bars = await screen.findAllByTestId('chart-bar');

    expect(bars).toHaveLength(2);
    expect(bars[0]).toHaveAttribute('data-key', 'project-1');
    expect(bars[1]).toHaveAttribute('data-key', 'project-2');
    expect(bars[0]).toHaveAttribute('data-stack', 'project-1');
    expect(bars[1]).toHaveAttribute('data-stack', 'project-2');
  });
});
