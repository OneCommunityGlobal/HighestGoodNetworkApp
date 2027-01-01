import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, createStore } from 'redux';
import thunk from 'redux-thunk';
import axios from 'axios';
import { toast } from 'react-toastify';
import { consumablesReducer } from '../../../../reducers/bmdashboard/consumablesReducer';
import { ENDPOINTS } from '../../../../utils/URL';
import UpdateConsumable from '../UpdateConsumable';
import styles from '../UpdateConsumable.module.css';

vi.mock('axios');
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const baseRecord = {
  _id: 'consumable-1',
  itemType: { _id: 'type-1', name: 'Nails', unit: 'box' },
  project: { _id: 'project-1', name: 'Building 1' },
  stockBought: 150,
  stockAvailable: 100,
};

const makeStore = ({ darkMode = false, pendingUpdateIds = [], updateConsumables } = {}) =>
  createStore(
    combineReducers({
      theme: (state = { darkMode }) => state,
      bmConsumables: consumablesReducer,
    }),
    {
      theme: { darkMode },
      bmConsumables: {
        consumableslist: [],
        pendingUpdateIds,
        updateConsumables: { loading: false, result: null, error: undefined, ...updateConsumables },
      },
    },
    applyMiddleware(thunk),
  );

const renderForm = ({ record, ...storeOptions } = {}) => {
  const setModal = vi.fn();
  const store = makeStore(storeOptions);
  const view = render(
    <Provider store={store}>
      <UpdateConsumable record={{ ...baseRecord, ...record }} setModal={setModal} />
    </Provider>,
  );
  return { ...view, setModal, store };
};

const usedInput = () => screen.getByLabelText('Quantity Used');
const wastedInput = () => screen.getByLabelText('Quantity Wasted');
const unitSelects = () => screen.getAllByRole('combobox');
const submitButton = () => screen.getByRole('button');
const change = (element, value) => fireEvent.change(element, { target: { value } });
const expectNewAvailable = expected => {
  expect(screen.getByText('New Available')).toBeInTheDocument();
  expect(screen.getByText(expected)).toBeInTheDocument();
};

const save = async () => {
  fireEvent.click(submitButton());
  await waitFor(() => expect(submitButton()).toBeEnabled());
};

const USED_ERROR = 'Quantity Used exceeds the available stock.';
const WASTED_ERROR = 'Quantity Wasted exceeds the available stock.';
const SUM_ERROR = 'The sum of Used and Wasted exceeds the available stock.';

// A request the test can finish by hand, to see the form while it is saving.
const holdRequest = () => {
  const request = {};
  axios.post.mockReturnValue(
    new Promise((resolve, reject) => {
      request.resolve = resolve;
      request.reject = reject;
    }),
  );
  return request;
};

