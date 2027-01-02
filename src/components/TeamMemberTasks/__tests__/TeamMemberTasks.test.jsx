import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import thunk from 'redux-thunk';
import configureMockStore from 'redux-mock-store';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import { rolesMock } from '../../../__tests__/mockStates';
import TeamMemberTasks from '../TeamMemberTasks';

const mockStore = configureMockStore([thunk]);

const auth = {
  user: {
    permissions: {
      frontPermissions: [],
      backPermissions: [],
    },
    role: 'Manager',
    userid: 'user123',
  },
};

const teamMemberTasks = {
  isLoading: false,
  usersWithTasks: [
    {
      name: 'bb',
      personId: 'user123',
      tasks: [
        {
          deadlineCount: 1,
          dueDatetime: '2023-12-08T08:00:00.000Z',
          estimatedHours: 20,
          hoursBest: 20,
          hoursLogged: 17.55,
          hoursMost: 20,
          hoursWorst: 20,
          isAssigned: true,
          num: '1',
          projectId: 'project1234',
          resources: [],
          status: 'Started',
          taskName: 'Task 1',
          taskNotifications: [],
          wbsId: 'wbs1234',
          __v: 0,
          _id: 'task11234',
        },
      ],
      teams: [{ teamName: 'mockTeamName', _id: 'team123' }],
    },
    {
      name: 'aa',
      personId: 'user456',
      tasks: [],
      teams: [{ teamName: 'mockTeamName', _id: 'team123' }],
    },
  ],
  usersWithTimeEntries: [
    {
      personId: 'user123',
      _id: 'entry123',
      userProfile: [],
      dateOfWork: '2024-07-20T08:00:00.000Z',
    },
  ],
};
const userProfile = {
  _id: 'user123',
  role: 'Manager',
  startDate: '2023-12-08T08:00:00.000Z',
  teams: [{ teamName: 'mockTeamName', _id: 'team123' }],
};
const timeOffRequests = { onTimeOff: false, goingOnTimeOff: false };

const theme = { darkMode: false };

const store = mockStore({
  auth,
  teamMemberTasks,
  userProfile,
  theme,
  timeOffRequests,
  infoCollections: { loading: false },
  role: rolesMock,
});

vi.mock('axios');

beforeEach(() => {
  axios.get.mockResolvedValue({
    status: 200,
    data: { items: [] },
  });
  axios.post.mockResolvedValue({
    status: 200,
    data: { selections: {} },
  });
});

