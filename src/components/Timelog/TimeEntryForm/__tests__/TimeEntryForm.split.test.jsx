import { Provider } from 'react-redux';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import configureMockStore from 'redux-mock-store';
import axios from 'axios';
import { TimeEntryForm } from '../TimeEntryForm';
import { ENDPOINTS } from '../../../../utils/URL';
import { splitDraftKey } from '../splitTimeEntryUtils';

vi.mock('axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('~/actions/task', () => ({ fetchTeamMembersTask: id => ({ type: 'REFRESH_TASKS', id }) }));
const personId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const batchId = 'server-session-1234567890';
const notes =
  'Implemented and tested the assigned task with isolated fixtures and documented the result https://example.org/pr';
const tasks = ['bbbbbbbbbbbbbbbbbbbbbbbb', 'cccccccccccccccccccccccc'].map((_id, index) => ({
  _id,
  taskName: `Task ${index + 1} fixture`,
  isActive: true,
  projectId: 'dddddddddddddddddddddddd',
  projectName: 'Fixture project',
  wbsId: 'eeeeeeeeeeeeeeeeeeeeeeee',
  wbsName: 'Fixture WBS',
}));
let props;
let store;
const mount = extra =>
  render(
    <Provider store={store}>
      <TimeEntryForm {...props} {...extra} />
    </Provider>,
  );
const fill = async () => {
  fireEvent.click(screen.getByLabelText('Worked on multiple tasks?'));
  await waitFor(() => expect(screen.getByLabelText('Task 1')).toBeEnabled());
  fireEvent.change(screen.getByLabelText('Task 1'), { target: { value: tasks[0]._id } });
  fireEvent.change(screen.getByLabelText('Task 2'), { target: { value: tasks[1]._id } });
  fireEvent.change(screen.getAllByLabelText('Hours')[0], { target: { value: '3' } });
  fireEvent.change(screen.getAllByLabelText('Hours')[1], { target: { value: '2' } });
  screen
    .getAllByLabelText('Work description and reference link')
    .forEach(input => fireEvent.change(input, { target: { value: notes } }));
};
beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  store = configureMockStore()({ auth: { user: { userid: personId } } });
  props = {
    from: 'Timer',
    edit: false,
    isOpen: true,
    data: { hours: 5, minutes: 0, notes: '' },
    authUser: { userid: personId },
    darkMode: false,
    timerSessionId: batchId,
    timerConnected: true,
    sessionId: 'client-session',
    toggle: vi.fn(),
    sendStop: vi.fn().mockResolvedValue(true),
    hasPermission: () => false,
    getUserProfile: vi.fn(),
    getTimeEntriesForWeek: vi.fn(),
    onTimeSubmitted: vi.fn(),
  };
  axios.get.mockImplementation(async url => ({
    data: url.includes('/tasks/user/')
      ? tasks
      : url.includes('/projects/user/')
      ? []
      : { isFirstTimelog: false, startDate: '2026-01-01', timeEntryEditHistory: [] },
  }));
  axios.post.mockImplementation(async (_url, body) => ({
    data: { ...body, entryIds: ['one', 'two'] },
  }));
});
it('starts in the original single-entry workflow and allows switching back before submission', async () => {
  mount();
  expect(screen.getByLabelText('Worked on multiple tasks?')).not.toBeChecked();
  expect(screen.getByLabelText('Project/Task')).toBeInTheDocument();
  await fill();
  expect(screen.queryByLabelText('Project/Task')).not.toBeInTheDocument();
  fireEvent.click(screen.getByLabelText('Worked on multiple tasks?'));
  expect(screen.getByLabelText('Project/Task')).toBeInTheDocument();
  expect(axios.post).not.toHaveBeenCalled();
});
it('preserves dark styling on the single-entry project selector', () => {
  mount({ darkMode: true });
  expect(screen.getByLabelText('Project/Task')).toHaveClass('bg-darkmode-liblack', 'text-light');
});
it('allows closing the form after a split save fails and keeps the draft for recovery', async () => {
  axios.post.mockRejectedValueOnce(new Error('Lost response'));
  mount();
  await fill();
  fireEvent.click(screen.getByRole('button', { name: 'Submit 2 time entries' }));
  await screen.findByRole('button', { name: 'Retry split save' });
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(props.toggle).toHaveBeenCalledTimes(1);
  expect(JSON.parse(localStorage.getItem(splitDraftKey(personId))).attempted).toBe(true);
});

