import React from 'react';
import { Provider } from 'react-redux';
import { createStore, applyMiddleware } from 'redux';
import thunk from 'redux-thunk';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import httpService from '../../../../services/httpService';
import { ENDPOINTS } from '../../../../utils/URL';
import IntermediateTaskList from '../IntermediateTaskList';

vi.mock('../../../../services/httpService', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock('react-toastify', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));
// Parent tasks come from the store, so these tests do not depend on how they are fetched
const { fetchStudentTasks } = vi.hoisted(() => ({
  fetchStudentTasks: vi.fn(() => ({ type: 'TEST_FETCH_STUDENT_TASKS' })),
}));
vi.mock('~/actions/studentTasks', () => ({ fetchStudentTasks, updateStudentTask: vi.fn() }));

const parentId = '507f1f77bcf86cd799439011';
const realTask = { id: parentId, course_name: 'History', status: 'assigned' };
const demoTask = { id: 1, course_name: 'Mathematics', status: 'assigned' };
const subTasksUrl = ENDPOINTS.INTERMEDIATE_TASKS_BY_PARENT(parentId);
const savedSubTask = { _id: '507f1f77bcf86cd799439099', title: 'Read chapter', status: 'pending' };

const mount = (studentTasks, role = 'Administrator') =>
  render(
    <Provider
      store={createStore(
        () => ({
          auth: { user: { role } },
          theme: { darkMode: false },
          studentTasks: { taskItems: [], fetching: false, error: 'none', ...studentTasks },
        }),
        applyMiddleware(thunk),
      )}
    >
      <IntermediateTaskList />
    </Provider>,
  );
const expand = () => fireEvent.click(screen.getByRole('button', { name: 'Expand' }));

beforeEach(() => {
  Object.values(httpService).forEach(mock => mock.mockReset());
  fetchStudentTasks.mockClear();
});

it('does not send requests for demo tasks', () => {
  mount({ taskItems: [demoTask] });
  expect(screen.getByRole('button', { name: 'Add Intermediate Task' })).toBeDisabled();
  expand();
  expect(screen.getByText(/This is a demo task/)).toBeInTheDocument();
  expect(screen.queryByText(/No sub-tasks found/)).not.toBeInTheDocument();
  expect(httpService.get).not.toHaveBeenCalled();
});

it('shows an error instead of an empty list when sub-tasks fail to load, then retries', async () => {
  httpService.get
    .mockRejectedValueOnce({ response: { status: 500 } })
    .mockResolvedValueOnce({ data: [savedSubTask] });
  mount({ taskItems: [realTask] });
  expand();
  expect(await screen.findByText(/Unable to load sub-tasks/)).toBeInTheDocument();
  expect(screen.queryByText(/No sub-tasks found/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('Read chapter')).toBeInTheDocument();
  expect(httpService.get.mock.calls).toEqual([[subTasksUrl], [subTasksUrl]]);
});

it('still shows the empty message when a real task has no sub-tasks', async () => {
  httpService.get.mockResolvedValue({ data: [] });
  mount({ taskItems: [realTask] });
  expand();
  expect(await screen.findByText(/No sub-tasks found/)).toBeInTheDocument();
});

it('shows an error with a retry when the task list fails to load', () => {
  mount({ error: 'Network Error' });
  expect(screen.getByText(/Unable to load tasks/)).toBeInTheDocument();
  expect(screen.queryByText(/No tasks found/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(fetchStudentTasks).toHaveBeenCalledTimes(2);
});

it('creates a sub-task with the real parent ID and closes the form if the refresh fails', async () => {
  httpService.post.mockResolvedValue({ data: savedSubTask });
  httpService.get.mockRejectedValue({ response: { status: 500 } });
  mount({ taskItems: [realTask] });
  fireEvent.click(screen.getByRole('button', { name: 'Add Intermediate Task' }));
  fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'Read chapter' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create Task' }));
  await waitFor(() => expect(httpService.get).toHaveBeenCalledWith(subTasksUrl));
  expect(httpService.post).toHaveBeenCalledWith(
    ENDPOINTS.INTERMEDIATE_TASKS(),
    expect.objectContaining({ title: 'Read chapter', parentTaskId: parentId }),
  );
  await waitFor(() => expect(screen.queryByLabelText('Title *')).not.toBeInTheDocument());
});
