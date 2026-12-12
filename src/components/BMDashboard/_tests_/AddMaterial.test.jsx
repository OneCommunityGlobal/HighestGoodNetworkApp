import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { Router } from 'react-router-dom';
import { applyMiddleware, combineReducers, createStore } from 'redux';
import { createMemoryHistory } from 'history';
import axios from 'axios';
import { toast } from 'react-toastify';
import { ENDPOINTS } from '../../../utils/URL';
import { bmInvTypeReducer } from '../../../reducers/bmdashboard/inventoryTypeReducer';
import BMProtectedRoute from '../../common/BMDashboard/BMProtectedRoute';
import AddMaterialForm, { AddMaterialRegistration } from '../AddMaterial/AddMaterial';
import MaterialSupplierPage from '../AddMaterial/MaterialSupplierDetails';
import ItemListView from '../ItemList/ItemListView';
import MaterialPurchaseForm from '../PurchaseRequests/MaterialPurchaseRequest/MaterialPurchaseForm';
import ReusablePurchaseForm from '../PurchaseRequests/ReusablePurchaseRequest/ReusablePurchaseForm';

vi.mock('antd', () => ({
  QRCode: ({ value }) => <img src="/qr-test.png" alt="Material QR code" data-url={value} />,
}));
vi.mock('../ItemList/ItemsTable', () => ({ default: () => null }));
vi.mock('../ItemList/EditNameUnitModal', () => ({ default: () => null }));
vi.mock('../ItemList/ViewUpdateHistoryModal', () => ({ default: () => null }));
vi.mock('../MaterialList/MaterialSummaryPanel', () => ({ default: () => null }));
vi.mock('../../../actions/bmdashboard/projectActions', () => ({
  fetchBMProjects: () => ({ type: 'TEST_PROJECTS' }),
}));

const steel = { _id: 'steel-id', name: 'Steel', unit: 'kg' };
const granite = { _id: 'granite-id', name: 'Granite', unit: 'kg' };
const reusable = { _id: 'glove-id', name: 'Gloves', unit: 'pairs' };
const addPath = '/bmdashboard/materials/add';
const projectId = '1234567890abcdef12345678';
const registrationUrl = `${ENDPOINTS.BM_PROJECTS}/${projectId}/materials`;
const association = {
  id: '1234567890abcdef12345679',
  material: { id: granite._id, name: granite.name },
  supplier: { id: 'supplier-id', name: 'Acme Lumber' },
  sku: null,
  version: 1,
  qrPath: '/bmdashboard/material-suppliers/1234567890abcdef12345679',
};
const inventory = {
  id: 'inventory-id',
  projectId,
  created: true,
  stockBought: 0,
  stockAvailable: 0,
  stockUsed: 0,
  stockWasted: 0,
};
const associationUrl =
  ENDPOINTS.BM_PROJECTS.replace('/projects', '/material-suppliers/') + association.id;

async function fillRegistration() {
  const project = screen.getByRole('combobox', { name: 'Project' });
  await within(project).findByRole('option', { name: 'Workshop' });
  fireEvent.change(project, { target: { value: projectId } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Supplier name from invoice' }), {
    target: { value: ' Acme   Lumber ' },
  });
}

function renderWorkflow(component, { path = addPath, darkMode = false, role = 'Volunteer' } = {}) {
  const history = createMemoryHistory({ initialEntries: [path] });
  const store = createStore(
    combineReducers({
      bmInvTypes: bmInvTypeReducer,
      bmInvUnits: (state = { list: [{ unit: 'kg' }] }) => state,
      bmProjects: (state = [{ _id: 'project-id', name: 'Workshop' }]) => state,
      errors: (state = {}) => state,
      theme: (state = { darkMode }) => state,
      role: (state = { roles: [] }) => state,
      auth: (state = { isAuthenticated: true, user: { email: 'user@example.com', role } }) => state,
    }),
    applyMiddleware(({ dispatch, getState }) => next => action =>
      typeof action === 'function' ? action(dispatch, getState) : next(action),
    ),
  );

  render(
    <Provider store={store}>
      <Router history={history}>{component}</Router>
    </Provider>,
  );

  return { history };
}

