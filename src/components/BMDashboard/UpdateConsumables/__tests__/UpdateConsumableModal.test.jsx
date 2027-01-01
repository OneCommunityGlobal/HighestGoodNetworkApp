import { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, createStore } from 'redux';
import thunk from 'redux-thunk';
import { toast } from 'react-toastify';
import { consumablesReducer } from '~/reducers/bmdashboard/consumablesReducer';
import UpdateConsumableModal from '../UpdateConsumableModal';

const primer = {
  _id: 'a',
  itemType: { name: 'Primer', unit: 'L' },
  project: { name: 'Workshop' },
  stockAvailable: 10,
};
const paint = { ...primer, _id: 'b', itemType: { name: 'Paint', unit: 'L' } };

function Inventory({ initialRecord }) {
  const [open, setOpen] = useState(true);
  const [record, setRecord] = useState(initialRecord);
  return (
    <>
      {[primer, paint].map(item => (
        <button
          type="button"
          key={item._id}
          onClick={() => {
            setRecord(item);
            setOpen(true);
          }}
        >
          Edit {item.itemType.name}
        </button>
      ))}
      <UpdateConsumableModal modal={open} setModal={setOpen} record={record} />
    </>
  );
}

function renderInventory(stockAvailable = primer.stockAvailable) {
  const store = createStore(
    combineReducers({ bmConsumables: consumablesReducer, theme: () => ({ darkMode: false }) }),
    applyMiddleware(thunk),
  );
  render(
    <Provider store={store}>
      <Inventory initialRecord={{ ...primer, stockAvailable }} />
    </Provider>,
  );
}

const used = () => screen.getByLabelText('Quantity Used');
const enterUsed = value => fireEvent.change(used(), { target: { value } });
const submit = () => screen.getByRole('button', { name: 'Update Consumable' });
const click = name => fireEvent.click(screen.getByRole('button', { name }));
const serverError = { response: { data: { message: 'Save failed' } } };

describe('Update Consumable saves', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockResolvedValue({ data: [primer, paint] });
  });

  it.each([
    ['a lost connection', new Error('Network Error')],
    ['a server error', serverError],
  ])('preserves entries and allows one successful retry after %s', async (_, error) => {
    axios.post.mockRejectedValueOnce(error).mockResolvedValueOnce({ data: {} });
    renderInventory();
    enterUsed('2');
    fireEvent.change(screen.getByLabelText('Quantity Wasted'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Used unit'), { target: { value: 'percent' } });
    fireEvent.click(submit());

    await waitFor(() => expect(submit()).toBeEnabled());
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(used()).toHaveValue(2);
    expect(screen.getByLabelText('Quantity Wasted')).toHaveValue(1);
    expect(screen.getByLabelText('Used unit')).toHaveValue('percent');
    expect(axios.get).not.toHaveBeenCalled();

    fireEvent.click(submit());
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(axios.post).toHaveBeenCalledTimes(2);
    expect(axios.post.mock.calls[1][1]).toEqual(axios.post.mock.calls[0][1]);
    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(axios.get).toHaveBeenCalledTimes(1);
  });

  it('does not replay an error after closing and reopening', async () => {
    axios.post.mockRejectedValueOnce(serverError);
    renderInventory();
    enterUsed('1');
    fireEvent.click(submit());
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Save failed'));
    click('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    click('Edit Primer');
    expect(used()).toHaveValue(0);
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(axios.post).toHaveBeenCalledTimes(1);
  });

  it.each(['success', 'failure'])('isolates a late %s from another open item', async outcome => {
    let finish;
    axios.post.mockImplementationOnce(
      () =>
        new Promise((resolve, reject) => {
          finish = () => (outcome === 'success' ? resolve({ data: {} }) : reject(serverError));
        }),
    );
    renderInventory();
    enterUsed('1');
    fireEvent.click(submit());
    expect(screen.getByRole('button', { name: /Updating/ })).toBeDisabled();
    click('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    click('Edit Paint');
    enterUsed('3');
    expect(submit()).toBeEnabled();
    await act(async () => {
      finish();
    });
    expect(screen.getByText('Paint')).toBeInTheDocument();
    expect(used()).toHaveValue(3);
    expect(submit()).toBeEnabled();
    expect(axios.get).toHaveBeenCalledTimes(outcome === 'success' ? 1 : 0);
    const notification = outcome === 'success' ? toast.success : toast.error;
    expect(notification).toHaveBeenCalledTimes(1);
    expect(notification).toHaveBeenCalledWith(expect.stringContaining('Primer'));
  });

  it('keeps a second save pending through the first save and its list refresh', async () => {
    let savePrimer;
    let failPaint;
    axios.post
      .mockReturnValueOnce(
        new Promise(resolve => {
          savePrimer = resolve;
        }),
      )
      .mockReturnValueOnce(
        new Promise((_, reject) => {
          failPaint = reject;
        }),
      );
    renderInventory();
    enterUsed('1');
    fireEvent.click(submit());
    click('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    click('Edit Paint');
    enterUsed('2');
    fireEvent.click(submit());
    await act(async () => {
      savePrimer({ data: {} });
    });
    expect(axios.get).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Updating/ })).toBeDisabled();
    await act(async () => {
      failPaint(serverError);
    });
    expect(used()).toHaveValue(2);
    expect(submit()).toBeEnabled();
    expect(toast.error).toHaveBeenCalledTimes(1);
  });

  it('blocks duplicate saves and uses refreshed stock when reopening a pending item', async () => {
    let finish;
    axios.get.mockResolvedValueOnce({ data: [{ ...primer, stockAvailable: 9, stockUsed: 1 }] });
    axios.post.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finish = resolve;
        }),
    );
    renderInventory();
    enterUsed('1');
    const button = submit();
    fireEvent.click(button);
    fireEvent.click(button);
    click('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    click('Edit Primer');
    enterUsed('2');
    expect(screen.getByRole('button', { name: /Updat/ })).toBeDisabled();
    expect(axios.post).toHaveBeenCalledTimes(1);
    await act(async () => {
      finish({ data: {} });
    });
    expect(used()).toHaveValue(2);
    expect(submit()).toBeEnabled();
    axios.post.mockRejectedValueOnce(serverError);
    fireEvent.click(submit());
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(axios.post.mock.calls[1][1]).toMatchObject({
      stockAvailable: 9,
      consumable: { _id: 'a', stockUsed: 1 },
      quantityUsed: 2,
    });
  });
});

