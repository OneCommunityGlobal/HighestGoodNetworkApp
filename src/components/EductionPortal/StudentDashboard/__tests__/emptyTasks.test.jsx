import React from 'react';
import { Provider } from 'react-redux';
import { createStore, applyMiddleware } from 'redux';
import thunk from 'redux-thunk';
import { render, screen, fireEvent, act } from '@testing-library/react';
import httpService from '../../../../services/httpService';
import { ENDPOINTS } from '../../../../utils/URL';
import { studentTasksReducer } from '../../../../reducers/studentTasksReducer';
import { fetchStudentTasks, logStudentTaskHours } from '../../../../actions/studentTasks';
import StudentDashboard from '../StudentDashboard';

vi.mock('../../../../services/httpService', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('react-toastify', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('../NavigationBar', () => ({ default: () => null }));

const assignedResponse = {
  data: {
    tasks: {
      Mathematics: {
        subject: { name: 'Mathematics' },
        colorLevels: {
          blue: {
            activityGroups: {
              reading: {
                tasks: [
                  {
                    _id: '507f1f77bcf86cd799439011',
                    name: 'Read the assigned chapter',
                    type: 'read',
                    status: 'assigned',
                    loggedHours: 2,
                    suggestedTotalHours: 3,
                  },
                ],
              },
            },
          },
        },
      },
    },
  },
};

/** Render the dashboard with its real task actions and reducer. */
const mountDashboard = (darkMode = false) => {
  const store = createStore(
    (state, action) => ({
      auth: { user: { userid: 'student-id' } },
      theme: { darkMode },
      studentTasks: studentTasksReducer(state?.studentTasks, action),
    }),
    applyMiddleware(thunk),
  );
  render(
    <Provider store={store}>
      <StudentDashboard />
    </Provider>,
  );
  return store;
};

beforeEach(() => vi.resetAllMocks());

it.each([false, true])(
  'shows no assignments without intermediate requests (dark mode: %s)',
  async darkMode => {
    httpService.get.mockResolvedValue({ data: { tasks: {} } });
    mountDashboard(darkMode);

    expect(await screen.findByText('No tasks assigned yet')).toBeInTheDocument();
    expect(httpService.get.mock.calls).toEqual([[ENDPOINTS.STUDENT_TASKS()]]);
    expect(screen.queryByText('No active tasks right now.')).not.toBeInTheDocument();
  },
);

it('preserves errors and retries without displaying sample tasks', async () => {
  httpService.get.mockRejectedValueOnce(new Error('Network unavailable'));
  httpService.get.mockResolvedValue({ data: { tasks: {} } });
  mountDashboard();

  expect(await screen.findByText('Network unavailable')).toBeInTheDocument();
  expect(screen.queryByText('No tasks assigned yet')).not.toBeInTheDocument();
  expect(httpService.get.mock.calls).toEqual([[ENDPOINTS.STUDENT_TASKS()]]);

  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('No tasks assigned yet')).toBeInTheDocument();
  expect(httpService.get.mock.calls).toEqual([
    [ENDPOINTS.STUDENT_TASKS()],
    [ENDPOINTS.STUDENT_TASKS()],
  ]);
});

it('displays real assignments and preserves tab-specific empty messages', async () => {
  httpService.get.mockResolvedValueOnce(assignedResponse).mockResolvedValue({ data: [] });
  mountDashboard();

  expect(await screen.findByText('Read the assigned chapter')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: /Pending Review/ }));
  expect(screen.getByText('No tasks pending review.')).toBeInTheDocument();
  expect(screen.queryByText('No tasks assigned yet')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: /Completed/ }));
  expect(screen.getByText('No completed tasks yet.')).toBeInTheDocument();
});

it('resets summaries when assignments become empty without requesting intermediate tasks again', async () => {
  httpService.get.mockResolvedValueOnce(assignedResponse).mockResolvedValue({ data: [] });
  const store = mountDashboard();
  expect(await screen.findByText('Read the assigned chapter')).toBeInTheDocument();
  expect(screen.getByText('2h 0min')).toBeInTheDocument();
  expect(screen.getByText('0h 0min')).toBeInTheDocument();
  expect(screen.getByText('1', { selector: 'div' })).toBeInTheDocument();

  httpService.get.mockClear();
  httpService.get.mockResolvedValue({ data: { tasks: {} } });
  await act(async () => store.dispatch(fetchStudentTasks()));

  expect(screen.getByText('No tasks assigned yet')).toBeInTheDocument();
  expect(screen.getAllByText('0h 0min')).toHaveLength(2);
  expect(screen.getByText('0', { selector: 'div' })).toBeInTheDocument();
  expect(screen.getByText('0 log entries')).toBeInTheDocument();
  expect(httpService.get.mock.calls).toEqual([[ENDPOINTS.STUDENT_TASKS()]]);
});

it('updates weekly entries immediately after logging while preserving cumulative hours', async () => {
  httpService.get.mockResolvedValue(assignedResponse);
  const store = mountDashboard();
  expect(await screen.findByText('Read the assigned chapter')).toBeInTheDocument();

  expect(screen.getByText('2h 0min')).toBeInTheDocument();
  expect(screen.getByText('0h 0min')).toBeInTheDocument();
  expect(screen.getByText('0 log entries')).toBeInTheDocument();

  httpService.post.mockResolvedValue({
    data: {
      loggedHours: 2.5,
      suggestedTotalHours: 3,
      status: 'in_progress',
      canMarkDone: false,
      timeLogEntries: [{ hours: 0.5, loggedAt: new Date().toISOString() }],
    },
  });
  await act(async () => {
    await store.dispatch(logStudentTaskHours('507f1f77bcf86cd799439011', 0.5));
  });

  expect(screen.getByText('2h 30min')).toBeInTheDocument();
  expect(screen.getByText('0h 30min')).toBeInTheDocument();
  expect(screen.getByText('1 log entries')).toBeInTheDocument();
  expect(
    httpService.get.mock.calls.filter(([url]) => url === ENDPOINTS.STUDENT_TASKS()),
  ).toHaveLength(1);
});
