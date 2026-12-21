import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import RentalChart from '../RentalChart';

vi.mock('axios');

vi.mock('react-toastify', () => ({ toast: { error: vi.fn() } }));

vi.mock('chartjs-plugin-datalabels', () => ({ default: {} }));

vi.mock('react-chartjs-2', async () => {
  const { forwardRef } = await vi.importActual('react');
  return {
    Line: forwardRef((props, ref) => (
      <div ref={ref} data-testid="line-chart">
        {props.options?.plugins?.title?.text}
      </div>
    )),
    Bar: () => <div data-testid="bar-chart" />,
  };
});

// Date pickers become buttons that move the range back to 2023
vi.mock('react-datepicker', () => ({
  default: ({ onChange, selectsStart }) => (
    <button type="button" onClick={() => onChange(new Date(2023, 0, 1))}>
      {selectsStart ? 'pick-start' : 'pick-end'}
    </button>
  ),
}));

const BUILDING_1 = '64a000000000000000000001';
const BUILDING_2 = '64a000000000000000000002';

const BUILDING_1_ITEMS = [
  { id: 'e1', name: 'combine harvester', kind: 'equipment', rentedOnDate: '2026-02-01' },
  { id: 't1', name: 'sampleTool1', kind: 'tool', rentedOnDate: '2026-03-01' },
  { id: 't2', name: 'SBN hammer F13', kind: 'tool', rentedOnDate: '2026-04-01' },
];
const BUILDING_2_ITEMS = [{ id: 't9', name: 'Scaffold', kind: 'tool' }];
// Only the harvester was already rented in 2023
const BUILDING_1_ITEMS_2023 = [BUILDING_1_ITEMS[0]];

const mockStore = configureMockStore([]);

const setupAxios = () => {
  axios.get.mockImplementation((url, config = {}) => {
    const params = config.params || {};
    switch (url) {
      case ENDPOINTS.BM_RENTAL_CHART:
        return Promise.resolve({
          data: {
            success: true,
            data: [
              // Demo rows whose tool names do not match the project's real rentals
              { projectId: BUILDING_1, toolName: 'Concrete mixer', date: '2026-01-05' },
              { projectId: BUILDING_2, toolName: 'Hammer', date: '2026-01-05' },
            ],
          },
        });
      case ENDPOINTS.BM_RENTAL_ITEMS:
        if (params.projectId === BUILDING_2) return Promise.resolve({ data: BUILDING_2_ITEMS });
        return Promise.resolve({
          data: params.startDate?.startsWith('2023') ? BUILDING_1_ITEMS_2023 : BUILDING_1_ITEMS,
        });
      case ENDPOINTS.BM_RENTAL_COST_OVER_TIME:
        return Promise.resolve({ data: [{ date: '2026-03-02', value: 25 }] });
      case ENDPOINTS.BM_TOOLS_COST_BREAKDOWN:
        return Promise.resolve({ data: [] });
      case ENDPOINTS.BM_TOOLS_RETURNED_LATE_PROJECTS:
        return Promise.resolve({ data: { data: [] } });
      default:
        return Promise.reject(new Error(`unexpected url ${url}`));
    }
  });
};

const callsTo = url => axios.get.mock.calls.filter(([calledUrl]) => calledUrl === url);
const lastParams = url => callsTo(url).at(-1)?.[1]?.params;

const renderChart = () =>
  render(
    <Provider
      store={mockStore({
        theme: { darkMode: false },
        bmProjects: [
          { _id: BUILDING_1, name: 'Building 1' },
          { _id: BUILDING_2, name: 'Building 2' },
        ],
      })}
    >
      <RentalChart />
    </Provider>,
  );

const itemSelect = () => screen.getByLabelText(/Tool\/Equipment/);
const optionLabels = select =>
  within(select)
    .getAllByRole('option')
    .map(o => o.textContent);

const selectProject = async projectId => {
  await screen.findByRole('option', { name: 'Building 1' });
  fireEvent.change(screen.getByLabelText(/Project/), { target: { value: projectId } });
};

