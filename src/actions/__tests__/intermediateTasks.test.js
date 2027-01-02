import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import { UPDATE_STUDENT_TASK } from '../../constants/studentTasks';
import { ENDPOINTS } from '../../utils/URL';

const testRunner = typeof jest === 'undefined' ? vi : jest;
const http = {
  get: testRunner.fn(),
  post: testRunner.fn(),
  put: testRunner.fn(),
  delete: testRunner.fn(),
};
const notifications = { success: testRunner.fn(), error: testRunner.fn() };
const mockStore = configureMockStore([thunk]);
const parentTaskId = 'parent-42';
const taskId = 'sub-task-7';
const apiBase = ENDPOINTS.APIEndpoint();
const collectionUrl = `${apiBase}/educator/intermediate-tasks`;
const taskUrl = `${collectionUrl}/${taskId}`;
const parentTasksUrl = `${apiBase}/educator/tasks/${parentTaskId}/intermediate`;

const taskData = Object.freeze({ title: 'Read chapter one', expected_hours: 2.5, parentTaskId });
const savedTask = Object.freeze({ ...taskData, _id: taskId, status: 'assigned' });
const parentTask = Object.freeze({
  id: parentTaskId,
  subtitle: 'Reading assignment',
  suggested_total_hours: 8,
  logged_hours: 1,
});
const unrelatedTask = Object.freeze({ id: 'other-parent', suggested_total_hours: 4 });

let actions;
let store;

const saveActions = [
  {
    name: 'createIntermediateTask',
    method: 'post',
    url: collectionUrl,
    makeThunk: data => actions.createIntermediateTask(data),
    successMessage: 'Task created successfully!',
    fallbackError: 'Failed to create sub-task',
  },
  {
    name: 'updateIntermediateTask',
    method: 'put',
    url: taskUrl,
    makeThunk: data => actions.updateIntermediateTask(taskId, data),
    successMessage: 'Task updated successfully!',
    fallbackError: 'Failed to update sub-task',
  },
];

beforeAll(async () => {
  testRunner.doMock('../../services/httpService', () => ({ __esModule: true, default: http }));
  testRunner.doMock('react-toastify', () => ({ toast: notifications }));
  actions = await import('../intermediateTasks');
});

beforeEach(() => {
  store = mockStore({ studentTasks: { taskItems: [unrelatedTask, parentTask] } });
});

afterEach(() => {
  [...Object.values(http), ...Object.values(notifications)].forEach(mock => mock.mockReset());
});

afterAll(() => {
  testRunner.unmock('../../services/httpService');
  testRunner.unmock('react-toastify');
});

describe('intermediate task action types', () => {
  it.each([
    'FETCH_INTERMEDIATE_TASKS_START',
    'FETCH_INTERMEDIATE_TASKS_SUCCESS',
    'FETCH_INTERMEDIATE_TASKS_ERROR',
    'CREATE_INTERMEDIATE_TASK_SUCCESS',
    'UPDATE_INTERMEDIATE_TASK_SUCCESS',
    'DELETE_INTERMEDIATE_TASK_SUCCESS',
    'MARK_INTERMEDIATE_TASK_DONE',
  ])('exports %s', name => {
    expect(actions[name]).toBe(name);
  });
});