it('prevents closing the form while a split request is in flight', async () => {
  let resolvePost;
  axios.post.mockImplementationOnce(
    (_url, body) =>
      new Promise(done => {
        resolvePost = () => done({ data: { ...body, entryIds: ['one', 'two'] } });
      }),
  );
  mount();
  await fill();
  fireEvent.click(screen.getByRole('button', { name: 'Submit 2 time entries' }));
  await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(props.toggle).not.toHaveBeenCalled();
  resolvePost();
  await waitFor(() => expect(props.toggle).toHaveBeenCalledTimes(1));
});
it('stops only after the batch save and refreshes profile, logs and tasks', async () => {
  mount();
  await fill();
  props.sendStop.mockImplementation(async key => {
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(key).toBe(batchId);
    return true;
  });
  fireEvent.click(screen.getByRole('button', { name: 'Submit 2 time entries' }));
  await waitFor(() => expect(props.toggle).toHaveBeenCalledTimes(1));
  expect(props.getUserProfile).toHaveBeenCalledWith(personId);
  expect(props.getTimeEntriesForWeek).toHaveBeenCalledWith(personId, 0);
  expect(store.getActions()).toContainEqual({ type: 'REFRESH_TASKS', id: personId });
  expect(props.onTimeSubmitted).toHaveBeenCalledWith({
    hours: 5,
    minutes: 0,
    sessionId: 'client-session',
  });
});
it('starts a fresh split for the new session when the timer session changes under an open modal', async () => {
  const earlier = 'an-earlier-server-key';
  const payload = {
    personId,
    batchId: earlier,
    dateOfWork: '2026-11-05',
    totalMinutes: 300,
    allocations: tasks.map((task, index) => ({
      taskId: task._id,
      minutes: index ? 120 : 180,
      notes,
    })),
  };
  localStorage.setItem(
    splitDraftKey(personId),
    JSON.stringify({
      attempted: true,
      saved: true,
      payload,
      receipt: payload,
      rows: tasks.map((task, index) => ({
        id: String(index),
        taskId: task._id,
        hours: index ? '2' : '3',
        minutes: '0',
        notes,
      })),
    }),
  );
  const view = mount({ timerSessionId: earlier });
  expect(screen.getByRole('button', { name: 'Finish timer' })).toBeInTheDocument();

  // The timer was reset elsewhere and a new session started while the modal stayed open.
  view.rerender(
    <Provider store={store}>
      <TimeEntryForm {...props} timerSessionId={batchId} />
    </Provider>,
  );

  // The form is keyed by session, so it remounts instead of adopting the old draft.
  expect(screen.queryByRole('button', { name: 'Finish timer' })).not.toBeInTheDocument();
  expect(screen.getByLabelText('Task 1')).toHaveValue('');
  expect(props.sendStop).not.toHaveBeenCalled();
  expect(axios.post).not.toHaveBeenCalled();
  expect(props.onTimeSubmitted).not.toHaveBeenCalled();
  // The old draft is left for Timer's background recovery.
  expect(JSON.parse(localStorage.getItem(splitDraftKey(personId))).payload.batchId).toBe(earlier);
});
it('does not expose splitting when logging for someone else', async () => {
  sessionStorage.setItem(
    'viewingUser',
    JSON.stringify({ userId: 'ffffffffffffffffffffffff', firstName: 'Another user' }),
  );
  mount();
  await waitFor(() => expect(screen.queryByText('Loading Data...')).not.toBeInTheDocument());
  expect(screen.queryByLabelText('Worked on multiple tasks?')).not.toBeInTheDocument();
});

it.each([0, 1])('explains why a %i-minute session cannot start a split', async minutes => {
  mount({ data: { hours: 0, minutes, notes: '' } });
  const checkbox = screen.getByLabelText('Worked on multiple tasks?');
  expect(checkbox).toBeDisabled();
  expect(checkbox).toHaveAccessibleDescription(
    'At least 2 minutes are needed to split time between tasks.',
  );
  expect(screen.getByLabelText('Project/Task')).toBeInTheDocument();
  expect(axios.post).not.toHaveBeenCalled();
});

it('allows a two-minute session to start a split', async () => {
  mount({ data: { hours: 0, minutes: 2, notes: '' } });
  expect(screen.getByLabelText('Worked on multiple tasks?')).toBeEnabled();
  expect(
    screen.queryByText('At least 2 minutes are needed to split time between tasks.'),
  ).not.toBeInTheDocument();
});

it('ignores a pending split draft from an earlier timer session', async () => {
  const payload = {
    personId,
    batchId: 'an-earlier-server-key',
    dateOfWork: '2026-11-05',
    totalMinutes: 300,
    allocations: tasks.map((task, index) => ({
      taskId: task._id,
      minutes: index ? 120 : 180,
      notes,
    })),
  };
  const draft = {
    attempted: true,
    saved: true,
    payload,
    receipt: payload,
    rows: tasks.map((task, index) => ({
      id: String(index),
      taskId: task._id,
      hours: index ? '2' : '3',
      minutes: '0',
      notes,
    })),
  };
  localStorage.setItem(splitDraftKey(personId), JSON.stringify(draft));
  mount();
  expect(screen.getByLabelText('Worked on multiple tasks?')).not.toBeChecked();
  expect(screen.getByLabelText('Worked on multiple tasks?')).toBeEnabled();
  expect(screen.getByLabelText('Project/Task')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Finish timer' })).not.toBeInTheDocument();
  // Clearing it is the Timer's job, not the modal's.
  expect(localStorage.getItem(splitDraftKey(personId))).not.toBeNull();
});
