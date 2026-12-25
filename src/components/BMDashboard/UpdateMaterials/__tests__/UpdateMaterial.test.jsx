import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import { toast } from 'react-toastify';
import UpdateMaterial from '../UpdateMaterial';

vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const mockStore = configureMockStore([thunk]);

const renderWithUpdateResult = record => {
  const store = mockStore({
    theme: { darkMode: false },
    materials: { updateMaterials: { loading: false, result: { ok: true }, error: false } },
  });
  render(
    <Provider store={store}>
      <UpdateMaterial record={record} setModal={vi.fn()} />
    </Provider>,
  );
};

describe('UpdateMaterial success message', () => {
  beforeEach(() => vi.clearAllMocks());

  it('names the material after a successful update', () => {
    renderWithUpdateResult({
      _id: 'm1',
      stockAvailable: 50,
      project: { name: 'Site A' },
      itemType: { name: 'Sand' },
    });
    expect(toast.success).toHaveBeenCalledWith('Updated Sand successfully');
  });

  it('does not show "undefined" when the material has no item type', () => {
    renderWithUpdateResult({
      _id: 'm2',
      stockAvailable: 50,
      project: { name: 'Site A' },
      itemType: null,
    });
    expect(toast.success).toHaveBeenCalledWith('Updated material successfully');
  });
});
