import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { MemoryRouter } from 'react-router-dom';
import TasksHistory from '../TasksHistory';

vi.mock('axios');

const mockStore = configureMockStore([]);

const task = (overrides = {}) => ({
  _id: 'task-1',
  num: '3.6',
  taskName: 'Blue Sky Social Posting',
  priority: 'Primary',
  resources: [{ userID: 'u1', name: 'Shreya', completedTask: true }],
  isAssigned: true,
  status: 'Started',
  hoursBest: 0,
  hoursWorst: 0,
  hoursMost: 0,
  estimatedHours: 60,
  hoursLogged: 54.92,
  startedDatetime: '2026-08-28T12:00:00.000Z',
  links: ['https://example.com/doc'],
  whyInfo: 'Grow the audience',
  ...overrides,
});

const history = [
  {
    action: 'Resolved',
    actionAt: '2026-12-14T16:00:00.000Z',
    actionBy: { userId: 'admin', name: 'Admin User' },
    member: { userId: 'u1', name: 'Shreya' },
    task: task(),
  },
  {
    action: 'Deleted',
    actionAt: '2026-12-16T12:00:00.000Z',
    actionBy: { userId: 'admin', name: 'Admin User' },
    member: { userId: 'u2', name: 'Bob' },
    task: task({ _id: 'task-2', num: '4', taskName: 'Fix login' }),
  },
  {
    action: 'Resolved',
    actionAt: '2026-11-01T16:00:00.000Z',
    actionBy: null,
    member: { userId: 'u3', name: 'Carol' },
    task: { _id: 'task-3' },
  },
];

const renderPage = (path = '/taskshistory') =>
  render(
    <Provider store={mockStore({ theme: { darkMode: false } })}>
      <MemoryRouter initialEntries={[path]}>
        <TasksHistory />
      </MemoryRouter>
    </Provider>,
  );

const bodyRows = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(2);

describe('TasksHistory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockResolvedValue({ data: { history } });
  });

  it('shows resolved and deleted tasks, newest first, with when and who next to the task name', async () => {
    renderPage();

    await screen.findByText('Fix login');

    const headers = screen.getAllByRole('columnheader').map(th => th.textContent);
    expect(headers.slice(0, 4)).toEqual([
      '#',
      'Task Name',
      'Resolved / Deleted On ▼',
      'Resolved / Deleted By',
    ]);

    const rows = bodyRows();
    expect(within(rows[0]).getByText('Fix login')).toBeInTheDocument();
    expect(within(rows[0]).getByText('Deleted')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Blue Sky Social Posting')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Admin User')).toBeInTheDocument();
    expect(within(rows[2]).getByText('Not recorded')).toBeInTheDocument();
    expect(within(rows[2]).getByText('Task no longer exists')).toBeInTheDocument();
    expect(screen.getByText('3 of 3 entries · 2 resolved · 1 deleted')).toBeInTheDocument();
  });

  it('filters by any column', async () => {
    renderPage();
    await screen.findByText('Fix login');

    fireEvent.change(screen.getByLabelText('Filter by Action'), { target: { value: 'deleted' } });
    expect(bodyRows()).toHaveLength(1);
    expect(screen.getByText('Fix login')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filter by Action'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Filter by Hours-Logged'), {
      target: { value: '54.92' },
    });
    expect(bodyRows()).toHaveLength(2);
    expect(screen.queryByText('Not recorded')).not.toBeInTheDocument();
  });

  it('sorts by a column when its header is clicked', async () => {
    renderPage();
    await screen.findByText('Fix login');

    fireEvent.click(screen.getByRole('button', { name: /Resolved \/ Deleted On/ }));

    expect(within(bodyRows()[0]).getByText('Carol')).toBeInTheDocument();
  });

  it('shows the task details (why / intent / end state) on demand', async () => {
    renderPage();
    await screen.findByText('Fix login');

    fireEvent.click(
      screen.getByRole('button', { name: 'Show details for Blue Sky Social Posting' }),
    );

    expect(screen.getByText('Grow the audience')).toBeInTheDocument();
  });

  it('loads only the period passed from the Total Org Summary', async () => {
    renderPage('/taskshistory?startDate=2026-12-13&endDate=2026-12-19');

    await waitFor(() => expect(axios.get).toHaveBeenCalled());
    expect(axios.get.mock.calls[0][0]).toContain(
      '/tasks/history?startDate=2026-12-13&endDate=2026-12-19',
    );
    expect(await screen.findByText(/Show all dates/)).toBeInTheDocument();
  });

  it('shows an error when the history cannot be loaded', async () => {
    axios.get.mockRejectedValue({ response: { data: { error: 'Server down' } } });
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Server down');
  });
});
