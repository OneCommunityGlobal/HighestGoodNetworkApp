import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { fetchAllMaterials } from '~/actions/bmdashboard/materialsActions';
import UpdateMaterialsBulkTable from '../UpdateMaterialsBulkTable';

vi.mock('~/actions/bmdashboard/materialsActions', () => ({
  fetchAllMaterials: vi.fn(() => ({ type: 'FETCH_ALL_MATERIALS' })),
  postMaterialUpdateBulk: vi.fn(() => ({ type: 'POST_MATERIAL_UPDATE_BULK' })),
  postMaterialUpdate: vi.fn(() => ({ type: 'POST_MATERIAL_UPDATE' })),
}));

const mockStore = configureMockStore([]);
const store = mockStore({
  materials: {
    materialslist: [],
    updateMaterialsBulk: { loading: false, error: false, result: null },
    updateMaterials: { loading: false, error: false, result: null },
  },
});

const renderTable = () =>
  render(
    <Provider store={store}>
      <UpdateMaterialsBulkTable
        date="2026-12-01"
        setDate={vi.fn()}
        project={{ label: 'All Projects', value: '0' }}
        setProject={vi.fn()}
      />
    </Provider>,
  );

describe('UpdateMaterialsBulkTable stock refresh', () => {
  beforeEach(() => {
    fetchAllMaterials.mockClear();
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  });

  it('reloads materials when the tab becomes visible again', () => {
    renderTable();
    const callsAfterLoad = fetchAllMaterials.mock.calls.length;

    document.dispatchEvent(new Event('visibilitychange'));

    expect(fetchAllMaterials.mock.calls.length).toBe(callsAfterLoad + 1);
  });

  it('does not reload while the tab is hidden', () => {
    renderTable();
    const callsAfterLoad = fetchAllMaterials.mock.calls.length;

    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));

    expect(fetchAllMaterials.mock.calls.length).toBe(callsAfterLoad);
  });
});
