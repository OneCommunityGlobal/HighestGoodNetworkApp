import React from 'react';
import { act, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import httpService from '../../../services/httpService';
import { ApiEndpoint } from '../../../utils/URL';
import ActualCostBreakdown from '../ActualCostBreakdown';

vi.mock('../../../services/httpService', () => ({
  default: {
    get: vi.fn(),
  },
}));

// The component reads the theme from Redux; these tests render it in light mode.
const mockState = { theme: { darkMode: false } };
vi.mock('react-redux', () => ({
  useSelector: selector => selector(mockState),
}));

vi.mock('../../../utils/URL', () => ({
  ApiEndpoint: 'http://localhost:4500/api',
}));

vi.mock('recharts', async () => {
  const ReactModule = await import('react');

  const ResponsiveContainer = ({ children }) => (
    <div data-testid="responsive-container">{children}</div>
  );

  const PieChart = ({ children }) => <div data-testid="pie-chart">{children}</div>;

  const Pie = ({ data, label, children }) => {
    const [showLabels, setShowLabels] = ReactModule.useState(false);

    ReactModule.useEffect(() => {
      setShowLabels(true);
    }, [data]);

    return (
      <svg data-testid="pie">
        {data.map((entry, index) => (
          <g key={entry.name} data-testid={`segment-${entry.name}`}>
            <title>{entry.name}</title>
            <desc data-segment={JSON.stringify(entry)}>{JSON.stringify(entry)}</desc>

            {showLabels &&
              ReactModule.createElement(ChartLabel, {
                label,
                entry,
                index,
                key: JSON.stringify(entry),
              })}
          </g>
        ))}
        {children}
      </svg>
    );
  };

  const ChartLabel = ({ label, entry, index }) => {
    const labelRef = ReactModule.useRef(label);
    const [element, setElement] = ReactModule.useState(null);

    labelRef.current = label;

    ReactModule.useEffect(() => {
      setElement(
        labelRef.current({
          cx: 400,
          cy: 275,
          midAngle: index * 90,
          innerRadius: 110,
          outerRadius: 200,
          value: entry.value,
          payload: entry,
          index,
        }),
      );
    }, [entry, index]);

    return element;
  };

  const Cell = ({ fill }) => <rect data-testid="chart-cell" fill={fill} />;

  const Tooltip = ({ content }) => (
    <div data-testid="chart-tooltips">
      <div data-testid="active-tooltip">
        {ReactModule.cloneElement(content, {
          active: true,
          payload: [
            {
              name: 'Fallback name',
              value: 2000,
              payload: {
                name: 'Plumbing',
                percentage: '40.0',
              },
            },
          ],
        })}
      </div>

      <div data-testid="inactive-tooltip">
        {ReactModule.cloneElement(content, {
          active: false,
          payload: [],
        })}
      </div>

      <div data-testid="empty-tooltip">
        {ReactModule.cloneElement(content, {
          active: true,
          payload: [],
        })}
      </div>

      <div data-testid="missing-payload-tooltip">
        {ReactModule.cloneElement(content, {
          active: true,
        })}
      </div>

      <div data-testid="fallback-tooltip">
        {ReactModule.cloneElement(content, {
          active: true,
          payload: [{ name: 'Fallback category' }],
        })}
      </div>

      <div data-testid="missing-name-tooltip">
        {ReactModule.cloneElement(content, {
          active: true,
          payload: [{}],
        })}
      </div>
    </div>
  );

  return {
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
    Tooltip,
    Legend: () => null,
    LabelList: () => null,
  };
});

const PROJECTS = [
  {
    _id: 'project-1',
    projectName: 'Construction Project A',
  },
  {
    _id: 'project-2',
    projectName: 'Construction Project B',
  },
];

const CATEGORIES = ['Plumbing', 'Electrical', 'Structural', 'Mechanical'];

const COST_DATA = {
  currentTotal: 5000,
  current: {
    plumbing: 2000,
    electrical: 1500,
    structural: 1000,
    mechanical: 500,
  },
  previousMonth: {
    plumbing: 1000,
    electrical: 1500,
    structural: 2000,
    mechanical: 0,
  },
  previousMonthTotal: 4500,
  percentageChange: 11.1,
};

const ZERO_COST_DATA = {
  currentTotal: 0,
  current: {
    plumbing: 0,
    electrical: 0,
    structural: 0,
    mechanical: 0,
  },
  previousMonthTotal: 0,
  percentageChange: 0,
};

const projectEndpoint = projectId => `${ApiEndpoint}/projects/${projectId}/actual-cost-breakdown`;

const mockProjects = (projects = PROJECTS) => {
  httpService.get.mockResolvedValueOnce({
    data: projects,
  });
};

const mockCostData = (data = COST_DATA) => {
  httpService.get.mockResolvedValueOnce({
    data,
  });
};

const openDropdown = (name = /select a project/i) => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const selectProject = async (projectName = 'Construction Project A') => {
  openDropdown();

  fireEvent.click(
    await screen.findByRole('button', {
      name: projectName,
    }),
  );
};

const renderComponent = async () => {
  mockProjects();

  const view = render(<ActualCostBreakdown />);

  await waitFor(() => {
    expect(httpService.get).toHaveBeenCalledWith(`${ApiEndpoint}/projects`);
  });

  return view;
};

const renderWithCostData = async (data = COST_DATA) => {
  const view = await renderComponent();

  mockCostData(data);

  await selectProject();

  await screen.findByTestId('pie-chart');

  return view;
};

const getSegmentData = category => {
  const segment = screen.getByTestId(`segment-${category}`);

  const description = within(segment).getByText(text => text.startsWith('{"name":'));

  return JSON.parse(description.getAttribute('data-segment'));
};

const getDateInput = id => {
  configure({ testIdAttribute: 'id' });

  try {
    return screen.getByTestId(id);
  } finally {
    configure({ testIdAttribute: 'data-testid' });
  }
};

const changeFromDate = value => {
  fireEvent.change(getDateInput('from-date'), {
    target: { value },
  });
};

const changeToDate = value => {
  fireEvent.change(getDateInput('to-date'), {
    target: { value },
  });
};

const createRect = (width, height, left = 0, top = 0) => ({
  width,
  height,
  left,
  top,
  right: left + width,
  bottom: top + height,
  x: left,
  y: top,
  toJSON: () => ({}),
});

beforeEach(() => {
  httpService.get.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('ActualCostBreakdown', () => {
  describe('Initial rendering and project loading', () => {
    it('renders the heading, filters and initial no-project state', async () => {
      await renderComponent();

      expect(
        screen.getByRole('heading', {
          name: 'Total Cost Breakdown by Category',
        }),
      ).toBeInTheDocument();

      expect(screen.getByText('Select Project')).toBeInTheDocument();
      expect(screen.getByText('DATES')).toBeInTheDocument();

      expect(
        screen.getByRole('button', {
          name: /select a project/i,
        }),
      ).toBeInTheDocument();

      expect(screen.getAllByText('mm/dd/yyyy')).toHaveLength(2);

      expect(screen.getByText('No project selected')).toBeInTheDocument();

      expect(screen.queryByTestId('pie-chart')).not.toBeInTheDocument();

      expect(httpService.get).toHaveBeenCalledTimes(1);
    });

    it('fetches and displays the available projects', async () => {
      await renderComponent();

      openDropdown();

      expect(
        await screen.findByRole('button', {
          name: 'Construction Project A',
        }),
      ).toBeInTheDocument();

      expect(
        screen.getByRole('button', {
          name: 'Construction Project B',
        }),
      ).toBeInTheDocument();
    });

    it.each([[], null, undefined])(
      'handles an empty or missing project list %#',
      async projects => {
        httpService.get.mockResolvedValueOnce({
          data: projects,
        });

        render(<ActualCostBreakdown />);

        await waitFor(() => {
          expect(httpService.get).toHaveBeenCalledTimes(1);
        });

        openDropdown();

        expect(
          screen.getAllByRole('button', {
            name: /select a project/i,
          }),
        ).toHaveLength(2);

        expect(screen.queryByText('Construction Project A')).not.toBeInTheDocument();
      },
    );

    it('handles a failed project list request without crashing', async () => {
      httpService.get.mockRejectedValueOnce(new Error('Unable to load projects'));

      render(<ActualCostBreakdown />);

      await waitFor(() => {
        expect(httpService.get).toHaveBeenCalledTimes(1);
      });

      openDropdown();

      expect(screen.getByText('No project selected')).toBeInTheDocument();

      expect(screen.queryByText('Unable to load projects')).not.toBeInTheDocument();

      expect(screen.queryByText('Construction Project A')).not.toBeInTheDocument();
    });
  });

  describe('Project dropdown interactions', () => {
    it('opens and closes the dropdown using mouse clicks', async () => {
      await renderComponent();

      openDropdown();

      expect(await screen.findByText('Construction Project A')).toBeInTheDocument();

      const triggers = screen.getAllByRole('button', {
        name: /select a project/i,
      });

      fireEvent.click(triggers[0]);

      expect(screen.queryByText('Construction Project A')).not.toBeInTheDocument();
    });

    it.each(['Enter', ' '])('toggles the dropdown using the %s key', async key => {
      await renderComponent();

      fireEvent.keyDown(
        screen.getByRole('button', {
          name: /select a project/i,
        }),
        { key },
      );

      expect(await screen.findByText('Construction Project A')).toBeInTheDocument();

      fireEvent.keyDown(
        screen.getAllByRole('button', {
          name: /select a project/i,
        })[0],
        { key },
      );

      expect(screen.queryByText('Construction Project A')).not.toBeInTheDocument();
    });

    it('ignores unsupported keyboard keys on the dropdown trigger', async () => {
      await renderComponent();

      fireEvent.keyDown(
        screen.getByRole('button', {
          name: /select a project/i,
        }),
        { key: 'Escape' },
      );

      expect(screen.queryByText('Construction Project A')).not.toBeInTheDocument();
    });

    it('closes the dropdown when clicking outside', async () => {
      await renderComponent();

      openDropdown();

      expect(await screen.findByText('Construction Project A')).toBeInTheDocument();

      fireEvent.mouseDown(
        screen.getByRole('heading', {
          name: 'Total Cost Breakdown by Category',
        }),
      );

      expect(screen.queryByText('Construction Project A')).not.toBeInTheDocument();
    });

    it('keeps the dropdown open when clicking inside', async () => {
      await renderComponent();

      openDropdown();

      const option = await screen.findByRole('button', {
        name: 'Construction Project A',
      });

      fireEvent.mouseDown(option);

      expect(option).toBeInTheDocument();
    });

    it.each(['Enter', ' '])('selects a project using the %s key', async key => {
      await renderComponent();

      mockCostData();

      openDropdown();

      fireEvent.keyDown(
        await screen.findByRole('button', {
          name: 'Construction Project A',
        }),
        { key },
      );

      await screen.findByTestId('pie-chart');

      expect(httpService.get).toHaveBeenCalledWith(projectEndpoint('project-1'), { params: {} });

      expect(
        screen.getByRole('button', {
          name: /construction project a/i,
        }),
      ).toBeInTheDocument();

      expect(screen.queryByText('Construction Project B')).not.toBeInTheDocument();
    });

    it('ignores unsupported keys on project options', async () => {
      await renderComponent();

      openDropdown();

      fireEvent.keyDown(
        await screen.findByRole('button', {
          name: 'Construction Project A',
        }),
        { key: 'Escape' },
      );

      expect(screen.getByText('No project selected')).toBeInTheDocument();

      expect(httpService.get).toHaveBeenCalledTimes(1);
    });

    it('switches between projects and requests the correct data', async () => {
      await renderWithCostData();

      mockCostData({
        ...COST_DATA,
        percentageChange: -15,
      });

      openDropdown(/construction project a/i);

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Construction Project B',
        }),
      );

      expect(await screen.findByText('15.0% decrease over last month')).toBeInTheDocument();

      expect(httpService.get).toHaveBeenLastCalledWith(projectEndpoint('project-2'), {
        params: {},
      });
    });

    it('clears the selected project using a mouse click', async () => {
      await renderWithCostData();

      openDropdown(/construction project a/i);

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Select a project',
        }),
      );

      expect(screen.getByText('No project selected')).toBeInTheDocument();

      expect(screen.queryByTestId('pie-chart')).not.toBeInTheDocument();

      expect(httpService.get).toHaveBeenCalledTimes(2);
    });

    it.each(['Enter', ' '])('clears the selected project using the %s key', async key => {
      await renderWithCostData();

      openDropdown(/construction project a/i);

      fireEvent.keyDown(
        screen.getByRole('button', {
          name: 'Select a project',
        }),
        { key },
      );

      expect(screen.getByText('No project selected')).toBeInTheDocument();

      expect(screen.queryByTestId('pie-chart')).not.toBeInTheDocument();
    });

    it('ignores unsupported keys on the clear-project option', async () => {
      await renderWithCostData();

      openDropdown(/construction project a/i);

      fireEvent.keyDown(
        screen.getByRole('button', {
          name: 'Select a project',
        }),
        { key: 'Escape' },
      );

      expect(screen.getByTestId('pie-chart')).toBeInTheDocument();
    });
  });

  describe('Date filters and API requests', () => {
    it('does not request cost data before selecting a project', async () => {
      await renderComponent();

      changeFromDate('2026-11-01');
      changeToDate('2026-11-30');

      expect(httpService.get).toHaveBeenCalledTimes(1);

      expect(screen.getByText('No project selected')).toBeInTheDocument();
    });

    it('includes previously selected dates in the initial cost request', async () => {
      await renderComponent();

      changeFromDate('2026-11-01');
      changeToDate('2026-11-30');

      mockCostData();

      await selectProject();

      await screen.findByTestId('pie-chart');

      expect(httpService.get).toHaveBeenLastCalledWith(projectEndpoint('project-1'), {
        params: {
          fromDate: '2026-11-01',
          toDate: '2026-11-30',
        },
      });
    });

    it('requests data with only a from date', async () => {
      await renderWithCostData();

      mockCostData();

      changeFromDate('2026-11-01');

      await screen.findByTestId('pie-chart');

      expect(httpService.get).toHaveBeenLastCalledWith(projectEndpoint('project-1'), {
        params: {
          fromDate: '2026-11-01',
        },
      });

      expect(getDateInput('to-date')).toHaveAttribute('min', '2026-11-01');
    });

    it('requests data with only a to date', async () => {
      await renderWithCostData();

      mockCostData();

      changeToDate('2026-11-30');

      await screen.findByTestId('pie-chart');

      expect(httpService.get).toHaveBeenLastCalledWith(projectEndpoint('project-1'), {
        params: {
          toDate: '2026-11-30',
        },
      });

      expect(getDateInput('from-date')).toHaveAttribute('max', '2026-11-30');
    });

    it('requests data with both dates and updates date constraints', async () => {
      await renderWithCostData();

      mockCostData();

      changeFromDate('2026-11-01');

      await screen.findByTestId('pie-chart');

      mockCostData();

      changeToDate('2026-11-30');

      await screen.findByTestId('pie-chart');

      expect(httpService.get).toHaveBeenLastCalledWith(projectEndpoint('project-1'), {
        params: {
          fromDate: '2026-11-01',
          toDate: '2026-11-30',
        },
      });

      expect(getDateInput('from-date')).toHaveAttribute('max', '2026-11-30');

      expect(getDateInput('to-date')).toHaveAttribute('min', '2026-11-01');

      expect(screen.queryByText('mm/dd/yyyy')).not.toBeInTheDocument();
    });

    it('removes date parameters when the date filters are cleared', async () => {
      await renderComponent();

      changeFromDate('2026-11-01');
      changeToDate('2026-11-30');

      mockCostData();

      await selectProject();

      await screen.findByTestId('pie-chart');

      mockCostData();

      changeFromDate('');

      await screen.findByTestId('pie-chart');

      expect(httpService.get).toHaveBeenLastCalledWith(projectEndpoint('project-1'), {
        params: {
          toDate: '2026-11-30',
        },
      });

      mockCostData();

      changeToDate('');

      await screen.findByTestId('pie-chart');

      expect(httpService.get).toHaveBeenLastCalledWith(projectEndpoint('project-1'), {
        params: {},
      });

      expect(screen.getAllByText('mm/dd/yyyy')).toHaveLength(2);
    });
  });

  describe('Loading and no-data states', () => {
    it('displays the loading indicator while the cost request is pending', async () => {
      await renderComponent();

      let resolveRequest;

      httpService.get.mockImplementationOnce(
        () =>
          new Promise(resolve => {
            resolveRequest = resolve;
          }),
      );

      await selectProject();

      expect(screen.getByText('Loading cost breakdown data...')).toBeInTheDocument();

      expect(screen.queryByTestId('pie-chart')).not.toBeInTheDocument();

      expect(screen.queryByText('Mechanical')).not.toBeInTheDocument();

      await act(async () => {
        resolveRequest({ data: COST_DATA });
      });

      expect(await screen.findByTestId('pie-chart')).toBeInTheDocument();

      expect(screen.queryByText('Loading cost breakdown data...')).not.toBeInTheDocument();
    });

    it.each([ZERO_COST_DATA, {}, { currentTotal: -100 }, { currentTotal: null }])(
      'handles non-positive or missing total costs %#',
      async data => {
        await renderComponent();

        mockCostData(data);

        await selectProject();

        expect(
          await screen.findByText(
            'No Actual cost data available for this project for the current month',
          ),
        ).toBeInTheDocument();

        expect(screen.queryByTestId('pie-chart')).not.toBeInTheDocument();

        CATEGORIES.forEach(category => {
          expect(screen.getByText(category)).toBeInTheDocument();
        });
      },
    );

    it.each([
      ['2026-11-01', ''],
      ['', '2026-11-30'],
      ['2026-11-01', '2026-11-30'],
    ])('displays the date-range no-data message for %s to %s', async (fromDate, toDate) => {
      await renderComponent();

      if (fromDate) {
        changeFromDate(fromDate);
      }

      if (toDate) {
        changeToDate(toDate);
      }

      mockCostData(ZERO_COST_DATA);

      await selectProject();

      expect(
        await screen.findByText(
          'No Actual cost data available for this project in this date range',
        ),
      ).toBeInTheDocument();
    });

    it('removes previously displayed chart data when the next response has zero cost', async () => {
      await renderWithCostData();

      mockCostData(ZERO_COST_DATA);

      changeFromDate('2026-11-01');

      expect(
        await screen.findByText(
          'No Actual cost data available for this project in this date range',
        ),
      ).toBeInTheDocument();

      expect(screen.queryByTestId('pie-chart')).not.toBeInTheDocument();
    });
  });

  describe('Cost data transformation and calculations', () => {
    it('calculates category percentages and month-over-month changes', async () => {
      await renderWithCostData();

      expect(getSegmentData('Plumbing')).toEqual({
        name: 'Plumbing',
        value: 2000,
        color: '#4A90E2',
        percentage: '40.0',
        categoryChange: '100.0',
      });

      expect(getSegmentData('Electrical')).toEqual({
        name: 'Electrical',
        value: 1500,
        color: '#50C878',
        percentage: '30.0',
        categoryChange: '0.0',
      });

      expect(getSegmentData('Structural')).toEqual({
        name: 'Structural',
        value: 1000,
        color: '#F5A623',
        percentage: '20.0',
        categoryChange: '-50.0',
      });

      expect(getSegmentData('Mechanical')).toEqual({
        name: 'Mechanical',
        value: 500,
        color: '#E24A4A',
        percentage: '10.0',
        categoryChange: '0.0',
      });
    });

    it('filters out zero, negative and missing category values', async () => {
      await renderWithCostData({
        currentTotal: 2000,
        current: {
          plumbing: 2000,
          electrical: 0,
          structural: -100,
        },
        previousMonth: {},
        percentageChange: 0,
      });

      expect(getSegmentData('Plumbing')).toMatchObject({
        value: 2000,
        percentage: '100.0',
      });

      expect(screen.queryByTestId('segment-Electrical')).not.toBeInTheDocument();

      expect(screen.queryByTestId('segment-Structural')).not.toBeInTheDocument();

      expect(screen.queryByTestId('segment-Mechanical')).not.toBeInTheDocument();

      expect(screen.getAllByTestId('chart-cell')).toHaveLength(1);
    });

    it.each([undefined, null, {}])(
      'handles missing previous-month data %#',
      async previousMonth => {
        await renderWithCostData({
          ...COST_DATA,
          previousMonth,
        });

        CATEGORIES.forEach(category => {
          expect(getSegmentData(category).categoryChange).toBe('0.0');
        });
      },
    );

    it('uses zero change when the previous category value is negative', async () => {
      await renderWithCostData({
        ...COST_DATA,
        previousMonth: {
          plumbing: -100,
        },
      });

      expect(getSegmentData('Plumbing').categoryChange).toBe('0.0');
    });

    it('rounds category percentages to one decimal place', async () => {
      await renderWithCostData({
        currentTotal: 3,
        current: {
          plumbing: 1,
          electrical: 2,
        },
        previousMonth: {
          plumbing: 3,
        },
        percentageChange: 0,
      });

      expect(getSegmentData('Plumbing')).toMatchObject({
        percentage: '33.3',
        categoryChange: '-66.7',
      });

      expect(getSegmentData('Electrical').percentage).toBe('66.7');
    });

    it.each([
      [11.1, '11.1% increase over last month'],
      [-12.5, '12.5% decrease over last month'],
      [0, '0.0% increase over last month'],
      [12.345, '12.3% increase over last month'],
    ])('displays the overall percentage change for %s', async (percentageChange, message) => {
      await renderWithCostData({
        ...COST_DATA,
        percentageChange,
      });

      expect(screen.getByText(message)).toBeInTheDocument();
    });

    it('renders all four category colors in the chart', async () => {
      await renderWithCostData();

      const cells = screen.getAllByTestId('chart-cell');

      expect(cells).toHaveLength(4);

      expect(cells[0]).toHaveAttribute('fill', '#4A90E2');
      expect(cells[1]).toHaveAttribute('fill', '#50C878');
      expect(cells[2]).toHaveAttribute('fill', '#F5A623');
      expect(cells[3]).toHaveAttribute('fill', '#E24A4A');
    });
  });

  describe('Chart labels and tooltips', () => {
    it('renders formatted numeric labels for large and small values', async () => {
      await renderWithCostData();

      expect(
        await within(screen.getByTestId('segment-Plumbing')).findByText((2000).toLocaleString()),
      ).toBeInTheDocument();

      expect(within(screen.getByTestId('segment-Mechanical')).getByText('500')).toBeInTheDocument();
    });

    it('renders external percentage labels for the chart categories', async () => {
      await renderWithCostData();

      expect(await screen.findByText('30.0%')).toBeInTheDocument();

      expect(screen.getByText('20.0%')).toBeInTheDocument();
      expect(screen.getByText('10.0%')).toBeInTheDocument();

      expect(screen.getAllByText('40.0%').length).toBeGreaterThan(1);
    });

    it('renders the active tooltip with the category, value and percentage', async () => {
      await renderWithCostData();

      const tooltip = screen.getByTestId('active-tooltip');

      expect(within(tooltip).getByText('Plumbing')).toBeInTheDocument();

      expect(within(tooltip).getByText(`$${(2000).toLocaleString()}`)).toBeInTheDocument();

      expect(within(tooltip).getByText('40.0%')).toBeInTheDocument();
    });

    it('does not render tooltip content when inactive or missing data', async () => {
      await renderWithCostData();

      expect(screen.getByTestId('inactive-tooltip')).toBeEmptyDOMElement();

      expect(screen.getByTestId('empty-tooltip')).toBeEmptyDOMElement();

      expect(screen.getByTestId('missing-payload-tooltip')).toBeEmptyDOMElement();
    });

    it('uses fallback values when tooltip fields are missing', async () => {
      await renderWithCostData();

      const tooltip = screen.getByTestId('fallback-tooltip');

      expect(within(tooltip).getByText('Fallback category')).toBeInTheDocument();

      expect(within(tooltip).getByText('$0')).toBeInTheDocument();

      expect(within(tooltip).getByText('0.0%')).toBeInTheDocument();

      const missingNameTooltip = screen.getByTestId('missing-name-tooltip');

      expect(within(missingNameTooltip).getByText('$0')).toBeInTheDocument();
    });

    it('keeps the legend visible when some categories have no cost', async () => {
      await renderWithCostData({
        currentTotal: 500,
        current: {
          mechanical: 500,
        },
        percentageChange: 0,
      });

      CATEGORIES.forEach(category => {
        expect(screen.getAllByText(category).length).toBeGreaterThan(0);
      });

      expect(screen.getAllByTestId('chart-cell')).toHaveLength(1);
    });
  });

  describe('Responsive chart behavior', () => {
    it('updates chart dimensions using the SVG measurements', async () => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
        createRect(900, 650, 10, 20),
      );

      vi.spyOn(SVGElement.prototype, 'getBoundingClientRect').mockReturnValue(
        createRect(800, 550, 30, 40),
      );

      await renderWithCostData();

      fireEvent(window, new Event('resize'));

      expect(screen.getByTestId('pie-chart')).toBeInTheDocument();

      expect(await screen.findByText('30.0%')).toBeInTheDocument();
    });

    it('falls back to chart-area dimensions when the SVG has zero dimensions', async () => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
        createRect(900, 650),
      );

      vi.spyOn(SVGElement.prototype, 'getBoundingClientRect').mockReturnValue(createRect(0, 0));

      await renderWithCostData();

      fireEvent(window, new Event('resize'));

      expect(await screen.findByText('30.0%')).toBeInTheDocument();

      expect(screen.getByTestId('pie-chart')).toBeInTheDocument();
    });

    it('handles zero-sized chart and SVG containers', async () => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(createRect(0, 0));

      vi.spyOn(SVGElement.prototype, 'getBoundingClientRect').mockReturnValue(createRect(0, 0));

      await renderWithCostData();

      fireEvent(window, new Event('resize'));

      expect(await screen.findByText('30.0%')).toBeInTheDocument();
    });

    it('registers and removes the resize listener', async () => {
      const addListener = vi.spyOn(window, 'addEventListener');
      const removeListener = vi.spyOn(window, 'removeEventListener');

      const view = await renderWithCostData();

      expect(addListener).toHaveBeenCalledWith('resize', expect.any(Function));

      const resizeCall = addListener.mock.calls.find(([event]) => event === 'resize');

      view.unmount();

      expect(removeListener).toHaveBeenCalledWith('resize', resizeCall[1]);
    });
  });

  describe('Error handling and recovery', () => {
    it('displays the error message returned by the backend', async () => {
      await renderComponent();

      httpService.get.mockRejectedValueOnce({
        response: {
          data: {
            error: 'Project cost data is unavailable',
          },
        },
      });

      await selectProject();

      expect(await screen.findByText('Project cost data is unavailable')).toBeInTheDocument();

      expect(screen.queryByTestId('pie-chart')).not.toBeInTheDocument();

      expect(screen.queryByText('Loading cost breakdown data...')).not.toBeInTheDocument();
    });

    it.each([
      new Error('Network error'),
      { response: {} },
      { response: { data: {} } },
      { response: { data: { error: '' } } },
    ])('displays a fallback error message %#', async error => {
      await renderComponent();

      httpService.get.mockRejectedValueOnce(error);

      await selectProject();

      expect(await screen.findByText('Error fetching cost breakdown data')).toBeInTheDocument();

      expect(screen.queryByTestId('pie-chart')).not.toBeInTheDocument();
    });

    it('handles malformed cost data without crashing', async () => {
      await renderComponent();

      mockCostData({
        currentTotal: 1000,
      });

      await selectProject();

      expect(await screen.findByText('Error fetching cost breakdown data')).toBeInTheDocument();
    });

    it('removes previously displayed data when a subsequent request fails', async () => {
      await renderWithCostData();

      httpService.get.mockRejectedValueOnce(new Error('Network error'));

      changeFromDate('2026-11-01');

      expect(await screen.findByText('Error fetching cost breakdown data')).toBeInTheDocument();

      expect(screen.queryByTestId('pie-chart')).not.toBeInTheDocument();
    });

    it('recovers from an error when the next request succeeds', async () => {
      await renderComponent();

      httpService.get.mockRejectedValueOnce(new Error('Network error'));

      await selectProject();

      await screen.findByText('Error fetching cost breakdown data');

      mockCostData();

      changeFromDate('2026-11-01');

      expect(await screen.findByTestId('pie-chart')).toBeInTheDocument();

      expect(screen.queryByText('Error fetching cost breakdown data')).not.toBeInTheDocument();
    });
  });
});
