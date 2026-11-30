import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, createStore } from 'redux';
import thunk from 'redux-thunk';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import Members from '../Members';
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

async function setup(darkMode = false) {
  const store = createStore(combineReducers({
    projectMembers: projectMembershipReducer,
    theme: (state = { darkMode }) => state,
    projectById: (state = { projectName: 'Project' }) => state,
  }), applyMiddleware(thunk));
  render(
    <Provider store={store}>
      <MemoryRouter>
        <Members match={{ params: { projectId: 'project1' } }} />
      </MemoryRouter>
    </Provider>,
  );
  await waitFor(() => expect(store.getState().projectMembers.members).toHaveLength(1));
  fireEvent.change(screen.getByRole('textbox', { name: 'Search user' }), { target: { value: 'Same' } });
  fireEvent.click(screen.getByRole('button', { name: 'Find' }));
  await screen.findByText(candidate.email);
  return store;
}

const results = () => within(screen.getByRole('region', { name: 'Search Results' }));
const members = () => within(screen.getByRole('region', { name: 'Existing Project Members' }));
const resultRow = email => within(results().getByRole('row', { name: name => name.includes(email) }));

beforeEach(() => {
  vi.clearAllMocks();
  serverMembers = [existing];
  axios.get.mockImplementation(url => {
    if (url === ENDPOINTS.PROJECT_MEMBER('project1')) return Promise.resolve({ data: [...serverMembers] });
    if (url === ENDPOINTS.PROJECT_BY_ID('project1')) return Promise.resolve({ data: { projectName: 'Project' } });
    return Promise.resolve({ data: [existing, candidate] });
  });
  axios.post.mockImplementation((_url, body) => {
    const { userId, operation } = body.users[0];
    serverMembers = operation === 'Assign'
      ? [...serverMembers, [existing, candidate].find(user => user._id === userId)]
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