describe('fetchIntermediateTasks', () => {
  it.each([
    ['a list of sub-tasks', [savedTask]],
    ['an empty list', []],
    ['undefined', undefined],
  ])('returns %s directly from response.data', async (_, data) => {
    http.get.mockResolvedValueOnce({ data, status: 200 });

    await expect(store.dispatch(actions.fetchIntermediateTasks(parentTaskId))).resolves.toStrictEqual(
      data,
    );
    expect(http.get.mock.calls).toStrictEqual([[parentTasksUrl]]);
    expect(store.getActions()).toStrictEqual([]);
    expect(notifications.error).not.toHaveBeenCalled();
  });

  it('returns an empty list for a 404 without an error notification', async () => {
    http.get.mockRejectedValueOnce({ response: { status: 404, data: { error: 'Parent not found' } } });

    await expect(store.dispatch(actions.fetchIntermediateTasks(parentTaskId))).resolves.toStrictEqual(
      [],
    );
    expect(http.get.mock.calls).toStrictEqual([[parentTasksUrl]]);
    expect(store.getActions()).toStrictEqual([]);
    expect(notifications.error).not.toHaveBeenCalled();
  });

  it.each([
    ['a server error', { response: { status: 500, data: { error: 'Server failed' } } }],
    ['a network error', new Error('Network unavailable')],
    ['a string rejection', 'Request aborted'],
  ])('reports and rethrows %s', async (_, error) => {
    http.get.mockRejectedValueOnce(error);

    await expect(store.dispatch(actions.fetchIntermediateTasks(parentTaskId))).rejects.toBe(error);
    expect(notifications.error.mock.calls).toStrictEqual([['Failed to fetch sub-tasks']]);
    expect(store.getActions()).toStrictEqual([]);
  });

  it('throws a TypeError when the HTTP promise rejects with null', async () => {
    http.get.mockRejectedValueOnce(null);

    await expect(store.dispatch(actions.fetchIntermediateTasks(parentTaskId))).rejects.toThrow(
      TypeError,
    );
    expect(notifications.error).not.toHaveBeenCalled();
    expect(store.getActions()).toStrictEqual([]);
  });

  it('passes a missing parent ID through to the request URL', async () => {
    http.get.mockResolvedValueOnce({ data: [] });

    await expect(store.dispatch(actions.fetchIntermediateTasks())).resolves.toStrictEqual([]);
    expect(http.get.mock.calls).toStrictEqual([[`${apiBase}/educator/tasks/undefined/intermediate`]]);
  });
});

describe.each(saveActions)('$name', ({ method, url, makeThunk, successMessage }) => {
  it('sends the task payload and returns the saved task when no parent ID is provided', async () => {
    const data = { title: 'Read chapter one', expected_hours: 0 };
    http[method].mockResolvedValueOnce({ data: { success: true, task: savedTask } });

    await expect(store.dispatch(makeThunk(data))).resolves.toStrictEqual(savedTask);
    expect(http[method].mock.calls).toStrictEqual([[url, data]]);
    expect(http.get).not.toHaveBeenCalled();
    expect(store.getActions()).toStrictEqual([]);
    expect(notifications.success.mock.calls).toStrictEqual([[successMessage]]);
    expect(notifications.error).not.toHaveBeenCalled();
  });

  it('refetches the parent’s sub-tasks and dispatches the recalculated hours', async () => {
    http[method].mockResolvedValueOnce({ data: { success: true, task: savedTask } });
    http.get.mockResolvedValueOnce({
      data: [
        { expected_hours: 2 },
        { expected_hours: 0.5 },
        { expected_hours: 0 },
        { expected_hours: null },
        {},
      ],
    });

    await expect(store.dispatch(makeThunk(taskData))).resolves.toStrictEqual(savedTask);
    expect(http[method].mock.calls).toStrictEqual([[url, taskData]]);
    expect(http.get.mock.calls).toStrictEqual([[parentTasksUrl]]);
    expect(http[method].mock.invocationCallOrder[0]).toBeLessThan(http.get.mock.invocationCallOrder[0]);
    expect(store.getActions()).toStrictEqual([
      {
        type: UPDATE_STUDENT_TASK,
        taskId: parentTaskId,
        updatedTask: { ...parentTask, suggested_total_hours: 2.5 },
      },
    ]);
    expect(notifications.success.mock.calls).toStrictEqual([[successMessage]]);
    expect(notifications.error).not.toHaveBeenCalled();
  });

  it('skips the Redux update when the parent task is absent from the store', async () => {
    const storeWithoutParent = mockStore({ studentTasks: { taskItems: [unrelatedTask] } });
    http[method].mockResolvedValueOnce({ data: { success: true, task: savedTask } });
    http.get.mockResolvedValueOnce({ data: [{ expected_hours: 2.5 }] });

    await expect(storeWithoutParent.dispatch(makeThunk(taskData))).resolves.toStrictEqual(savedTask);
    expect(http.get.mock.calls).toStrictEqual([[parentTasksUrl]]);
    expect(storeWithoutParent.getActions()).toStrictEqual([]);
    expect(notifications.error).not.toHaveBeenCalled();
  });

  it.each([
    ['a response with success set to false', { success: false, error: 'Validation failed' }],
    ['an empty response body', {}],
  ])('returns %s as-is', async (_, data) => {
    http[method].mockResolvedValueOnce({ data });

    await expect(store.dispatch(makeThunk(taskData))).resolves.toStrictEqual(data);
    expect(http[method].mock.calls).toStrictEqual([[url, taskData]]);
    expect(http.get).not.toHaveBeenCalled();
    expect(store.getActions()).toStrictEqual([]);
    expect(notifications.success).not.toHaveBeenCalled();
    expect(notifications.error).not.toHaveBeenCalled();
  });
});

