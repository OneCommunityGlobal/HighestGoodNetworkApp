import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, createStore } from 'redux';
import thunk from 'redux-thunk';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import Members from '../Members';
import toggleStyles from '~/components/UserProfile/UserProfileEdit/ToggleSwitch/ToggleSwitch.module.scss';
import { projectMembershipReducer } from '~/reducers/projectMembershipReducer';
import { foundUsers } from '~/actions/projectMembers';
import { ENDPOINTS } from '~/utils/URL';

vi.mock('axios');
vi.mock('~/utils/permissions', () => ({ default: () => () => true }));
vi.mock('react-toastify', () => ({ toast: { error: vi.fn() } }));

// Identical names must not make distinct user IDs look assigned.
const existing = { _id: 'existing', firstName: 'Same', lastName: 'Name', email: 'old@example.com', isActive: false };
const candidate = { ...existing, _id: 'candidate', email: 'new@example.com', isActive: true };
let serverMembers;
let profiles;

async function setup(darkMode = false, all = true, memberCount = 1, search = true) {
  const store = createStore(combineReducers({
    projectMembers: projectMembershipReducer,
    theme: (state = { darkMode }) => state,
    projectById: (state = { projectName: 'Project' }) => state,
  }), applyMiddleware(thunk));
  const { unmount } = render(
    <Provider store={store}>
      <MemoryRouter>
        <Members match={{ params: { projectId: 'project1' } }} />
      </MemoryRouter>
    </Provider>,
  );
  await waitFor(() => expect(store.getState().projectMembers.members).toHaveLength(memberCount));
  if (all) fireEvent.click(screen.getByTestId('active-switch'));
  if (!search) return { ...store, unmount };
  fireEvent.change(screen.getByRole('textbox', { name: 'Search user' }), { target: { value: 'Same' } });
  fireEvent.click(screen.getByRole('button', { name: 'Find' }));
  await screen.findByText(candidate.email);
  return { ...store, unmount };
}

const results = () => within(screen.getByRole('region', { name: 'Search Results' }));
const members = () => within(screen.getByRole('region', { name: 'Existing Project Members' }));
const resultRow = email => within(results().getByRole('row', { name: name => name.includes(email) }));

beforeEach(() => {
  vi.clearAllMocks();
  serverMembers = [existing];
  profiles = [existing, candidate];
  axios.get.mockImplementation(url => {
    if (url === ENDPOINTS.PROJECT_MEMBER('project1')) return Promise.resolve({ data: [...serverMembers] });
    if (url === ENDPOINTS.PROJECT_BY_ID('project1')) return Promise.resolve({ data: { projectName: 'Project' } });
    return Promise.resolve({ data: profiles });
  });
  axios.post.mockImplementation((_url, body) => {
    const { userId, operation } = body.users[0];
    serverMembers = operation === 'Assign'
      ? [...serverMembers, profiles.find(user => user._id === userId)]
      : serverMembers.filter(user => user._id !== userId);
    return Promise.resolve({ data: {} });
  });
});

it.each([false, true])('detects membership by ID and synchronizes both tables (dark mode: %s)', async darkMode => {
  await setup(darkMode);
  expect(resultRow(existing.email).getByRole('button', { name: 'Remove project member' })).toHaveClass('btn-outline-danger');
  expect(resultRow(candidate.email).getByRole('button', { name: 'Assign project member' })).toHaveClass('btn-outline-primary');

  fireEvent.click(resultRow(candidate.email).getByRole('button'));
  await waitFor(() => expect(members().getAllByRole('row')).toHaveLength(3));
  expect(resultRow(candidate.email).getByRole('button', { name: 'Remove project member' })).toBeInTheDocument();
  expect(axios.post).toHaveBeenLastCalledWith(ENDPOINTS.PROJECT_MEMBER('project1'), {
    projectId: 'project1', users: [{ userId: 'candidate', operation: 'Assign' }],
  });

  fireEvent.click(resultRow(existing.email).getByRole('button'));
  await waitFor(() => expect(members().getAllByRole('row')).toHaveLength(2));
  expect(resultRow(existing.email).getByRole('button', { name: 'Assign project member' })).toBeInTheDocument();
  expect(axios.post).toHaveBeenLastCalledWith(ENDPOINTS.PROJECT_MEMBER('project1'), {
    projectId: 'project1', users: [{ userId: 'existing', operation: 'unAssign' }],
  });

  fireEvent.click(members().getByRole('button'));
  await waitFor(() => expect(members().getAllByRole('row')).toHaveLength(1));
  expect(resultRow(candidate.email).getByRole('button', { name: 'Assign project member' })).toBeInTheDocument();
});