describe('Update Consumable decimal validation', () => {
  beforeEach(() => vi.clearAllMocks());

  function enterQuantities(usedValue, wastedValue) {
    if (usedValue.endsWith('%')) {
      fireEvent.change(screen.getByLabelText('Used unit'), { target: { value: 'percent' } });
    }
    if (wastedValue.endsWith('%')) {
      fireEvent.change(screen.getByLabelText('Wasted unit'), { target: { value: 'percent' } });
    }
    enterUsed(usedValue.replace('%', ''));
    fireEvent.change(screen.getByLabelText('Quantity Wasted'), {
      target: { value: wastedValue.replace('%', '') },
    });
  }

  it.each([
    [0.3, '0.1', '0.2', 0],
    [0.3, '0.30000', '', 0],
    [0.0003, '', '0.0003', 0],
    [7, '100%', '0', 0],
    [0.001, '10%', '0', 0.0009],
    [1.0001, '50%', '50%', 0],
    [0.0001, '50%', '50%', 0],
    [0.0001, '25%', '75%', 0],
    [0.0002, '0.0001', '50%', 0],
    [1, '33.33333%', '66.66667%', 0],
  ])(
    'previews and submits stock %s with Used %s and Wasted %s',
    async (stock, usedValue, wastedValue, balance) => {
      renderInventory(stock);
      enterQuantities(usedValue, wastedValue);
      expect(screen.getByText('New Available')).toBeInTheDocument();
      expect(screen.getByText(String(balance))).toBeInTheDocument();
      expect(submit()).toBeEnabled();
      axios.post.mockResolvedValueOnce({ data: {} });
      axios.get.mockResolvedValueOnce({ data: [] });
      fireEvent.click(submit());
      await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(1));
      expect(axios.post).toHaveBeenCalledTimes(1);
      expect(axios.post.mock.calls[0][1]).toMatchObject({
        quantityUsed: Number(usedValue.replace('%', '')),
        qtyUsedLogUnit: usedValue.endsWith('%') ? 'percent' : 'unit',
        quantityWasted: Number(wastedValue.replace('%', '')),
        qtyWastedLogUnit: wastedValue.endsWith('%') ? 'percent' : 'unit',
        stockAvailable: stock,
      });
    },
  );

  it.each([
    [0.3, '0.1', '0.2001', /exceeds/i],
    [0.0002, '0.0001', '51%', /exceeds/i],
    [1, '60%', '40.0001%', /exceeds/i],
    [1, '-0.1', '0.2', /negative/i],
    [1, '0.12345', '0', /Used.*4 decimal/i],
    [1, '0', '0.00001', /Wasted.*4 decimal/i],
    [0.001, '1%', '0', /round to zero/i],
  ])('blocks stock %s with Used %s and Wasted %s', (stock, usedValue, wastedValue, error) => {
    renderInventory(stock);
    enterQuantities(usedValue, wastedValue);
    expect(screen.getByText(error)).toBeInTheDocument();
    expect(submit()).toBeDisabled();
    fireEvent.click(submit());
    expect(axios.post).not.toHaveBeenCalled();
    expect(used()).toBeEnabled();
  });

  it('keeps an empty update disabled without showing a rounding error', () => {
    renderInventory(1);
    expect(submit()).toBeDisabled();
    enterQuantities('', '');
    expect(submit()).toBeDisabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText('New Available')).not.toBeInTheDocument();
  });

  it('clears the field error when the amount is corrected or switched to percent', () => {
    renderInventory(1);
    enterUsed('0.12345');
    expect(used()).toHaveAttribute('step', '0.0001');
    expect(used()).toHaveAttribute('aria-invalid', 'true');
    fireEvent.change(screen.getByLabelText('Used unit'), { target: { value: 'percent' } });
    expect(used()).toHaveAttribute('step', 'any');
    expect(submit()).toBeEnabled();
    fireEvent.change(screen.getByLabelText('Used unit'), { target: { value: 'unit' } });
    expect(submit()).toBeDisabled();
    enterUsed('0.1234');
    expect(screen.queryByText(/4 decimal/i)).not.toBeInTheDocument();
    expect(submit()).toBeEnabled();
  });
});