describe('parent task hours refresh', () => {
  beforeEach(() => {
    http.post.mockResolvedValueOnce({ data: { success: true, task: savedTask } });
  });

  it('sets the parent’s hours to zero when the sub-task list is empty', async () => {
    http.get.mockResolvedValueOnce({ data: [] });

    await expect(store.dispatch(actions.createIntermediateTask(taskData))).resolves.toStrictEqual(
      savedTask,
    );
    expect(store.getActions()).toStrictEqual([
      {
        type: UPDATE_STUDENT_TASK,
        taskId: parentTaskId,
        updatedTask: { ...parentTask, suggested_total_hours: 0 },
      },
    ]);
  });

  it('concatenates numeric strings in expected_hours', async () => {
    http.get.mockResolvedValueOnce({ data: [{ expected_hours: 2 }, { expected_hours: '3' }] });

    await store.dispatch(actions.createIntermediateTask(taskData));

    expect(store.getActions()).toStrictEqual([
      {
        type: UPDATE_STUDENT_TASK,
        taskId: parentTaskId,
        updatedTask: { ...parentTask, suggested_total_hours: '23' },
      },
    ]);
  });

  it('reports refresh errors and still returns the saved sub-task', async () => {
    http.get.mockRejectedValueOnce(new Error('Refresh failed'));

    await expect(store.dispatch(actions.createIntermediateTask(taskData))).resolves.toStrictEqual(
      savedTask,
    );
    expect(store.getActions()).toStrictEqual([]);
    expect(notifications.success.mock.calls).toStrictEqual([['Task created successfully!']]);
    expect(notifications.error.mock.calls).toStrictEqual([
      ['Failed to fetch sub-tasks'],
      ['Failed to update parent task hours'],
    ]);
  });

  it('reports a non-array sub-task response as a refresh error', async () => {
    http.get.mockResolvedValueOnce({ data: { tasks: [savedTask] } });

    await expect(store.dispatch(actions.createIntermediateTask(taskData))).resolves.toStrictEqual(
      savedTask,
    );
    expect(store.getActions()).toStrictEqual([]);
    expect(notifications.error.mock.calls).toStrictEqual([['Failed to update parent task hours']]);
  });
});

describe('deleteIntermediateTask', () => {
  it('returns true and reports success for a successful deletion', async () => {
    http.delete.mockResolvedValueOnce({ data: { success: true } });

    await expect(store.dispatch(actions.deleteIntermediateTask(taskId))).resolves.toBe(true);
    expect(http.delete.mock.calls).toStrictEqual([[taskUrl]]);
    expect(store.getActions()).toStrictEqual([]);
    expect(notifications.success.mock.calls).toStrictEqual([['Task deleted successfully!']]);
    expect(notifications.error).not.toHaveBeenCalled();
  });

  it('returns true without a notification when the response reports failure', async () => {
    http.delete.mockResolvedValueOnce({ data: { success: false, error: 'Task was kept' } });

    await expect(store.dispatch(actions.deleteIntermediateTask(taskId))).resolves.toBe(true);
    expect(http.delete.mock.calls).toStrictEqual([[taskUrl]]);
    expect(store.getActions()).toStrictEqual([]);
    expect(notifications.success).not.toHaveBeenCalled();
    expect(notifications.error).not.toHaveBeenCalled();
  });
});