describe('TeamMemberTasks component', () => {
  it('combines Warning and Threshold and restores all tasks when both are reset', async () => {
    const volunteer = teamMemberTasks.usersWithTasks[0];
    const task = volunteer.tasks[0];
    const adminStore = mockStore({
      ...store.getState(),
      auth: { user: { ...auth.user, role: 'Administrator' } },
      userFollowUp: {
        loaded: true,
        followUps: {
          [volunteer.personId]: [
            {
              taskId: 'extra-time',
              followUpCheck: true,
              markedComplete: true,
              acceptedPercentage: 80,
            },
          ],
        },
      },
      teamMemberTasks: {
        ...teamMemberTasks,
        usersWithTasks: [
          {
            ...volunteer,
            teamCode: 'BACKD',
            tasks: [
              task,
              { ...task, _id: 'low-progress', taskName: 'Low progress', hoursLogged: 1 },
              { ...task, _id: 'extra-time', taskName: 'Extra time', hoursLogged: 19 },
              {
                ...task,
                _id: 'zero-allotted',
                taskName: 'Zero allotted',
                hoursLogged: 2,
                estimatedHours: 0,
              },
            ],
          },
        ],
      },
    });
    render(
      <Provider store={adminStore}>
        <MemoryRouter>
          <TeamMemberTasks />
        </MemoryRouter>
      </Provider>,
    );

    await screen.findByTestId('Low progress');
    const warning = screen.getByRole('button', { name: 'Red Box Only' });
    const threshold = screen.getByRole('button', { name: '90%' });
    fireEvent.click(warning);
    expect(screen.queryByTestId('Low progress')).not.toBeInTheDocument();
    expect(screen.getByTestId('Zero allotted')).toBeInTheDocument();
    fireEvent.click(threshold);
    expect(screen.getByText('No tasks match the selected filters.')).toBeInTheDocument();
    expect(screen.queryByTestId('Zero allotted')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Warning', exact: true }));
    expect(screen.getByTestId('Extra time')).toBeInTheDocument();
    expect(screen.queryByTestId(task.taskName)).not.toBeInTheDocument();
    fireEvent.click(warning);
    fireEvent.click(threshold);
    expect(screen.getByText('Team code: BACKD')).toBeInTheDocument();
    expect(screen.queryByTestId('Low progress')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'All', exact: true }));
    expect(screen.getByTestId('Low progress')).toBeInTheDocument();
  });

  it('renders without crashing', () => {
    axios.get.mockResolvedValue({
      status: 200,
      data: '',
    });
    axios.post.mockResolvedValue({ status: 200, data: { selections: {} } });
    render(
      <Provider store={store}>
        <MemoryRouter>
          <TeamMemberTasks />
        </MemoryRouter>
      </Provider>,
    );
  });
  it('check if Team Member Tasks header is displaying as expected', () => {
    axios.get.mockResolvedValue({
      status: 200,
      data: '',
    });
    render(
      <Provider store={store}>
        <MemoryRouter>
          <TeamMemberTasks />
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.getByText('Team Member Tasks')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Threshold' })).not.toBeInTheDocument();
  });
  it('cycles the header button through Expand All, Truncate All and Hide All', async () => {
    const manyTasks = Array.from({ length: 7 }, (_, index) => ({
      ...teamMemberTasks.usersWithTasks[0].tasks[0],
      _id: `many-task-${index}`,
      num: `${index + 1}`,
      taskName: `Many Task ${index + 1}`,
    }));
    const expandedStore = mockStore({
      auth,
      teamMemberTasks: {
        ...teamMemberTasks,
        usersWithTasks: [
          {
            ...teamMemberTasks.usersWithTasks[0],
            tasks: manyTasks,
          },
        ],
      },
      userProfile,
      theme,
      timeOffRequests,
      infoCollections: { loading: false },
      role: rolesMock,
    });

    render(
      <Provider store={expandedStore}>
        <MemoryRouter>
          <TeamMemberTasks />
        </MemoryRouter>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('Many Task 1')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('Many Task 7')).not.toBeInTheDocument();

    // one header button cycles Expand All -> Truncate All -> Hide All -> Expand All
    const cycle = () =>
      fireEvent.click(screen.getByRole('button', { name: /^(Expand|Truncate|Hide) All$/ }));
    expect(screen.getByRole('button', { name: 'Expand All' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Hide Tasks|Show All Tasks/ })).toBeNull();

    cycle();
    await screen.findByTestId('Many Task 7');
    expect(screen.getByRole('button', { name: 'Truncate All' })).toBeInTheDocument();

    cycle();
    await waitFor(() => expect(screen.queryByTestId('Many Task 7')).not.toBeInTheDocument());
    expect(screen.getByTestId('Many Task 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hide All' })).toBeInTheDocument();

    cycle();
    await waitFor(() => expect(screen.queryByTestId('Many Task 1')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Expand All' })).toBeInTheDocument();

    cycle();
    await screen.findByTestId('Many Task 7');
    expect(screen.getByRole('button', { name: 'Truncate All' })).toBeInTheDocument();
  });
  it('check if Team Member header is displaying as expected', () => {
    axios.get.mockResolvedValue({
      status: 200,
      data: '',
    });
    render(
      <Provider store={store}>
        <MemoryRouter>
          <TeamMemberTasks />
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.getByText('Team Member')).toBeInTheDocument();
  });
  it('check if Weekly Committed Hours header is displaying as expected', () => {
    axios.get.mockResolvedValue({
      status: 200,
      data: '',
    });
    render(
      <Provider store={store}>
        <MemoryRouter>
          <TeamMemberTasks />
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.getByText('Weekly Committed Hours')).toBeInTheDocument();
  });
  it('check if Total Hours Completed this Week header is displaying as expected', () => {
    axios.get.mockResolvedValue({
      status: 200,
      data: '',
    });
    render(
      <Provider store={store}>
        <MemoryRouter>
          <TeamMemberTasks />
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.getByText('Total Hours Completed this Week')).toBeInTheDocument();
  });
  it('check if Total Remaining Hours header is displaying as expected', () => {
    axios.get.mockResolvedValue({
      status: 200,
      data: '',
    });
    render(
      <Provider store={store}>
        <MemoryRouter>
          <TeamMemberTasks />
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.getByText('Total Remaining Hours')).toBeInTheDocument();
  });
  it('check if Task(s) header is displaying as expected', () => {
    axios.get.mockResolvedValue({
      status: 200,
      data: '',
    });
    render(
      <Provider store={store}>
        <MemoryRouter>
          <TeamMemberTasks />
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.getByText('Task(s)')).toBeInTheDocument();
  });
  it('gives the header table the shared column widths used by every member row', () => {
    axios.get.mockResolvedValue({
      status: 200,
      data: '',
    });
    render(
      <Provider store={store}>
        <MemoryRouter>
          <TeamMemberTasks />
        </MemoryRouter>
      </Provider>,
    );
    const widths = screen.getAllByTestId('task-table-col').map(col => col.style.width);
    expect(widths).toEqual(['11.67%', '11.67%', '11.66%', '21.67%', '21.67%', '21.66%']);
  });
  it('check if Progress header is displaying as expected', () => {
    axios.get.mockResolvedValue({
      status: 200,
      data: '',
    });
    render(
      <Provider store={store}>
        <MemoryRouter>
          <TeamMemberTasks />
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.getByText('Progress')).toBeInTheDocument();
  });
  it('check if the skeleton loading html elements are shown when isLoading is true', () => {
    axios.get.mockResolvedValue({
      status: 200,
      data: '',
    });
    const newTeamMemberTasks = { isLoading: true, usersWithTasks: [], usersWithTimeEntries: [] };
    const testStore = mockStore({
      auth,
      teamMemberTasks: newTeamMemberTasks,
      userProfile,
      theme,
      timeOffRequests,
      infoCollections: { loading: false },
      role: rolesMock,
    });
    const { container } = render(
      <Provider store={testStore}>
        <MemoryRouter>
          <TeamMemberTasks />
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getAllByTestId('team-member-tasks-row')).not.toHaveLength(0);
  });
  it('check if the skeleton loading html elements are not shown when isLoading is false', async () => {
    axios.get.mockResolvedValue({
      status: 200,
      data: '',
    });

    const { container } = render(
      <Provider store={store}>
        <MemoryRouter>
          <TeamMemberTasks />
        </MemoryRouter>
      </Provider>,
    );
    await waitFor(() => {
      expect(screen.queryAllByTestId('team-member-tasks-row')).toHaveLength(0);
    });
  });
  it('check if class names does not include color when dark mode is false', () => {
    axios.get.mockResolvedValue({
      status: 200,
      data: '',
    });

    const { container } = render(
      <Provider store={store}>
        <MemoryRouter>
          <TeamMemberTasks />
        </MemoryRouter>
      </Provider>,
    );

    const timeOffButton = screen.getByTestId('show-time-off-btn');
    expect(timeOffButton).toBeInTheDocument();

    expect(screen.getByTestId('team-member-tasks-container')).toBeInTheDocument();

    fireEvent.click(timeOffButton);

    expect(screen.getByTitle('Timelogs submitted in the past 1 days')).toBeInTheDocument();

    expect(screen.getByTitle('Timelogs submitted in the past 2 days')).toBeInTheDocument();

    expect(screen.getByTitle('Timelogs submitted in the past 3 days')).toBeInTheDocument();

    expect(screen.getByTitle('Timelogs submitted in the past 4 days')).toBeInTheDocument();

    expect(screen.getByTitle('Timelogs submitted in the past 7 days')).toBeInTheDocument();
  });
  it('check if class names does include color when dark mode is true', () => {
    axios.get.mockResolvedValue({
      status: 200,
      data: '',
    });

    const darkTheme = { darkMode: true };

    const testStore = mockStore({
      auth,
      teamMemberTasks,
      userProfile,
      theme: darkTheme,
      timeOffRequests,
      infoCollections: { loading: false },
      role: rolesMock,
    });

    const { container } = render(
      <Provider store={testStore}>
        <MemoryRouter>
          <TeamMemberTasks />
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByTestId('team-member-tasks-subtable')).toBeInTheDocument();

    expect(screen.getByTestId('team-member-tasks-container')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('show-time-off-btn'));

    expect(screen.getByTitle('Timelogs submitted in the past 1 days')).toBeInTheDocument();

    expect(screen.getByTitle('Timelogs submitted in the past 2 days')).toBeInTheDocument();

    expect(screen.getByTitle('Timelogs submitted in the past 3 days')).toBeInTheDocument();

    expect(screen.getByTitle('Timelogs submitted in the past 4 days')).toBeInTheDocument();

    expect(screen.getByTitle('Timelogs submitted in the past 7 days')).toBeInTheDocument();
  });
  it('check if show time off button works as expected', () => {
    axios.get.mockResolvedValue({
      status: 200,
      data: '',
    });
    const { container } = render(
      <Provider store={store}>
        <MemoryRouter>
          <TeamMemberTasks />
        </MemoryRouter>
      </Provider>,
    );
    const buttonElement = screen.getByTestId('show-time-off-btn');

    expect(screen.getByTestId('time-off-calendar-icon')).toBeInTheDocument();
    expect(screen.getByTestId('show-time-off-icon')).toBeInTheDocument();

    fireEvent.click(buttonElement);

    expect(screen.getByTestId('time-off-calendar-icon')).toBeInTheDocument();
    expect(screen.getByTestId('show-time-off-icon')).toBeInTheDocument();
  });
  it('check if days button works as expected', () => {
    axios.get.mockResolvedValue({ status: 200, data: '' });
    render(
      <Provider store={store}>
        <MemoryRouter>
          <TeamMemberTasks />
        </MemoryRouter>
      </Provider>,
    );

    // Select the 1-day button by role and accessible name
    const daysButton = screen.getByRole('button', { name: /^1\s*day$/i });
    // Initial style
    expect(daysButton).toBeInTheDocument();
    const buttonColor = window.getComputedStyle(daysButton).color;
    const buttonBgColor = window.getComputedStyle(daysButton).backgroundColor;
    expect(['rgb(34, 139, 34)', 'forestgreen', 'green']).toContain(buttonColor);
    expect(['rgb(255, 255, 255)', 'white']).toContain(buttonBgColor);
    expect(daysButton).toHaveStyle('border: 1px solid #228b22');

    // Click to activate
    fireEvent.click(daysButton);

    // After click, the same button updates styles
    const buttonColorAfter = window.getComputedStyle(daysButton).color;
    expect(['rgb(255, 255, 255)', 'white']).toContain(buttonColorAfter);
    expect(daysButton).toHaveStyle('background-color: rgb(34, 139, 34)');
    expect(daysButton).toHaveStyle('border: 1px solid #228b22');
  });
  it('check if TeamMemberTask without time entries gets displayed when isTimeFilterActive is set to False', () => {
    axios.get.mockResolvedValue({
      status: 200,
      data: '',
    });
    const { container } = render(
      <Provider store={store}>
        <MemoryRouter>
          <TeamMemberTasks />
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.queryByTestId('table-row')).not.toBeInTheDocument();
  });
});
