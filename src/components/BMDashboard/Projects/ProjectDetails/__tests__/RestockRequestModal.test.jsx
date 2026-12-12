import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { toast } from 'react-toastify';
import RestockRequestModal from '../Materials/RestockRequestModal';
import { purchaseMaterial } from '~/actions/bmdashboard/materialsActions';

vi.mock('~/actions/bmdashboard/materialsActions', () => ({ purchaseMaterial: vi.fn() }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const item = {
  name: 'Sand',
  unit: 'kg',
  bought: 100,
  available: 4,
  percentLeft: 4,
  level: 'critical',
  vendor: 'Acme',
  raw: { itemType: { _id: 'type-sand' } },
};

const setup = (props = {}) => {
  const toggle = vi.fn();
  const onSubmitted = vi.fn();
  render(
    <Provider store={configureMockStore()({ theme: { darkMode: false } })}>
      <RestockRequestModal
        isOpen
        toggle={toggle}
        projectId="p1"
        item={item}
        onSubmitted={onSubmitted}
        {...props}
      />
    </Provider>,
  );
  return { toggle, onSubmitted };
};

describe('RestockRequestModal', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders nothing without an item', () => {
    render(
      <Provider store={configureMockStore()({ theme: { darkMode: false } })}>
        <RestockRequestModal isOpen toggle={vi.fn()} projectId="p1" item={null} />
      </Provider>,
    );
    expect(screen.queryByText(/Create restock request/)).not.toBeInTheDocument();
  });

  it('submits the edited quantity, priority and brand', async () => {
    purchaseMaterial.mockResolvedValue({ status: 201 });
    const { toggle, onSubmitted } = setup();

    fireEvent.change(screen.getByLabelText(/Quantity/), { target: { value: '30' } });
    fireEvent.change(screen.getByLabelText('Priority'), { target: { value: 'Low' } });
    fireEvent.change(screen.getByLabelText(/Preferred brand/), { target: { value: 'BuildCo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit request' }));

    await waitFor(() =>
      expect(purchaseMaterial).toHaveBeenCalledWith({
        primaryId: 'p1',
        secondaryId: 'type-sand',
        quantity: 30,
        priority: 'Low',
        brand: 'BuildCo',
      }),
    );
    expect(toast.success).toHaveBeenCalledWith('Restock request submitted for Sand');
    expect(onSubmitted).toHaveBeenCalled();
    expect(toggle).toHaveBeenCalled();
  });

  it('rejects a quantity of 0 without calling the API', () => {
    setup();

    const quantity = screen.getByLabelText(/Quantity/);
    fireEvent.change(quantity, { target: { value: '0' } });
    // Submit directly: the browser's min="1" check would block a button click first.
    fireEvent.submit(quantity);

    expect(screen.getByRole('alert')).toHaveTextContent('Enter a quantity greater than 0.');
    expect(purchaseMaterial).not.toHaveBeenCalled();
  });

  it('shows the server message when the request fails', async () => {
    purchaseMaterial.mockResolvedValue({ status: 400, data: { message: 'Project is closed' } });
    const { toggle } = setup();

    fireEvent.click(screen.getByRole('button', { name: 'Submit request' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Project is closed');
    expect(toast.error).toHaveBeenCalledWith('Restock request for Sand failed');
    expect(toggle).not.toHaveBeenCalled();
  });
});