describe('markIntermediateTaskAsDone', () => {
  it('fetches the existing task, puts a completed copy, and returns the response data', async () => {
    const completedTask = { ...savedTask, status: 'completed' };
    const data = { success: true, task: completedTask };
    http.get.mockResolvedValueOnce({ data: savedTask });
    http.put.mockResolvedValueOnce({ data });

    const result = store.dispatch(actions.markIntermediateTaskAsDone(taskId, parentTaskId));
    await expect(result).resolves.toStrictEqual(data);
    expect(http.get.mock.calls).toStrictEqual([[taskUrl]]);
    expect(http.put.mock.calls).toStrictEqual([[taskUrl, completedTask]]);
    expect(http.get.mock.invocationCallOrder[0]).toBeLessThan(http.put.mock.invocationCallOrder[0]);
    expect(store.getActions()).toStrictEqual([]);
    expect(notifications.success.mock.calls).toStrictEqual([['Sub-task marked as done']]);
    expect(notifications.error).not.toHaveBeenCalled();
  });

  it('reports success even when the PUT response reports failure', async () => {
    const data = { success: false, error: 'Already graded' };
    http.get.mockResolvedValueOnce({ data: savedTask });
    http.put.mockResolvedValueOnce({ data });

    await expect(store.dispatch(actions.markIntermediateTaskAsDone(taskId))).resolves.toStrictEqual(
      data,
    );
    expect(notifications.success.mock.calls).toStrictEqual([['Sub-task marked as done']]);
    expect(notifications.error).not.toHaveBeenCalled();
    expect(store.getActions()).toStrictEqual([]);
  });

  it('rethrows a failed GET and skips the update', async () => {
    const error = { response: { status: 404, data: { error: 'Sub-task not found' } } };
    http.get.mockRejectedValueOnce(error);

    await expect(store.dispatch(actions.markIntermediateTaskAsDone(taskId))).rejects.toBe(error);
    expect(http.get.mock.calls).toStrictEqual([[taskUrl]]);
    expect(http.put).not.toHaveBeenCalled();
    expect(notifications.success).not.toHaveBeenCalled();
    expect(notifications.error.mock.calls).toStrictEqual([['Error: Sub-task not found']]);
    expect(store.getActions()).toStrictEqual([]);
  });
});

describe.each([
  ...saveActions,
  {
    name: 'deleteIntermediateTask',
    method: 'delete',
    makeThunk: () => actions.deleteIntermediateTask(taskId),
    fallbackError: 'Failed to delete sub-task',
  },
  {
    name: 'markIntermediateTaskAsDone',
    method: 'put',
    fetchCurrentTask: true,
    makeThunk: () => actions.markIntermediateTaskAsDone(taskId),
    fallbackError: 'Failed to mark sub-task as done',
  },
])('$name request errors', ({ method, fetchCurrentTask, makeThunk, fallbackError }) => {
  it.each([
    [
      'the server’s error message',
      { response: { status: 422, data: { error: 'Invalid hours' } }, message: 'Request failed' },
      'Invalid hours',
    ],
    [
      'the error message when response.data is missing',
      { response: { status: 503 }, message: 'Service unavailable' },
      'Service unavailable',
    ],
    ['the network error message', new Error('Network unavailable'), 'Network unavailable'],
    ['the default message for a string rejection', 'Request aborted', fallbackError],
  ])('reports %s and rethrows the original rejection', async (_, error, expectedMessage) => {
    if (fetchCurrentTask) {
      http.get.mockResolvedValueOnce({ data: savedTask });
    }
    http[method].mockRejectedValueOnce(error);

    await expect(store.dispatch(makeThunk(taskData))).rejects.toBe(error);
    expect(store.getActions()).toStrictEqual([]);
    expect(notifications.success).not.toHaveBeenCalled();
    expect(notifications.error.mock.calls).toStrictEqual([[`Error: ${expectedMessage}`]]);
  });
});

describe('demo tasks', () => {
  it('returns no sub-tasks without contacting the backend', async () => {
    await expect(store.dispatch(actions.fetchIntermediateTasks(1))).resolves.toStrictEqual([]);
    expect(http.get).not.toHaveBeenCalled();
    expect(notifications.error).not.toHaveBeenCalled();
  });

  it('rejects creation without contacting the backend', async () => {
    await expect(
      store.dispatch(actions.createIntermediateTask({ title: 'Test', parentTaskId: 1 })),
    ).rejects.toThrow(actions.DEMO_TASK_MESSAGE);
    expect(http.post).not.toHaveBeenCalled();
    expect(notifications.error.mock.calls).toStrictEqual([[`Error: ${actions.DEMO_TASK_MESSAGE}`]]);
  });
});

describe.each(saveActions)('$name with the saved task as the response', testCase => {
  it('reports success and returns the task', async () => {
    http[testCase.method].mockResolvedValueOnce({ data: savedTask });

    await expect(store.dispatch(testCase.makeThunk(taskData))).resolves.toStrictEqual(savedTask);
    expect(notifications.success.mock.calls).toStrictEqual([[testCase.successMessage]]);
    expect(http.get).not.toHaveBeenCalled();
  });
});