it('excludes existing IDs from bulk assignment and waits before refreshing', async () => {
  const store = await setup();
  // Deliberately stale flags: current membership must take precedence in both directions.
  act(() => store.dispatch(foundUsers([{ ...existing, assigned: false }, { ...candidate, assigned: true }])));
  let resolveAssignment;
  axios.post.mockImplementation(() => new Promise(resolve => { resolveAssignment = resolve; }));
  const initialGets = axios.get.mock.calls.filter(([url]) => url === ENDPOINTS.PROJECT_MEMBER('project1')).length;
  const table = results().getByRole('table');
  fireEvent.click(within(table).getByRole('button', { name: 'All' }));
  expect(axios.post).toHaveBeenCalledTimes(1);
  expect(axios.post).toHaveBeenCalledWith(ENDPOINTS.PROJECT_MEMBER('project1'), {
    projectId: 'project1', users: [{ userId: 'candidate', operation: 'Assign' }],
  });
  expect(axios.get.mock.calls.filter(([url]) => url === ENDPOINTS.PROJECT_MEMBER('project1'))).toHaveLength(initialGets);
  await act(async () => {
    serverMembers = [existing, candidate];
    resolveAssignment({ data: {} });
  });
  await waitFor(() => expect(members().getAllByRole('row')).toHaveLength(3));
  expect(results().getAllByRole('button', { name: 'Remove project member' })).toHaveLength(2);
});

it('keeps membership and controls unchanged when assignment or removal fails', async () => {
  const store = await setup();
  const assignmentError = new Error('Assignment failed');
  const removalError = new Error('Removal failed');
  axios.post.mockRejectedValueOnce(assignmentError).mockRejectedValueOnce(removalError);
  // Wait for each rejected request to reach Redux before checking unchanged controls.
  fireEvent.click(resultRow(candidate.email).getByRole('button'));
  await waitFor(() => expect(store.getState().projectMembers.error).toBe(assignmentError));
  fireEvent.click(resultRow(existing.email).getByRole('button'));
  await waitFor(() => expect(store.getState().projectMembers.error).toBe(removalError));
  expect(members().getAllByRole('row')).toHaveLength(2);
  expect(resultRow(existing.email).getByRole('button', { name: 'Remove project member' })).toBeInTheDocument();
  expect(resultRow(candidate.email).getByRole('button', { name: 'Assign project member' })).toBeInTheDocument();
});


