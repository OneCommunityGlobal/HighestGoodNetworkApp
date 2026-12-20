import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { vi } from 'vitest';
import AddToolForm from '../AddToolForm';
import { postBuildingToolType } from '../../../../actions/bmdashboard/invTypeActions';

vi.mock('../../../../actions/bmdashboard/invTypeActions', () => ({
  postBuildingToolType: vi.fn(data => ({ type: 'TEST_POST_TOOL', payload: data })),
  fetchToolTypes: vi.fn(() => ({ type: 'TEST_FETCH_TOOLS' })),
  resetPostBuildingToolTypeResult: vi.fn(() => ({ type: 'TEST_RESET_RESULT' })),
}));
vi.mock('~/components/common/DragAndDrop/DragAndDrop', () => ({ default: () => null }));
vi.mock('react-phone-input-2', () => ({
  default: ({ value, onChange }) => (
    <input
      aria-label="Contact Phone Number"
      value={value}
      onChange={event =>
        onChange(event.target.value, { dialCode: '1', format: '+. (...) ...-....' })
      }
    />
  ),
}));

const mockStore = configureMockStore();
const purchaseRental = () => screen.getByLabelText('Purchase or Rental');
const returnDate = () => screen.getByLabelText('Return date (if rented)');
const change = (input, value) => fireEvent.change(input, { target: { value } });

function renderForm() {
  const store = mockStore({
    bmInvTypes: { postedResult: { result: null } },
    theme: { darkMode: false },
  });
  render(
    <Provider store={store}>
      <AddToolForm />
    </Provider>,
  );
  return { store };
}

function fillRentalForm(toDate = '2026-12-16') {
  change(screen.getByLabelText(/Tool name/), 'Drill');
  change(screen.getByLabelText(/Invoice Number/), 'INV-1824');
  change(screen.getByLabelText(/Unit Price/), '20');
  change(screen.getByLabelText(/Total quantity/), '2');
  change(purchaseRental(), 'rental');
  change(screen.getByLabelText(/Purchase\/Rental Date/), '2026-12-15');
  change(returnDate(), toDate);
  change(screen.getByLabelText('Contact Phone Number'), '12025550123');
  change(screen.getByLabelText(/Tool\/Equipment Description/), 'Cordless drill');
}

describe('AddToolForm purchase and rental dates', () => {
  beforeEach(() => vi.clearAllMocks());

  it('starts on Purchase with an empty, disabled Return Date', () => {
    renderForm();
    expect(purchaseRental()).toHaveValue('purchase');
    expect(returnDate()).toHaveValue('');
    expect(returnDate()).toBeDisabled();
  });

  it('enables Return Date when Rental is selected', () => {
    renderForm();
    change(purchaseRental(), 'rental');
    expect(returnDate()).toBeEnabled();
    change(returnDate(), '2026-12-16');
    expect(returnDate()).toHaveValue('2026-12-16');
  });

  it('clears and disables Return Date when switching back to Purchase', () => {
    renderForm();
    change(purchaseRental(), 'rental');
    change(returnDate(), '2026-12-16');
    change(purchaseRental(), 'purchase');
    expect(returnDate()).toHaveValue('');
    expect(returnDate()).toBeDisabled();
    change(purchaseRental(), 'rental');
    expect(returnDate()).toHaveValue('');
  });

  it('dispatches a valid rental and resets to Purchase without remounting', () => {
    const { store } = renderForm();
    fillRentalForm();
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(postBuildingToolType).toHaveBeenCalledTimes(1);
    expect(postBuildingToolType).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Drill',
        purchaseRental: 'rental',
        fromDate: '2026-12-15',
        toDate: '2026-12-16',
        category: 'Tool',
        totalPriceWithShipping: '40.00',
      }),
    );
    expect(store.getActions()).toEqual([postBuildingToolType.mock.results[0].value]);
    expect(purchaseRental()).toHaveValue('purchase');
    expect(returnDate()).toHaveValue('');
    expect(returnDate()).toBeDisabled();
    expect(screen.getByLabelText(/Tool name/)).toHaveValue('');
  });

  it.each(['', '2026-12-14', '2026-12-15'])(
    'rejects a rental with missing or non-later Return Date: %s',
    toDate => {
      renderForm();
      fillRentalForm(toDate);
      fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
      expect(postBuildingToolType).not.toHaveBeenCalled();
      expect(screen.getByText('Return Date must be after Rental Date')).toBeInTheDocument();
      expect(purchaseRental()).toHaveValue('rental');
      expect(returnDate()).toBeEnabled();
      expect(returnDate()).toHaveValue(toDate);
    },
  );
});
