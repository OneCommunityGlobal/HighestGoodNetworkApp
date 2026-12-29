import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';

import ToolItemsTable from './ToolItemsTable';

vi.mock('./ToolRecordsModal', () => ({
  default: ({ modal, record, recordType }) => {
    if (!modal) return null;

    const selectedRecord = Array.isArray(record) ? record[0] : record;
    return (
      <div data-testid="tool-records-modal">
        {recordType}:{selectedRecord?._id || selectedRecord?.id}
      </div>
    );
  },
}));

vi.mock('@fortawesome/react-fontawesome', () => ({
  FontAwesomeIcon: ({ icon }) => <span data-testid="sort-icon" data-icon={icon.iconName} />,
}));

vi.mock('react-icons/bi', () => ({
  BiPencil: () => <span data-testid="edit-icon" />,
}));

const items = [
  {
    _id: 'item-1',
    code: 'DRILL-1',
    condition: 'Good',
    itemType: { name: 'Zulu Tool', using: ['item-1'], available: ['item-1'] },
    name: 'Drill',
    project: { name: 'Beta Project' },
    purchaseRecord: [{ id: 'purchase-1' }],
    purchaseStatus: 'Purchased',
  },
  {
    _id: 'item-2',
    code: 'SAW-1',
    condition: 'Lost',
    itemType: { name: 'Alpha Tool', using: [], available: ['item-2'] },
    name: 'Saw',
    project: { name: 'Alpha Project' },
    purchaseRecord: [{ id: 'purchase-2' }],
    purchaseStatus: 'Pending',
  },
  {
    _id: 'item-3',
    code: 'HAMMER-1',
    condition: 'Worn',
    itemType: { name: 'Bravo Tool', using: ['item-3'], available: ['item-3'] },
    name: 'Hammer',
    project: { name: 'Gamma Project' },
    purchaseRecord: [{ id: 'purchase-3' }],
    purchaseStatus: 'Purchased',
  },
];

const dynamicColumns = [{ label: 'Condition' }, { label: 'Using' }, { label: 'Category' }];

const UpdateItemModal = ({ modal, record }) =>
  modal ? <div data-testid="update-item-modal">{record?._id}</div> : null;

const renderTable = (props = {}) =>
  render(
    <ToolItemsTable
      selectedProject={[]}
      selectedItem={[]}
      filteredItems={items}
      UpdateItemModal={UpdateItemModal}
      dynamicColumns={dynamicColumns}
      {...props}
    />,
  );

const getRows = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1);

const getProjectOrder = () => getRows().map(row => within(row).getAllByRole('cell')[0].textContent);

describe('ToolItemsTable', () => {
  it('renders item details, status icons, dynamic columns, and empty-state fallback', () => {
    renderTable();

    expect(screen.getByRole('columnheader', { name: /Project/ })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Name/ })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Condition/ })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Using/ })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Category' })).toBeInTheDocument();
    expect(screen.getByText('Beta Project')).toBeInTheDocument();
    expect(screen.getByText('Zulu Tool')).toBeInTheDocument();
    expect(screen.getAllByText('Yes')).toHaveLength(2);
    expect(screen.getByText('No')).toBeInTheDocument();
    expect(
      screen
        .getAllByRole('columnheader')
        .flatMap(header => within(header).queryAllByTestId('sort-icon')),
    ).toHaveLength(4);

    renderTable({ filteredItems: [] });

    expect(screen.getByText('No items data')).toBeInTheDocument();
  });

  it('sorts by project, item type, condition, and using status in both directions', async () => {
    renderTable();

    const projectHeader = screen.getByRole('columnheader', { name: /Project/ });
    await userEvent.click(projectHeader);
    expect(getProjectOrder()).toEqual(['Alpha Project', 'Beta Project', 'Gamma Project']);
    await userEvent.click(projectHeader);
    expect(getProjectOrder()).toEqual(['Gamma Project', 'Beta Project', 'Alpha Project']);

    const nameHeader = screen.getByRole('columnheader', { name: /Name/ });
    await userEvent.click(nameHeader);
    expect(getProjectOrder()).toEqual(['Alpha Project', 'Gamma Project', 'Beta Project']);
    await userEvent.click(nameHeader);
    expect(getProjectOrder()).toEqual(['Beta Project', 'Gamma Project', 'Alpha Project']);

    const conditionHeader = screen.getByRole('columnheader', { name: /Condition/ });
    await userEvent.click(conditionHeader);
    expect(getProjectOrder()).toEqual(['Beta Project', 'Alpha Project', 'Gamma Project']);
    await userEvent.click(conditionHeader);
    expect(getProjectOrder()).toEqual(['Gamma Project', 'Alpha Project', 'Beta Project']);

    const usingHeader = screen.getByRole('columnheader', { name: /Using/ });
    await userEvent.click(usingHeader);
    expect(getProjectOrder()).toEqual(['Alpha Project', 'Gamma Project', 'Beta Project']);
    await userEvent.click(usingHeader);
    expect(getProjectOrder()).toEqual(['Gamma Project', 'Beta Project', 'Alpha Project']);
  });

  it('does not expose project or name sorting while those filters are active', async () => {
    renderTable({ selectedProject: ['Beta Project'], selectedItem: ['Zulu Tool'] });

    const projectHeader = screen.getByRole('columnheader', { name: 'Project' });
    const nameHeader = screen.getByRole('columnheader', { name: 'Name' });

    expect(projectHeader).not.toHaveAttribute('onclick');
    expect(nameHeader).not.toHaveAttribute('onclick');
    await userEvent.click(projectHeader);
    await userEvent.click(nameHeader);
    expect(getProjectOrder()).toEqual(['Beta Project', 'Alpha Project', 'Gamma Project']);
  });

  it('opens the update modal for the selected item and the records modal for updates and purchases', async () => {
    renderTable();

    const firstRow = getRows()[0];
    await userEvent.click(within(firstRow).getByRole('button', { name: 'Edit Record' }));
    expect(screen.getByTestId('update-item-modal')).toHaveTextContent('item-1');

    await userEvent.click(within(firstRow).getAllByRole('button', { name: 'View' })[0]);
    expect(screen.getByTestId('tool-records-modal')).toHaveTextContent('Update:item-1');

    await userEvent.click(within(firstRow).getAllByRole('button', { name: 'View' })[1]);
    expect(screen.getByTestId('tool-records-modal')).toHaveTextContent('Purchase:purchase-1');
  });

  it('refreshes rows and resets sort indicators when the inputs change', async () => {
    const { rerender } = renderTable();
    const projectHeader = screen.getByRole('columnheader', { name: /Project/ });

    await userEvent.click(projectHeader);
    expect(within(projectHeader).getByTestId('sort-icon')).toHaveAttribute('data-icon', 'sort-up');

    rerender(
      <ToolItemsTable
        selectedProject={[]}
        selectedItem={[]}
        filteredItems={[items[2], items[1]]}
        UpdateItemModal={UpdateItemModal}
        dynamicColumns={dynamicColumns}
      />,
    );

    expect(getProjectOrder()).toEqual(['Gamma Project', 'Alpha Project']);
    expect(
      within(screen.getByRole('columnheader', { name: 'Project' })).getByTestId('sort-icon'),
    ).toHaveAttribute('data-icon', 'sort');
  });
});