it.each([false, true])('defaults to Active and filters both tables without requests (dark mode: %s)', async darkMode => {
  const store = await setup(darkMode, false);
  const toggle = screen.getByTestId('active-switch');
  const input = screen.getByRole('textbox', { name: 'Search user' });
  expect(toggle).not.toBeChecked();
  expect(input).toBeEnabled();
  expect(results().queryByText(existing.email)).not.toBeInTheDocument();
  expect(results().getByText(candidate.email)).toBeInTheDocument();
  expect(members().getAllByRole('row')).toHaveLength(1);
  const requests = axios.get.mock.calls.length;
  const searchState = store.getState().projectMembers.foundUsers;

  fireEvent.click(toggle);
  expect(toggle).toBeChecked();
  expect(input).toBeEnabled();
  expect(input).toHaveValue('Same');
  expect(results().getByText(existing.email)).toBeInTheDocument();
  expect(members().getAllByRole('row')).toHaveLength(2);
  fireEvent.click(toggle);
  expect(results().queryByText(existing.email)).not.toBeInTheDocument();
  expect(members().getAllByRole('row')).toHaveLength(1);
  expect(store.getState().projectMembers.foundUsers).toBe(searchState);
  expect(axios.get).toHaveBeenCalledTimes(requests);

  fireEvent.change(input, { target: { value: 'new@example.com' } });
  fireEvent.click(screen.getByRole('button', { name: 'Find' }));
  expect(await results().findByText(candidate.email)).toBeInTheDocument();
  fireEvent.click(toggle);
  fireEvent.change(input, { target: { value: 'old@example.com' } });
  fireEvent.click(screen.getByRole('button', { name: 'Find' }));
  expect(await results().findByText(existing.email)).toBeInTheDocument();
  expect(results().queryByText(candidate.email)).not.toBeInTheDocument();
});

it('preserves false when individually assigning an inactive user', async () => {
  const inactive = { ...candidate, _id: 'inactive', email: 'inactive@example.com', isActive: false };
  profiles.push(inactive);
  const store = await setup();
  fireEvent.click(resultRow(inactive.email).getByRole('button'));
  await waitFor(() => expect(store.getState().projectMembers.members.find(user => user._id === inactive._id)).toEqual(expect.objectContaining({ isActive: false })));
  expect(resultRow(inactive.email).getByRole('button', { name: 'Remove project member' })).toBeInTheDocument();
  fireEvent.click(screen.getByTestId('active-switch'));
  expect(members().getAllByRole('row')).toHaveLength(1);
  expect(results().queryByText(inactive.email)).not.toBeInTheDocument();
});

it.each([false, true])('bulk assigns only displayed eligible users (All: %s)', async all => {
  const inactive = { ...candidate, _id: 'inactive', email: 'inactive@example.com', isActive: false };
  const nonmatching = { ...candidate, _id: 'other', firstName: 'Other', lastName: 'Person', email: 'other@example.com' };
  profiles.push(inactive, nonmatching);
  const store = await setup(false, all);
  // Keep the post-assignment refresh pending to inspect the status stored by assignment itself.
  axios.get.mockImplementation(() => new Promise(() => {}));
  fireEvent.click(within(results().getByRole('table')).getByRole('button', { name: 'All' }));
  await waitFor(() => expect(store.getState().projectMembers.members).toHaveLength(all ? 3 : 2));
  expect(axios.post.mock.calls.map(([, body]) => body.users[0].userId)).toEqual(all ? ['candidate', 'inactive'] : ['candidate']);
  expect(store.getState().projectMembers.members.find(user => user._id === candidate._id).isActive).toBe(true);
  if (all) expect(store.getState().projectMembers.members.find(user => user._id === inactive._id).isActive).toBe(false);
});

it('shows all profiles without a query and keeps Cancel usable', async () => {
  await setup(false, false);
  const input = screen.getByRole('textbox', { name: 'Search user' });
  fireEvent.change(input, { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'All' }));
  expect(await results().findByText(candidate.email)).toBeInTheDocument();
  expect(results().queryByText(existing.email)).not.toBeInTheDocument();
  fireEvent.click(screen.getByTestId('active-switch'));
  expect(results().getByText(existing.email)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(input).toHaveValue('');
  expect(screen.queryByRole('region', { name: 'Search Results' })).not.toBeInTheDocument();
});


