import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, createStore } from 'redux';
import axios from 'axios';
import { toast } from 'react-toastify';
import { deleteInvTypeById, setInvTypesByType } from '../../../actions/bmdashboard/invTypeActions';
import { bmInvTypeReducer } from '../../../reducers/bmdashboard/inventoryTypeReducer';
import { ENDPOINTS } from '../../../utils/URL';
import TypesTable from '../InventoryTypesList/TypesTable';

const item = { _id: 'catalog-id', name: 'Catalog item', unit: 'kg' };
const referenceError =
  'This material is linked to project inventory or a supplier and cannot be deleted.';

async function confirmDelete(category) {
  const store = createStore(
    combineReducers({
      bmInvTypes: bmInvTypeReducer,
      auth: (state = { user: { role: 'Manager' } }) => state,
      role: (state = { roles: [{ roleName: 'Manager', permissions: ['putInvType'] }] }) => state,
      bmInvUnits: (state = { list: [] }) => state,
      errors: (state = {}, action) => (action.type === 'GET_ERRORS' ? action.payload : state),
    }),
    applyMiddleware(({ dispatch, getState }) => next => action =>
      typeof action === 'function' ? action(dispatch, getState) : next(action),
    ),
  );
  store.dispatch(setInvTypesByType({ type: category, data: [item] }));

  render(
    <Provider store={store}>
      <TypesTable category={category} />
    </Provider>,
  );

  await userEvent.click(screen.getByRole('button', { name: `Delete ${item.name}` }));
  const dialog = await screen.findByRole('dialog');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  return store;
}

beforeEach(() => {
  vi.clearAllMocks();
});

test.each([
  [
    'a referenced material',
    { response: { status: 409, data: { error: referenceError } } },
    referenceError,
  ],
  ['a network failure', new Error('Network Error'), 'Failed to delete item. Please try again.'],
  [
    'an unexpected server response',
    { response: { status: 500, data: { unexpected: true } } },
    'Failed to delete item. Please try again.',
  ],
])('keeps the catalog intact after %s', async (_reason, failure, message) => {
  axios.delete.mockRejectedValueOnce(failure);

  const store = await confirmDelete('Materials');

  expect(axios.delete).toHaveBeenCalledWith(
    `${ENDPOINTS.BM_INVTYPE_TYPE('materials')}/${item._id}`,
  );
  expect(toast.error).toHaveBeenCalledWith(message, { toastId: expect.any(String) });
  expect(toast.success).not.toHaveBeenCalled();
  expect(screen.getByRole('cell', { name: item.name })).toBeVisible();
  expect(axios.get).not.toHaveBeenCalled();
  expect(store.getState().errors).toEqual({});
});

test.each(['Materials', 'Consumables', 'Reusables', 'Tools', 'Equipments'])(
  'refreshes %s and shows success after deletion',
  async category => {
    axios.delete.mockResolvedValueOnce({ status: 200 });
    axios.get.mockResolvedValueOnce({ data: [] });

    await confirmDelete(category);

    expect(toast.success).toHaveBeenCalledWith(`${category.slice(0, -1)} deleted successfully!`, {
      toastId: expect.any(String),
    });
    expect(toast.error).not.toHaveBeenCalled();
    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.BM_INVTYPE_TYPE(category));
    expect(screen.queryByRole('cell', { name: item.name })).not.toBeInTheDocument();
  },
);

test('the generic delete action still returns a conflict without refreshing or dispatching an error', async () => {
  axios.delete.mockRejectedValueOnce({
    response: { status: 409, data: { error: referenceError } },
  });
  const dispatch = vi.fn();

  await expect(deleteInvTypeById(item._id, 'Materials')(dispatch)).resolves.toEqual({
    success: false,
    error: referenceError,
  });
  expect(axios.delete).toHaveBeenCalledWith(ENDPOINTS.BM_DELETE_INVENTORTY_TYPE_BY_ID(item._id));
  expect(dispatch).not.toHaveBeenCalled();
});
