import { act, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, createStore } from 'redux';
import thunk from 'redux-thunk';
import { toast } from 'react-toastify';
import { postConsumableUpdate } from '~/actions/bmdashboard/consumableActions';
import { consumablesReducer } from '~/reducers/bmdashboard/consumablesReducer';
import { errorsReducer } from '~/reducers/errorsReducer';
import ConsumableListView from '../ConsumableListView';

vi.mock('../../ItemList/ItemListView', () => ({
  default: ({ items, errors }) => (
    <div>{Object.keys(errors).length ? 'List error' : items[0]?.name}</div>
  ),
}));

const item = { _id: 'a', itemType: { name: 'Primer' } };
const payload = { consumable: item, quantityUsed: 1 };

async function renderList() {
  axios.get.mockResolvedValue({ data: [item] });
  const store = createStore(
    combineReducers({ bmConsumables: consumablesReducer, errors: errorsReducer }),
    applyMiddleware(thunk),
  );
  render(
    <Provider store={store}>
      <ConsumableListView />
    </Provider>,
  );
  await screen.findByText('Primer');
  return { store };
}

describe('Consumable list refresh', () => {
  beforeEach(() => vi.clearAllMocks());

  it('loads once, skips a failed save and refreshes once after a successful retry', async () => {
    const { store } = await renderList();
    expect(axios.get).toHaveBeenCalledTimes(1);
    axios.post.mockRejectedValueOnce({ response: { data: { message: 'Failed' } } });
    await act(async () => {
      await store.dispatch(postConsumableUpdate(payload));
    });
    expect(axios.get).toHaveBeenCalledTimes(1);

    axios.post.mockResolvedValueOnce({ data: {} });
    axios.get.mockResolvedValueOnce({ data: [{ ...item, itemType: { name: 'Updated primer' } }] });
    await act(async () => {
      await store.dispatch(postConsumableUpdate(payload));
    });
    await screen.findByText('Updated primer');
    expect(axios.get).toHaveBeenCalledTimes(2);
  });

  it('keeps the current list and reports a refresh failure separately from the save', async () => {
    const { store } = await renderList();
    axios.post.mockResolvedValueOnce({ data: {} });
    axios.get.mockRejectedValueOnce(new Error('Offline'));
    await act(async () => {
      await expect(store.dispatch(postConsumableUpdate(payload))).resolves.toEqual({
        success: true,
      });
    });
    await waitFor(() => expect(toast.warn).toHaveBeenCalledTimes(1));
    expect(screen.getByText('Primer')).toBeInTheDocument();
    expect(toast.error).not.toHaveBeenCalled();
    expect(axios.post).toHaveBeenCalledTimes(1);
  });
});