function renderStandalone() {
  return renderWorkflow(<BMProtectedRoute path={addPath} component={AddMaterialForm} />);
}

async function startCreating(name = 'Granite') {
  fireEvent.change(screen.getByRole('combobox', { name: 'Search Material Catalog' }), {
    target: { value: name },
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Add New Material' }));
}

function fillDetails(description = 'Stone for the workshop') {
  fireEvent.change(screen.getByRole('combobox', { name: /^Unit/ }), { target: { value: 'kg' } });
  fireEvent.change(screen.getByRole('textbox', { name: /Material Description/ }), {
    target: { value: description },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  axios.get.mockImplementation(url => {
    if (url === ENDPOINTS.BM_PROJECTS)
      return Promise.resolve({
        data: [
          { _id: projectId, name: 'Workshop', isActive: true },
          { _id: '1234567890abcdef12345670', name: 'Inactive', isActive: false },
        ],
      });
    if (url === ENDPOINTS.BM_MATERIAL_TYPES) return Promise.resolve({ data: [steel] });
    if (url === ENDPOINTS.BM_REUSABLE_TYPES) return Promise.resolve({ data: [reusable] });
    return Promise.resolve({ data: [] });
  });
});

test('opens and cancels the Materials dialog without navigating', async () => {
  const { history } = renderWorkflow(
    <ItemListView itemType="Materials" items={[]} dynamicColumns={[]} />,
    {
      path: '/bmdashboard/materials',
      darkMode: true,
    },
  );
  const trigger = screen.getByRole('button', { name: 'Add Material' });
  await userEvent.click(trigger);
  const dialog = await screen.findByRole('dialog', { name: 'Add Material' });
  const search = within(dialog).getByRole('combobox', { name: 'Search Material Catalog' });
  await userEvent.type(search, 'Steel');
  expect(await within(dialog).findByRole('option', { name: 'Steel' })).toBeVisible();
  fireEvent.keyDown(search, { key: 'Escape', keyCode: 27 });
  fireEvent.keyUp(search, { key: 'Escape', keyCode: 27 });
  expect(within(dialog).queryByRole('listbox')).not.toBeInTheDocument();
  expect(dialog).toBeVisible();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(trigger).toHaveFocus();
  expect(history.location.pathname).toBe('/bmdashboard/materials');
});

test('registers a new material from the dark Materials dialog and stays on the list', async () => {
  axios.post.mockResolvedValueOnce({
    data: { materialSupplier: association, projectInventory: inventory },
  });
  const { history } = renderWorkflow(
    <ItemListView itemType="Materials" items={[]} dynamicColumns={[]} />,
    { path: '/bmdashboard/materials', darkMode: true },
  );
  await userEvent.click(screen.getByRole('button', { name: 'Add Material' }));
  const dialog = await screen.findByRole('dialog', { name: 'Add Material' });
  const search = within(dialog).getByRole('combobox', { name: 'Search Material Catalog' });
  await userEvent.type(search, 'Granite');
  expect(await within(dialog).findByText('No matching materials')).toBeVisible();
  expect(search).toHaveAttribute('aria-expanded', 'true');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Add New Material' }));
  const name = within(dialog).getByRole('textbox', { name: /Material Name/ });
  expect(name).toHaveValue('Granite');
  await waitFor(() => expect(name).toHaveFocus());
  fillDetails('a'.repeat(150));
  await fillRegistration();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Submit' }));
  expect(
    await within(dialog).findByText('Material registered in project inventory.'),
  ).toBeVisible();
  expect(
    within(dialog).getByText('Stock bought 0 · Available 0 · Used 0 · Wasted 0'),
  ).toBeVisible();
  expect(within(dialog).getByRole('img', { name: 'Material QR code' })).toHaveAttribute(
    'data-url',
    window.location.origin + association.qrPath,
  );
  expect(toast.success).toHaveBeenCalledWith('Material registered in project inventory.', {
    theme: 'dark',
  });
  expect(axios.post).toHaveBeenCalledWith(
    registrationUrl,
    {
      material: { name: 'Granite', unit: 'kg', description: 'a'.repeat(150) },
      supplier: { name: 'Acme Lumber' },
      generateSku: false,
    },
    { headers: { 'Idempotency-Key': expect.any(String) } },
  );
  expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.BM_MATERIALS);
  expect(
    axios.get.mock.calls.filter(([url]) => url === ENDPOINTS.BM_MATERIAL_TYPES).length,
  ).toBeGreaterThan(1);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Stay on Current Page' }));
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(history.location.pathname).toBe('/bmdashboard/materials');
});

test('leaves the shared Consumables list outside the Materials dialog flow', async () => {
  renderWorkflow(<ItemListView itemType="Consumables" items={[]} dynamicColumns={[]} />);
  await userEvent.click(screen.getByRole('button', { name: 'Add Material' }));
  expect(screen.queryByRole('dialog', { name: 'Add Material' })).not.toBeInTheDocument();
  expect(axios.get).not.toHaveBeenCalledWith(ENDPOINTS.BM_MATERIAL_TYPES);
});

test('keeps the protected standalone route and selects a case-insensitive match by keyboard', async () => {
  renderStandalone();
  expect(screen.getByRole('heading', { name: 'Add Material' })).toBeVisible();
  const search = screen.getByRole('combobox', { name: 'Search Material Catalog' });
  await userEvent.type(search, 'sTEEL');
  expect(await screen.findByRole('option', { name: 'Steel' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Add New Material' })).not.toBeInTheDocument();
  fireEvent.keyDown(search, { key: 'ArrowDown' });
  fireEvent.keyDown(search, { key: 'Enter' });
  expect(screen.getByText('This material is already in the catalog.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  expect(axios.post).not.toHaveBeenCalled();
});

test('waits for the catalog before offering to create and recovers from a failed search', async () => {
  axios.get.mockRejectedValueOnce(new Error('offline'));
  renderStandalone();
  fireEvent.change(screen.getByRole('combobox', { name: 'Search Material Catalog' }), {
    target: { value: 'Granite' },
  });
  expect(screen.getByRole('status')).toHaveTextContent('Loading material catalog');
  expect(screen.queryByRole('button', { name: 'Add New Material' })).not.toBeInTheDocument();
  expect(await screen.findByText('Could not load the material catalog.')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Retry catalog search' }));
  expect(await screen.findByRole('button', { name: 'Add New Material' })).toBeEnabled();
});

test('prefills the new name and reports name, unit and description errors beside their fields', async () => {
  renderStandalone();
  await startCreating(' Granite ');
  const name = screen.getByRole('textbox', { name: /Material Name/ });
  expect(name).toHaveValue('Granite');
  await waitFor(() => expect(name).toHaveFocus());
  fireEvent.change(name, { target: { value: ' steel ' } });
  const description = screen.getByRole('textbox', { name: /Material Description/ });
  fireEvent.change(description, { target: { value: 'a'.repeat(151) } });
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(name).toHaveAccessibleDescription(
    'A material with this name already exists in the catalog.',
  );
  expect(screen.getByRole('combobox', { name: /^Unit/ })).toHaveAccessibleDescription(/Unit/);
  expect(description).toHaveAccessibleDescription(/150/);
  expect(axios.post).not.toHaveBeenCalled();
});

describe.each(['catalog', 'inventory'])('%s new material name validation', mode => {
  const inventoryMode = mode === 'inventory';

  async function fillNewMaterial(name) {
    renderWorkflow(<AddMaterialForm mode={mode} />);
    await startCreating();
    fillDetails();
    if (inventoryMode) await fillRegistration();
    const field = screen.getByRole('textbox', { name: /Material Name/ });
    fireEvent.change(field, { target: { value: name } });
    return field;
  }

  test.each(['A', 'AB', ' AB ', '   '])('rejects %j and keeps the draft', async name => {
    const field = await fillNewMaterial(name);
    await userEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect(field).toHaveAccessibleDescription('Material name must be at least 3 characters.');
    expect(field).toHaveValue(name);
    expect(screen.getByRole('combobox', { name: /^Unit/ })).toHaveValue('kg');
    expect(screen.getByRole('textbox', { name: /Material Description/ })).toHaveValue(
      'Stone for the workshop',
    );
    if (inventoryMode) {
      expect(screen.getByRole('combobox', { name: 'Project' })).toHaveValue(projectId);
      expect(screen.getByRole('textbox', { name: 'Supplier name from invoice' })).toHaveValue(
        ' Acme   Lumber ',
      );
    }
    expect(axios.post).not.toHaveBeenCalled();
  });

  test.each(['Oak', ' Oak '])('submits %j as a three-character name', async name => {
    const material = { name: 'Oak', unit: 'kg', description: 'Stone for the workshop' };
    axios.post.mockResolvedValueOnce({
      data: inventoryMode
        ? { materialSupplier: association, projectInventory: inventory }
        : { ...material, _id: 'oak-id' },
    });
    await fillNewMaterial(name);
    await userEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect(axios.post).toHaveBeenCalledTimes(1);
    if (inventoryMode) {
      expect(axios.post).toHaveBeenCalledWith(
        registrationUrl,
        { material, supplier: { name: 'Acme Lumber' }, generateSku: false },
        { headers: { 'Idempotency-Key': expect.any(String) } },
      );
    } else {
      expect(axios.post).toHaveBeenCalledWith(ENDPOINTS.BM_MATERIAL_TYPE, {
        ...material,
        category: 'Material',
      });
    }
  });
});

test.each([
  [new Error('offline'), 'Unable to reach the server. Check your connection and try again.'],
  [{ response: { status: 400, data: { message: 'Invalid material' } } }, 'Invalid material'],
  [{ response: { status: 409, data: 'Material already exists' } }, 'Material already exists'],
])('keeps the draft and shows the save error %s', async (error, message) => {
  axios.post.mockRejectedValueOnce(error);
  renderStandalone();
  await startCreating();
  fillDetails();
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(await screen.findByText(message)).toBeVisible();
  expect(screen.getByRole('textbox', { name: /Material Name/ })).toHaveValue('Granite');
  expect(screen.getByRole('combobox', { name: /^Unit/ })).toHaveValue('kg');
  expect(screen.getByRole('textbox', { name: /Material Description/ })).toHaveValue(
    'Stone for the workshop',
  );
});

test('allows a volunteer to save once, refreshes the catalog and retains the standalone success dialog', async () => {
  let finishSave;
  axios.post.mockReturnValueOnce(
    new Promise(resolve => {
      finishSave = resolve;
    }),
  );
  renderStandalone();
  await startCreating();
  fillDetails();
  const submit = screen.getByRole('button', { name: 'Submit' });
  await userEvent.click(submit);
  await userEvent.click(submit);
  expect(submit).toBeDisabled();
  expect(screen.getByText('Saving material type…')).toBeVisible();
  expect(axios.post).toHaveBeenCalledTimes(1);
  expect(axios.post).toHaveBeenCalledWith(ENDPOINTS.BM_MATERIAL_TYPE, {
    category: 'Material',
    name: 'Granite',
    unit: 'kg',
    description: 'Stone for the workshop',
  });
  axios.get.mockResolvedValueOnce({ data: [steel, granite] });
  await act(async () => finishSave({ data: granite }));
  expect(await screen.findByRole('dialog', { name: 'Material Added' })).toBeVisible();
  expect(axios.get.mock.calls.filter(([url]) => url === ENDPOINTS.BM_MATERIAL_TYPES)).toHaveLength(
    2,
  );
  expect(toast.success).toHaveBeenCalledWith('Created material type "Granite".', {
    theme: 'light',
  });
});

test('returns from catalog creation to the purchase draft with the new type selected', async () => {
  axios.post.mockResolvedValueOnce({ data: granite });
  renderWorkflow(<MaterialPurchaseForm />, { path: '/bmdashboard/materials/purchase' });
  const search = screen.getByRole('combobox', { name: /^Material/ });
  fireEvent.change(screen.getByRole('combobox', { name: /^Project/ }), {
    target: { value: 'project-id' },
  });
  fireEvent.change(screen.getByRole('spinbutton', { name: /Quantity/ }), {
    target: { value: '1001' },
  });
  const priority = screen.getByRole('combobox', { name: /^Priority/ });
  const brand = screen.getByRole('textbox', { name: /Preferred Brand/ });
  fireEvent.change(priority, { target: { value: 'High' } });
  fireEvent.change(brand, { target: { value: 'Preferred supplier brand' } });
  await userEvent.type(search, 'Granite');
  expect(await screen.findByText('No matching materials')).toBeVisible();
  expect(search).toHaveAttribute('aria-expanded', 'true');
  await userEvent.click(screen.getByRole('button', { name: 'Add New Material' }));
  const dialog = await screen.findByRole('dialog', { name: 'Add Material' });
  expect(within(dialog).getByRole('textbox', { name: /Material Name/ })).toHaveValue('Granite');
  const submit = within(dialog).getByRole('button', { name: 'Submit' });
  await waitFor(() => expect(submit).toBeEnabled());
  fillDetails();
  axios.get.mockResolvedValueOnce({ data: [steel, granite] });
  await userEvent.click(submit);
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(search).toHaveFocus();
  fireEvent.keyDown(search, { key: 'ArrowDown' });
  expect(screen.getByRole('option', { name: 'Granite', selected: true })).toBeVisible();
  expect(screen.getByRole('combobox', { name: /^Project/ })).toHaveValue('project-id');
  expect(screen.getByRole('spinbutton', { name: /Quantity/ })).toHaveValue(1001);
  expect(priority).toHaveValue('High');
  expect(brand).toHaveValue('Preferred supplier brand');
  expect(screen.getByRole('button', { name: 'Purchase Request' })).toBeEnabled();
  expect(axios.post).toHaveBeenCalledTimes(1);
  expect(axios.post).toHaveBeenCalledWith(ENDPOINTS.BM_MATERIAL_TYPE, {
    name: 'Granite',
    unit: 'kg',
    description: 'Stone for the workshop',
    category: 'Material',
  });
});

test('keeps the reusable purchase selector and catalog separate', async () => {
  renderWorkflow(<ReusablePurchaseForm />);
  expect(await screen.findByRole('option', { name: 'Gloves' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Add New Material' })).not.toBeInTheDocument();
  expect(axios.get).not.toHaveBeenCalledWith(ENDPOINTS.BM_MATERIAL_TYPES);
});

test('requires project and supplier and filters unavailable projects', async () => {
  renderWorkflow(<AddMaterialRegistration />);
  await startCreating();
  fillDetails();
  await screen.findByRole('option', { name: 'Workshop' });
  expect(screen.queryByRole('option', { name: 'Inactive' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(screen.getByRole('combobox', { name: 'Project' })).toHaveAccessibleDescription(
    'Select an available project.',
  );
  expect(
    screen.getByRole('textbox', { name: 'Supplier name from invoice' }),
  ).toHaveAccessibleDescription(/supplier name/);
  expect(axios.post).not.toHaveBeenCalled();
});

test('registers an existing short-name catalog material by ID with exact Manager generation', async () => {
  const shortMaterial = { _id: 'tin-id', name: 'Sn', unit: 'kg' };
  axios.get.mockResolvedValueOnce({ data: [steel, shortMaterial] });
  axios.post.mockResolvedValueOnce({
    data: {
      materialSupplier: {
        ...association,
        material: { id: shortMaterial._id, name: shortMaterial.name },
        sku: 'SN-ACME',
      },
      projectInventory: { ...inventory, created: false },
    },
  });
  renderWorkflow(<AddMaterialRegistration />, { role: 'Manager' });
  await userEvent.type(
    screen.getByRole('combobox', { name: 'Search Material Catalog' }),
    shortMaterial.name,
  );
  await userEvent.click(await screen.findByRole('option', { name: shortMaterial.name }));
  await fillRegistration();
  await userEvent.click(screen.getByRole('checkbox', { name: /Generate SKU/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  expect(await screen.findByText(/already registered/)).toBeVisible();
  expect(screen.getByText('SKU SN-ACME')).toBeVisible();
  expect(axios.post).toHaveBeenCalledWith(
    registrationUrl,
    {
      material: { id: shortMaterial._id },
      supplier: { name: 'Acme Lumber' },
      generateSku: true,
    },
    { headers: { 'Idempotency-Key': expect.any(String) } },
  );
});

test('reuses the key after a network failure and changes it for an edited registration', async () => {
  axios.post
    .mockRejectedValueOnce(new Error('offline'))
    .mockRejectedValueOnce({ response: { status: 403, data: { code: 'PROJECT_ACCESS_DENIED' } } })
    .mockRejectedValueOnce({
      response: { status: 409, data: { message: 'Registration conflict.' } },
    });
  renderWorkflow(<AddMaterialRegistration />, { role: 'Owner' });
  await startCreating();
  fillDetails();
  await fillRegistration();
  expect(screen.queryByRole('checkbox', { name: /Generate SKU/ })).not.toBeInTheDocument();
  const submit = screen.getByRole('button', { name: 'Submit' });
  await userEvent.click(submit);
  expect(await screen.findByText(/Unable to reach the server/)).toBeVisible();
  expect(screen.getByRole('combobox', { name: 'Project' })).toHaveValue(projectId);
  const supplier = screen.getByRole('textbox', { name: 'Supplier name from invoice' });
  expect(supplier).toHaveValue(' Acme   Lumber ');
  await userEvent.click(submit);
  expect(await screen.findByText(/do not have access to register/)).toBeVisible();
  expect(axios.post.mock.calls[1]).toEqual(axios.post.mock.calls[0]);
  fireEvent.change(supplier, { target: { value: 'Another supplier' } });
  await userEvent.click(submit);
  expect(await screen.findByText('Registration conflict.')).toBeVisible();
  expect(axios.post.mock.calls[2][2]).not.toEqual(axios.post.mock.calls[1][2]);
});

test('loads a scanned association and updates its SKU without changing the QR URL', async () => {
  const updated = { ...association, sku: 'GRANITE-ACME-002', version: 2 };
  axios.get.mockResolvedValueOnce({ data: association }).mockResolvedValueOnce({ data: updated });
  axios.patch.mockResolvedValueOnce({ data: updated });
  renderWorkflow(
    <BMProtectedRoute
      path="/bmdashboard/material-suppliers/:id"
      component={MaterialSupplierPage}
    />,
    { path: association.qrPath, role: 'Manager', darkMode: true },
  );
  expect(await screen.findByText('No SKU assigned.')).toBeVisible();
  const qrUrl = screen.getByRole('img', { name: 'Material QR code' }).getAttribute('data-url');
  fireEvent.change(screen.getByRole('textbox', { name: 'SKU' }), {
    target: { value: 'granite-acme-002' },
  });
  await userEvent.click(screen.getByRole('button', { name: 'Save SKU' }));
  expect(await screen.findByText('SKU GRANITE-ACME-002')).toBeVisible();
  expect(axios.patch).toHaveBeenCalledWith(`${associationUrl}/sku`, {
    sku: 'GRANITE-ACME-002',
    expectedVersion: 1,
  });
  expect(axios.get).toHaveBeenNthCalledWith(2, associationUrl);
  expect(screen.getByRole('img', { name: 'Material QR code' })).toHaveAttribute('data-url', qrUrl);
});

test('preserves the SKU draft on conflict and requires a refresh before saving again', async () => {
  axios.get.mockResolvedValueOnce({ data: association }).mockResolvedValueOnce({
    data: { ...association, version: 2, sku: 'GRANITE-OTHER' },
  });
  axios.patch
    .mockRejectedValueOnce({
      response: { status: 409, data: { message: 'Association version is stale.' } },
    })
    .mockRejectedValueOnce({
      response: { status: 403, data: { message: 'Only a Manager can generate or edit a SKU.' } },
    });
  renderWorkflow(
    <BMProtectedRoute
      path="/bmdashboard/material-suppliers/:id"
      component={MaterialSupplierPage}
    />,
    { path: association.qrPath, role: 'Manager' },
  );
  const field = await screen.findByRole('textbox', { name: 'SKU' });
  fireEvent.change(field, { target: { value: 'GRANITE-ACME' } });
  const save = screen.getByRole('button', { name: 'Save SKU' });
  await userEvent.click(save);
  expect(await screen.findByText('Association version is stale.')).toBeVisible();
  expect(field).toHaveValue('GRANITE-ACME');
  expect(save).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Refresh current SKU' }));
  expect(await screen.findByText('SKU GRANITE-OTHER')).toBeVisible();
  await userEvent.click(save);
  expect(await screen.findByText('Only a Manager can generate or edit a SKU.')).toBeVisible();
  expect(axios.patch).toHaveBeenLastCalledWith(`${associationUrl}/sku`, {
    sku: 'GRANITE-ACME',
    expectedVersion: 2,
  });
});

test('shows project loading, retries after a project error and reports an empty list', async () => {
  let failProjects = true;
  axios.get.mockImplementation(url => {
    if (url !== ENDPOINTS.BM_PROJECTS) return Promise.resolve({ data: [steel] });
    if (!failProjects) return Promise.resolve({ data: [] });
    failProjects = false;
    return Promise.reject(new Error('projects unavailable'));
  });
  renderWorkflow(<AddMaterialRegistration />);
  expect(screen.getByText('Loading projects…')).toBeVisible();
  expect(await screen.findByText('Could not load projects.')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Retry projects' }));
  expect(await screen.findByText('No projects available.')).toBeVisible();
  expect(screen.getByRole('combobox', { name: 'Project' })).toBeDisabled();
});

test('allows a Manager to generate an unassigned SKU by version', async () => {
  const updated = { ...association, version: 2, sku: 'GRANITE-ACME' };
  axios.get.mockResolvedValueOnce({ data: association }).mockResolvedValueOnce({ data: updated });
  axios.patch.mockResolvedValueOnce({ data: updated });
  renderWorkflow(
    <BMProtectedRoute
      path="/bmdashboard/material-suppliers/:id"
      component={MaterialSupplierPage}
    />,
    { path: association.qrPath, role: 'Manager' },
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Generate SKU' }));
  expect(await screen.findByText('SKU GRANITE-ACME')).toBeVisible();
  expect(axios.patch).toHaveBeenCalledWith(`${associationUrl}/sku`, {
    generate: true,
    expectedVersion: 1,
  });
});

test('shows an association lookup error and keeps SKU controls hidden for Administrators', async () => {
  axios.get
    .mockRejectedValueOnce({
      response: {
        status: 404,
        data: {
          message: 'Material supplier association not found.',
        },
      },
    })
    .mockResolvedValueOnce({ data: association });
  renderWorkflow(
    <BMProtectedRoute
      path="/bmdashboard/material-suppliers/:id"
      component={MaterialSupplierPage}
    />,
    { path: association.qrPath, role: 'Administrator' },
  );
  expect(await screen.findByText('Material supplier association not found.')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Retry association lookup' }));
  expect(await screen.findByText('No SKU assigned.')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Generate SKU' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Save SKU' })).not.toBeInTheDocument();
});