describe('UpdateConsumable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 0, 15, 12));
    axios.post.mockResolvedValue({ data: 'updated' });
    axios.get.mockResolvedValue({ data: [] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('first view', () => {
    it('shows the consumable, project and available stock', () => {
      renderForm();
      expect(screen.getByText('Nails')).toBeInTheDocument();
      expect(screen.getByText('Building 1')).toBeInTheDocument();
      expect(screen.getByText('100')).toBeInTheDocument();
    });

    it("shows today's date and does not let the user change it", () => {
      renderForm();
      expect(screen.getByLabelText('Date')).toHaveValue('2026-01-15');
      expect(screen.getByLabelText('Date')).toBeDisabled();
    });

    it('starts both quantities at 0, measured in units', () => {
      renderForm();
      expect(usedInput()).toHaveValue(0);
      expect(wastedInput()).toHaveValue(0);
      unitSelects().forEach(select => expect(select).toHaveValue('unit'));
    });

    it("offers the item's own unit and percent for both quantities", () => {
      renderForm();
      unitSelects().forEach(select =>
        expect([...select.options].map(option => option.text)).toEqual(['box', '%']),
      );
    });

    it('keeps the button off and hides New Available and errors', () => {
      renderForm();
      expect(submitButton()).toHaveTextContent('Update Consumable');
      expect(submitButton()).toBeDisabled();
      expect(screen.queryByText('New Available')).not.toBeInTheDocument();
      expect(screen.queryByText(/exceeds/)).not.toBeInTheDocument();
      expect(toast.error).not.toHaveBeenCalled();
    });

    it('still renders when the item type is missing', () => {
      renderForm({ record: { itemType: undefined } });
      expect(screen.getByText('Building 1')).toBeInTheDocument();
    });
  });

  describe('new available stock', () => {
    it.each([
      ['used units', '30', 'unit', '0', 'unit', '70'],
      ['wasted units', '0', 'unit', '15', 'unit', '85'],
      ['used and wasted units together', '30', 'unit', '15', 'unit', '55'],
      ['decimal units', '0.5', 'unit', '0.25', 'unit', '99.25'],
      ['all of the stock', '60', 'unit', '40', 'unit', '0'],
    ])('subtracts %s', (_, used, usedUnit, wasted, wastedUnit, expected) => {
      renderForm();
      change(usedInput(), used);
      change(unitSelects()[0], usedUnit);
      change(wastedInput(), wasted);
      change(unitSelects()[1], wastedUnit);
      expectNewAvailable(expected);
      expect(submitButton()).toBeEnabled();
    });

    it.each([
      ['used', '25', 'percent', '0', 'unit', '150'],
      ['wasted', '0', 'unit', '10', 'percent', '180'],
      ['used percent with wasted units', '25', 'percent', '10', 'unit', '140'],
    ])(
      'turns percent into units of the stock: %s',
      (_, used, usedUnit, wasted, wastedUnit, left) => {
        renderForm({ record: { stockAvailable: 200 } });
        change(usedInput(), used);
        change(unitSelects()[0], usedUnit);
        change(wastedInput(), wasted);
        change(unitSelects()[1], wastedUnit);
        expectNewAvailable(left);
      },
    );

    it('rounds percentage-based usage to 4 decimals', () => {
      renderForm({ record: { stockAvailable: 10 } });
      change(unitSelects()[0], 'percent');
      change(usedInput(), '33.33333');
      expectNewAvailable('6.6667');
    });

    it('hides again and turns the button off when the quantity goes back to 0', () => {
      renderForm();
      change(usedInput(), '5');
      expectNewAvailable('95');
      change(usedInput(), '0');
      expect(screen.queryByText('New Available')).not.toBeInTheDocument();
      expect(submitButton()).toBeDisabled();
    });

    it('treats an empty quantity as 0', () => {
      renderForm();
      change(usedInput(), '');
      expect(screen.queryByText('New Available')).not.toBeInTheDocument();
      expect(submitButton()).toBeDisabled();
      change(wastedInput(), '5');
      expectNewAvailable('95');
    });
  });

  describe('more than the stock', () => {
    it.each([
      ['used', '100', '0'],
      ['wasted', '0', '100'],
      ['used and wasted together', '60', '40'],
    ])('allows using exactly all of the stock: %s', (_, used, wasted) => {
      renderForm();
      change(usedInput(), used);
      change(wastedInput(), wasted);
      expect(screen.queryByText(/exceeds/)).not.toBeInTheDocument();
      expect(submitButton()).toBeEnabled();
    });

    it('shows only the used error when used is too high', () => {
      renderForm();
      change(usedInput(), '101');
      expect(screen.getByText(USED_ERROR)).toBeInTheDocument();
      expect(screen.queryByText(WASTED_ERROR)).not.toBeInTheDocument();
      expect(screen.queryByText(SUM_ERROR)).not.toBeInTheDocument();
      expect(submitButton()).toBeDisabled();
    });

    it('shows only the wasted error when wasted is too high', () => {
      renderForm();
      change(wastedInput(), '101');
      expect(screen.getByText(WASTED_ERROR)).toBeInTheDocument();
      expect(screen.queryByText(USED_ERROR)).not.toBeInTheDocument();
      expect(screen.queryByText(SUM_ERROR)).not.toBeInTheDocument();
      expect(submitButton()).toBeDisabled();
    });

    it('shows the sum error when only the total is too high', () => {
      renderForm();
      change(usedInput(), '60');
      change(wastedInput(), '50');
      expect(screen.getByText(SUM_ERROR)).toBeInTheDocument();
      expect(screen.queryByText(USED_ERROR)).not.toBeInTheDocument();
      expect(screen.queryByText(WASTED_ERROR)).not.toBeInTheDocument();
      expect(submitButton()).toBeDisabled();
    });

    it('hides the preview when a valid quantity changes to an overage', () => {
      renderForm();
      change(usedInput(), '100');
      expectNewAvailable('0');
      change(usedInput(), '120');
      expect(screen.queryByText('New Available')).not.toBeInTheDocument();
      expect(screen.getByRole('alert')).toHaveTextContent(USED_ERROR);
    });

    it('rejects more than 100 percent', () => {
      renderForm();
      change(unitSelects()[0], 'percent');
      change(usedInput(), '100');
      expect(screen.queryByText(USED_ERROR)).not.toBeInTheDocument();
      change(usedInput(), '101');
      expect(screen.getByText(USED_ERROR)).toBeInTheDocument();
    });

    it.each(['unit', 'percent'])('rejects %s entries when there is no stock', unit => {
      renderForm({ record: { stockAvailable: 0 } });
      change(unitSelects()[0], unit);
      change(usedInput(), '1');
      expect(screen.getByRole('alert')).toHaveTextContent('No stock is available for this update.');
      expect(submitButton()).toBeDisabled();
    });

    it('clears the error once the quantity fits again', () => {
      renderForm();
      change(usedInput(), '101');
      change(usedInput(), '99');
      expect(screen.queryByText(USED_ERROR)).not.toBeInTheDocument();
      expect(submitButton()).toBeEnabled();
    });

    it('blocks an overage smaller than the displayed precision before submitting', () => {
      renderForm();
      change(usedInput(), '50');
      change(unitSelects()[1], 'percent');
      change(wastedInput(), '50.00001');
      expect(screen.getByRole('alert')).toHaveTextContent(SUM_ERROR);
      expect(submitButton()).toBeDisabled();
      fireEvent.click(submitButton());
      expect(toast.error).not.toHaveBeenCalled();
      expect(axios.post).not.toHaveBeenCalled();
    });
  });

  describe('typing', () => {
    it.each([
      ['used', usedInput],
      ['wasted', wastedInput],
    ])('rejects a negative %s quantity until corrected', (_, input) => {
      renderForm();
      change(input(), '-3');
      expect(input()).toHaveAttribute('aria-invalid', 'true');
      expect(submitButton()).toBeDisabled();
      change(input(), '3');
      expectNewAvailable('97');
      expect(submitButton()).toBeEnabled();
    });

    it.each([
      ['used', usedInput],
      ['wasted', wastedInput],
    ])('does not silently turn a pasted negative %s value positive', (_, input) => {
      renderForm();
      fireEvent.input(input(), { target: { value: '-7.5' } });
      expect(input()).toHaveValue(-7.5);
      expect(screen.getByRole('alert')).toHaveTextContent('Negative numbers are invalid.');
      expect(screen.queryByText('New Available')).not.toBeInTheDocument();
      expect(submitButton()).toBeDisabled();
    });
  });

  describe('saving', () => {
    it('sends the quantities as numbers with the units, stock and consumable', async () => {
      renderForm();
      change(usedInput(), '12.5');
      change(wastedInput(), '10');
      change(unitSelects()[1], 'percent');
      await save();

      const { stockAvailable, ...consumable } = baseRecord;
      expect(axios.post).toHaveBeenCalledTimes(1);
      expect(axios.post).toHaveBeenCalledWith(
        ENDPOINTS.BM_UPDATE_CONSUMABLES,
        {
          date: '2026-01-15',
          quantityUsed: 12.5,
          qtyUsedLogUnit: 'unit',
          quantityWasted: 10,
          qtyWastedLogUnit: 'percent',
          stockAvailable,
          consumable,
        },
        { skipGlobalErrorToast: true },
      );
    });

    it.each([
      ['used', usedInput, wastedInput, { quantityUsed: 0, quantityWasted: 4 }],
      ['wasted', wastedInput, usedInput, { quantityUsed: 4, quantityWasted: 0 }],
    ])('sends 0 when %s is left empty', async (_, emptyInput, filledInput, expected) => {
      renderForm();
      change(emptyInput(), '');
      change(filledInput(), '4');
      await save();
      expect(axios.post.mock.calls[0][1]).toMatchObject(expected);
    });

    it('shows Updating and blocks a second click until the save ends', async () => {
      const request = holdRequest();
      const { setModal } = renderForm();
      change(usedInput(), '5');
      fireEvent.click(submitButton());

      expect(submitButton()).toHaveTextContent('Updating...');
      expect(submitButton()).toBeDisabled();
      fireEvent.click(submitButton());
      expect(axios.post).toHaveBeenCalledTimes(1);
      expect(setModal).not.toHaveBeenCalled();
      expect(toast.success).not.toHaveBeenCalled();

      await act(async () => request.resolve({ data: 'updated' }));
      expect(submitButton()).toHaveTextContent('Update Consumable');
    });

    it('shows one success message and closes the popup', async () => {
      const { setModal } = renderForm();
      change(usedInput(), '5');
      await save();
      expect(setModal).toHaveBeenCalledWith(false);
      expect(setModal).toHaveBeenCalledTimes(1);
      expect(toast.success).toHaveBeenCalledTimes(1);
      expect(toast.success).toHaveBeenCalledWith('Updated Nails successfully');
      expect(toast.error).not.toHaveBeenCalled();
    });

    it("shows the server's message once and leaves the popup open for retry", async () => {
      axios.post.mockRejectedValue({ response: { data: { message: 'Stock has changed' } } });
      const { setModal } = renderForm();
      change(usedInput(), '5');
      await save();
      expect(toast.error).toHaveBeenCalledWith('Stock has changed');
      expect(toast.error).toHaveBeenCalledTimes(1);
      expect(setModal).not.toHaveBeenCalled();
      expect(usedInput()).toHaveValue(5);
      expect(toast.success).not.toHaveBeenCalled();
      expect(submitButton()).toHaveTextContent('Update Consumable');
    });

    it('stays open and quiet when an earlier save already succeeded', () => {
      const { setModal } = renderForm({ updateConsumables: { result: 'updated', error: false } });
      expect(setModal).not.toHaveBeenCalled();
      expect(toast.success).not.toHaveBeenCalled();
    });

    it('keeps the button off while this consumable is being updated', () => {
      renderForm({ pendingUpdateIds: [baseRecord._id], updateConsumables: { loading: true } });
      change(usedInput(), '5');
      expect(submitButton()).toBeDisabled();
    });

    it('allows saving while a different consumable is being updated', () => {
      renderForm({ pendingUpdateIds: ['another-id'], updateConsumables: { loading: true } });
      change(usedInput(), '5');
      expect(submitButton()).toBeEnabled();
    });
  });

  describe('dark mode', () => {
    it('uses the dark styles', () => {
      renderForm({ darkMode: true });
      [usedInput(), wastedInput(), ...unitSelects()].forEach(field => {
        expect(field).toHaveClass('bg-space-cadet', 'text-light');
        expect(field).toHaveStyle({ borderColor: '#3a506b' });
      });
      expect(submitButton()).toHaveClass(styles.consumableButtonBgDark);
      expect(screen.getByText('Building 1')).toHaveClass(styles.consumableFormValueDark);
      expect(screen.getByText('Quantity Used')).toHaveClass(styles.consumableFormLabelDark);
    });

    it('does not use them in light mode', () => {
      renderForm();
      [usedInput(), wastedInput(), ...unitSelects()].forEach(field =>
        expect(field).not.toHaveClass('bg-space-cadet'),
      );
      expect(submitButton()).not.toHaveClass(styles.consumableButtonBgDark);
      expect(screen.getByText('Building 1')).not.toHaveClass(styles.consumableFormValueDark);
      expect(screen.getByText('Quantity Used')).not.toHaveClass(styles.consumableFormLabelDark);
    });
  });
});