describe('RentalChart tool/equipment filter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupAxios();
  });

  it('keeps the filter disabled and skips the items request until a project is picked', async () => {
    renderChart();
    await screen.findByRole('option', { name: 'Building 1' });

    expect(itemSelect()).toBeDisabled();
    expect(optionLabels(itemSelect())).toEqual(['All Tools/Equipment']);
    expect(callsTo(ENDPOINTS.BM_RENTAL_ITEMS)).toHaveLength(0);
  });

  it("lists the selected project's rented tools and equipment, not the demo tool names", async () => {
    renderChart();
    await selectProject(BUILDING_1);

    await waitFor(() =>
      expect(optionLabels(itemSelect())).toEqual([
        'All Tools/Equipment',
        'combine harvester (Equipment)',
        'sampleTool1 (Tool)',
        'SBN hammer F13 (Tool)',
      ]),
    );
    expect(screen.queryByRole('option', { name: /Concrete mixer/ })).not.toBeInTheDocument();
    expect(lastParams(ENDPOINTS.BM_RENTAL_ITEMS)).toEqual({
      projectId: BUILDING_1,
      startDate: expect.any(String),
      endDate: expect.any(String),
    });
  });

  it('refreshes the options when the project changes', async () => {
    renderChart();
    await selectProject(BUILDING_1);
    await screen.findByRole('option', { name: 'sampleTool1 (Tool)' });

    fireEvent.change(screen.getByLabelText(/Project/), { target: { value: BUILDING_2 } });

    await waitFor(() =>
      expect(optionLabels(itemSelect())).toEqual(['All Tools/Equipment', 'Scaffold (Tool)']),
    );
    expect(lastParams(ENDPOINTS.BM_RENTAL_ITEMS).projectId).toBe(BUILDING_2);
  });

  it('sends the selected item to the cost-over-time request and names it in the title', async () => {
    renderChart();
    await selectProject(BUILDING_1);
    await screen.findByRole('option', { name: 'SBN hammer F13 (Tool)' });

    fireEvent.change(itemSelect(), { target: { value: 't2' } });

    await waitFor(() =>
      expect(lastParams(ENDPOINTS.BM_RENTAL_COST_OVER_TIME)).toMatchObject({
        projectId: BUILDING_1,
        item: 't2',
      }),
    );
    expect(await screen.findByTestId('line-chart')).toHaveTextContent(
      'Rental Costs for SBN hammer F13 (Tool) in Building 1',
    );
  });

  it('resets to all items when the selection is not rented in the new date range', async () => {
    renderChart();
    await selectProject(BUILDING_1);
    await screen.findByRole('option', { name: 'sampleTool1 (Tool)' });
    fireEvent.change(itemSelect(), { target: { value: 't1' } });
    await waitFor(() => expect(lastParams(ENDPOINTS.BM_RENTAL_COST_OVER_TIME)?.item).toBe('t1'));

    fireEvent.click(screen.getByRole('button', { name: 'pick-start' }));

    await waitFor(() =>
      expect(optionLabels(itemSelect())).toEqual([
        'All Tools/Equipment',
        'combine harvester (Equipment)',
      ]),
    );
    expect(lastParams(ENDPOINTS.BM_RENTAL_ITEMS).startDate.startsWith('2023')).toBe(true);
    expect(itemSelect()).toHaveValue('All');
    await waitFor(() =>
      expect(lastParams(ENDPOINTS.BM_RENTAL_COST_OVER_TIME)).not.toHaveProperty('item'),
    );
  });

  it('resets the item to all when the project changes', async () => {
    renderChart();
    await selectProject(BUILDING_1);
    await screen.findByRole('option', { name: 'sampleTool1 (Tool)' });
    fireEvent.change(itemSelect(), { target: { value: 't1' } });

    fireEvent.change(screen.getByLabelText(/Project/), { target: { value: BUILDING_2 } });

    expect(itemSelect()).toHaveValue('All');
    await waitFor(() =>
      expect(lastParams(ENDPOINTS.BM_RENTAL_COST_OVER_TIME)).toMatchObject({
        projectId: BUILDING_2,
      }),
    );
    expect(lastParams(ENDPOINTS.BM_RENTAL_COST_OVER_TIME)).not.toHaveProperty('item');
  });
});