it.each([1, 1000])('keeps search above the scrollable table with %s members', async count => {
  serverMembers = Array.from({ length: count }, (_, index) => ({ ...existing, _id: `member-${index}` }));
  await setup(false, true, count, false);
  const input = screen.getByLabelText('Search user');
  const scrollRegion = screen.getByRole('region', { name: 'Scrollable existing project members' });
  const table = within(scrollRegion).getByRole('table');
  // Count native table rows without computing accessibility roles for every row.
  expect(table.rows).toHaveLength(count + 1);
  expect(within(scrollRegion).getByRole('columnheader', { name: 'Name' })).toBeInTheDocument();
  expect(input).toBeEnabled();
  expect(scrollRegion).not.toContainElement(input);
  expect(input.compareDocumentPosition(scrollRegion) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

  fireEvent.change(input, { target: { value: candidate.email } });
  fireEvent.click(screen.getByText('Find', { selector: 'button' }));
  expect(await results().findByText(candidate.email)).toBeInTheDocument();

  // Existing members remain above results, with search outside the scrolling area.
  const regions = screen.getAllByRole('region');
  expect(regions).toEqual([
    screen.getByRole('region', { name: 'Existing Project Members' }),
    scrollRegion,
    screen.getByRole('region', { name: 'Search Results' }),
  ]);
});


it.each([false, true])('hides results until Find and hides them on Cancel (dark mode: %s)', async darkMode => {
  await setup(darkMode, false, 1, false);
  expect(screen.queryByRole('heading', { name: 'Search Results' })).not.toBeInTheDocument();
  const input = screen.getByRole('textbox', { name: 'Search user' });
  fireEvent.change(input, { target: { value: 'Same' } });
  expect(screen.queryByRole('region', { name: 'Search Results' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Find' }));
  expect(await results().findByText(candidate.email)).toBeInTheDocument();
  expect(results().queryByText('No users found')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByRole('heading', { name: 'Search Results' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByTestId('active-switch'));
  expect(screen.queryByRole('region', { name: 'Search Results' })).not.toBeInTheDocument();
});

it('shows completed empty results and preserves search when status toggles change matches', async () => {
  await setup(false, false, 1, false);
  const input = screen.getByRole('textbox', { name: 'Search user' });
  fireEvent.change(input, { target: { value: existing.email } });
  let finishSearch;
  axios.get.mockImplementation(() => new Promise(resolve => { finishSearch = resolve; }));
  fireEvent.click(screen.getByRole('button', { name: 'Find' }));
  expect(screen.getByRole('heading', { name: 'Search Results' })).toBeInTheDocument();
  expect(results().queryByText('No users found')).not.toBeInTheDocument();
  await act(async () => { finishSearch({ data: [existing] }); });
  expect(await results().findByText('No users found')).toBeInTheDocument();
  expect(results().queryByRole('table')).not.toBeInTheDocument();
  const requests = axios.get.mock.calls.length;
  fireEvent.click(screen.getByTestId('active-switch'));
  expect(results().getByText(existing.email)).toBeInTheDocument();
  expect(results().queryByText('No users found')).not.toBeInTheDocument();
  fireEvent.click(screen.getByTestId('active-switch'));
  expect(results().getByText('No users found')).toBeInTheDocument();
  expect(input).toHaveValue(existing.email);
  expect(axios.get).toHaveBeenCalledTimes(requests);
});

it('shows an empty All section when there are no profiles', async () => {
  profiles = [];
  await setup(false, false, 1, false);
  fireEvent.click(screen.getByRole('button', { name: 'All' }));
  expect(await results().findByText('No users found')).toBeInTheDocument();
  expect(results().queryByRole('table')).not.toBeInTheDocument();
  fireEvent.click(screen.getByTestId('active-switch'));
  expect(results().getByText('No users found')).toBeInTheDocument();
});

it('shows No users found for a completed unmatched query', async () => {
  await setup(false, false, 1, false);
  axios.get.mockResolvedValue({ data: [] });
  fireEvent.change(screen.getByRole('textbox', { name: 'Search user' }), { target: { value: 'No match' } });
  fireEvent.click(screen.getByRole('button', { name: 'Find' }));
  expect(await results().findByText('No users found')).toBeInTheDocument();
  expect(results().queryByRole('table')).not.toBeInTheDocument();
});

it('updates the scrollbar offset when the sticky header height changes', async () => {
  const callbacks = [];
  const disconnect = vi.fn();
  const bounds = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ height: 48 });
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback) { callbacks.push(callback); }
    observe() {}
    disconnect() { disconnect(); }
  });
  try {
    await setup();
    const scrollRegion = screen.getByRole('region', { name: 'Scrollable existing project members' });
    expect(scrollRegion).toHaveStyle('--member-header-height: 48px');
    bounds.mockReturnValue({ height: 72 });
    act(() => callbacks.forEach(callback => callback()));
    expect(scrollRegion).toHaveStyle('--member-header-height: 72px');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(disconnect).toHaveBeenCalled();
  } finally {
    bounds.mockRestore();
    vi.unstubAllGlobals();
  }
});


it.each([false, true])('uses the shared light toggle palette in both states (dark mode: %s)', async darkMode => {
  await setup(darkMode, false);
  const toggle = screen.getByTestId('active-switch');
  expect(toggle).toHaveClass(toggleStyles.toggle);
  expect(toggle).not.toHaveClass(toggleStyles.toggleDark);
  expect(toggle).not.toBeChecked();
  // Labels have no dark-mode inline white override and inherit the shared blue label color.
  expect(screen.getByText('Active', { exact: false })).not.toHaveStyle('color: white');
  fireEvent.click(toggle);
  expect(toggle).toBeChecked();
  expect(toggle).toHaveClass(toggleStyles.toggle);
  expect(toggle).not.toHaveClass(toggleStyles.toggleDark);
  expect(screen.getByText('Active', { exact: false })).not.toHaveStyle('color: white');
});


it.each([
  ['individual', true],
  ['individual', false],
  ['bulk', true],
  ['bulk', false],
])('preserves assigned names immediately and after reload (%s, active: %s)', async (method, isActive) => {
  const niket = {
    _id: 'niket', firstName: 'DevAdmin Niket', lastName: 'DontEdit',
    email: 'niket@example.com', isActive,
  };
  profiles.push(niket);
  const store = await setup(false, true, 1, false);
  fireEvent.change(screen.getByRole('textbox', { name: 'Search user' }), { target: { value: 'Niket' } });
  fireEvent.click(screen.getByRole('button', { name: 'Find' }));
  await results().findByText(niket.email);
  const getImplementation = axios.get.getMockImplementation();
  // A pending refresh ensures the immediate name comes from assignment data, not a GET repair.
  axios.get.mockImplementation(() => new Promise(() => {}));
  if (method === 'bulk') {
    fireEvent.click(within(results().getByRole('table')).getByRole('button', { name: 'All' }));
  } else {
    fireEvent.click(resultRow(niket.email).getByRole('button', { name: 'Assign project member' }));
  }
  await waitFor(() => expect(store.getState().projectMembers.members).toHaveLength(2));
  expect(members().getByText('DevAdmin Niket DontEdit')).toBeInTheDocument();
  expect(members().queryByText('undefined undefined')).not.toBeInTheDocument();
  expect(store.getState().projectMembers.members.find(user => user._id === niket._id)).toEqual(expect.objectContaining({
    firstName: niket.firstName, lastName: niket.lastName, isActive,
  }));
  expect(resultRow(niket.email).getByRole('button', { name: 'Remove project member' })).toBeInTheDocument();
  expect(axios.post).toHaveBeenCalledWith(ENDPOINTS.PROJECT_MEMBER('project1'), {
    projectId: 'project1', users: [{ userId: niket._id, operation: 'Assign' }],
  });

  // Simulate a page reload with a fresh Redux store and the persisted mock API membership.
  store.unmount();
  axios.get.mockImplementation(getImplementation);
  await setup(false, true, 2, false);
  expect(await members().findByText('DevAdmin Niket DontEdit')).toBeInTheDocument();
  expect(members().queryByText('undefined undefined')).not.toBeInTheDocument();
});
