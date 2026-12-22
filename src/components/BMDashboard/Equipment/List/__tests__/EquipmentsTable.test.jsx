import { fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchAllEquipments } from '~/actions/bmdashboard/equipmentActions';
import EquipmentsTable from '../EquipmentsTable';

vi.mock('~/actions/bmdashboard/equipmentActions', () => ({
  fetchAllEquipments: vi.fn(() => ({ type: 'FETCH_ALL_EQUIPMENTS' })),
}));

vi.mock('../EquipmentListModal', () => ({
  default: ({ modal, record, recordType }) =>
    modal ? (
      <div role="dialog">
        {recordType}:{record?._id}
      </div>
    ) : null,
}));

vi.mock('react-tooltip', () => ({
  default: () => null,
}));

const mockStore = configureMockStore();

const createEquipment = (
  _id,
  projectId,
  projectName,
  itemTypeName,
  purchaseStatus,
  rentedOnDate,
  rentalDueDate,
) => ({
  _id,
  project: { _id: projectId, name: projectName },
  itemType: { name: itemTypeName },
  purchaseStatus,
  rentedOnDate,
  rentalDueDate,
});

const equipmentRecords = [
  createEquipment(
    'equipment-1',
    'project-1',
    'Alpha Project',
    'Drill',
    'Purchased',
    '2026-01-10T00:00:00.000Z',
    '2026-02-10T00:00:00.000Z',
  ),
  createEquipment(
    'equipment-2',
    'project-2',
    'Beta Project',
    'Hammer',
    'Rental',
    '2026-03-10T00:00:00.000Z',
    '2026-04-10T00:00:00.000Z',
  ),
  createEquipment(
    'equipment-3',
    'project-1',
    'Alpha Project',
    'Saw',
    'Purchased',
    '2026-02-10T00:00:00.000Z',
    '2026-03-10T00:00:00.000Z',
  ),
];

const equipmentTable = (records = equipmentRecords, props = {}) => (
  <Provider store={mockStore({ bmEquipments: { equipmentslist: records } })}>
    <MemoryRouter>
      <EquipmentsTable {...props} />
    </MemoryRouter>
  </Provider>
);

const renderTable = (records = equipmentRecords, props = {}) => {
  return render(equipmentTable(records, props));
};

const tableRows = () => screen.getAllByRole('row').slice(1);

describe('EquipmentsTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches equipment and renders the equipment details and actions', () => {
    renderTable();

    expect(fetchAllEquipments).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText('Alpha Project')).toHaveLength(2);
    expect(screen.getByText('Drill')).toBeInTheDocument();
    expect(within(tableRows()[0]).getByText('Yes')).toBeInTheDocument();
    expect(within(tableRows()[0]).getByText('No')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Drill' })).toHaveAttribute(
      'href',
      '/bmdashboard/equipment/equipment-1',
    );
    expect(
      within(tableRows()[0]).getByRole('link', { name: 'Update equipment status' }),
    ).toHaveAttribute('href', '/bmdashboard/tools/equipment-1/update');
    expect(screen.getAllByRole('button', { name: 'View' })).toHaveLength(6);
  });

  it('shows the empty state when no equipment is available', () => {
    renderTable([]);

    expect(screen.getByText('No equipments data available')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Project'));
    expect(screen.getByText('No equipments data available')).toBeInTheDocument();
  });

  it('filters equipment by project and equipment type', () => {
    const { rerender } = renderTable(equipmentRecords, { project: ['project-1'] });

    expect(screen.getByText('Drill')).toBeInTheDocument();
    expect(screen.getByText('Saw')).toBeInTheDocument();
    expect(screen.queryByText('Hammer')).not.toBeInTheDocument();

    rerender(equipmentTable(equipmentRecords, { project: ['project-1'], equipment: ['Saw'] }));

    expect(screen.getByText('Saw')).toBeInTheDocument();
    expect(screen.queryByText('Drill')).not.toBeInTheDocument();
  });

  it.each([
    ['Project', 'Alpha Project', 'Beta Project'],
    ['Name', 'Drill', 'Saw'],
    ['Rented On', 'Hammer', 'Drill'],
    ['Rental Due', 'Hammer', 'Drill'],
  ])('sorts %s in both directions', (column, ascendingFirst, descendingFirst) => {
    renderTable();

    fireEvent.click(screen.getByText(column));
    expect(tableRows()[0]).toHaveTextContent(ascendingFirst);
    fireEvent.click(screen.getByText(column));
    expect(tableRows()[0]).toHaveTextContent(descendingFirst);
  });

  it('opens the update and purchase history modals for the selected equipment', () => {
    renderTable();

    const firstRow = tableRows()[0];
    fireEvent.click(within(firstRow).getAllByRole('button', { name: 'View' })[0]);
    expect(screen.getByRole('dialog')).toHaveTextContent('UpdatesView:equipment-1');

    fireEvent.click(within(firstRow).getAllByRole('button', { name: 'View' })[1]);
    expect(screen.getByRole('dialog')).toHaveTextContent('PurchasesView:equipment-1');
  });

  it('falls back to the record name when the item type name is unavailable', () => {
    renderTable([
      {
        ...equipmentRecords[0],
        itemType: null,
        name: 'Legacy Equipment',
      },
    ]);

    expect(screen.getByRole('link', { name: 'Legacy Equipment' })).toBeInTheDocument();
  });
});
