import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import TeamMemberTask from '~/components/TeamMemberTasks/TeamMemberTask';
import { authMock, rolesMock, userProfileMock, themeMock } from '../../../__tests__/mockStates.js';
import thunk from 'redux-thunk';
import configureMockStore from 'redux-mock-store';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';

// sample props used for testing purpose. You can change the props according to your test.
// currently used admin props to conduct the test

const props = {
  name: 'Dev Admin',
  personId: '5edf141c78f1380017b829a6',
  role: 'Administrator',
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
  totaltangibletime_hrs: 10.5,
  totaltime_hrs: 0,
  weeklycommittedHours: 10,
};

const mockStore = configureMockStore([thunk]);

const store = mockStore({
  auth: authMock,
  userProfile: userProfileMock,
  role: rolesMock.role,
  theme: themeMock,
});

const handleOpenTaskNotificationModal = vi.fn();
const handleMarkAsDoneModal = vi.fn();
const handleRemoveFromTaskModal = vi.fn();
const handleTaskModalOption = vi.fn();
const updateTaskStatus = vi.fn();

const renderComponent = (mockProps, currentStore = store) => {
  return render(
    <Provider store={currentStore}>
      <MemoryRouter>
        <table>
          <tbody>
            <TeamMemberTask
              user={mockProps}
              handleMarkAsDoneModal={handleMarkAsDoneModal}
              handleRemoveFromTaskModal={handleRemoveFromTaskModal}
              handleOpenTaskNotificationModal={handleOpenTaskNotificationModal}
              handleTaskModalOption={handleTaskModalOption}
              userRole={mockProps.role}
              userId={mockProps.personId}
              updateTaskStatus={updateTaskStatus}
            />
          </tbody>
        </table>
      </MemoryRouter>
    </Provider>,
  );
};

describe('Team Member Task Component', () => {
  it('lays out the row with the same column widths as the header table', () => {
    // The header and each member row are separate tables. Without the same colgroup,
    // the row split its columns 1/6, 2/6, 3/6 and the Task(s), Progress and Status
    // cells drifted right of their headers.
    renderComponent(props);
    const widths = screen.getAllByTestId('task-table-col').map(col => col.style.width);
    expect(widths).toEqual(['11.67%', '11.67%', '11.66%', '21.67%', '21.67%', '21.66%']);
  });
  it('renders all active tasks when Show All Tasks is enabled and truncates them again when disabled', () => {
    const manyTasks = Array.from({ length: 7 }, (_, index) => ({
      ...props.tasks[0],
      _id: `task-${index}`,
      num: `${index + 1}`,
      taskName: `Task ${index + 1}`,
    }));
    const { rerender } = renderComponent({ ...props, tasks: manyTasks });

    expect(screen.queryByTestId('Task 7')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show All (7) Tasks' })).toBeInTheDocument();

    rerender(
      <Provider store={store}>
        <MemoryRouter>
          <table>
            <tbody>
              <TeamMemberTask
                user={{ ...props, tasks: manyTasks }}
                handleMarkAsDoneModal={handleMarkAsDoneModal}
                handleRemoveFromTaskModal={handleRemoveFromTaskModal}
                handleOpenTaskNotificationModal={handleOpenTaskNotificationModal}
                handleTaskModalOption={handleTaskModalOption}
                userRole={props.role}
                userId={props.personId}
                updateTaskStatus={updateTaskStatus}
                showAllTasks
              />
            </tbody>
          </table>
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByTestId('Task 7')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /7 Task 7/ })).toBeInTheDocument();

    rerender(
      <Provider store={store}>
        <MemoryRouter>
          <table>
            <tbody>
              <TeamMemberTask
                user={{ ...props, tasks: manyTasks }}
                handleMarkAsDoneModal={handleMarkAsDoneModal}
                handleRemoveFromTaskModal={handleRemoveFromTaskModal}
                handleOpenTaskNotificationModal={handleOpenTaskNotificationModal}
                handleTaskModalOption={handleTaskModalOption}
                userRole={props.role}
                userId={props.personId}
                updateTaskStatus={updateTaskStatus}
                showAllTasks={false}
              />
            </tbody>
          </table>
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.queryByTestId('Task 7')).not.toBeInTheDocument();
  });
  it('status circle if committed time is fulfilled and red otherwise', () => {
    renderComponent(props);

    // verify if the icon changes to red or green based on whether the user has completed their weekly committed hours

    const icon = screen.getByTestId('icon');
    const iconColor = window.getComputedStyle(icon).color;
    if (props.totaltangibletime_hrs >= props.weeklycommittedHours) {
      expect(['rgb(0, 128, 0)', 'green']).toContain(iconColor);
    } else {
      expect(['rgb(255, 0, 0)', 'red']).toContain(iconColor);
    }
  });
  it('team member name and link should be displayed properly', () => {
    renderComponent(props);

    // verify if team member name and its associated link is working properly

    const linkElement = screen.getAllByText(props.name);
    expect(linkElement[0].textContent).toBe(props.name);

    const href = linkElement[0].getAttribute('href');
    expect(href).toBe(`/userprofile/${props.personId}`);
  });
  it('shows the deadline checkbox but not the count with only the deadline permission', () => {
    const volunteerStore = mockStore({
      auth: {
        ...authMock,
        user: {
          ...authMock.user,
          role: 'Volunteer',
          permissions: {
            frontPermissions: ['viewAndInteractWithTaskDeadlinesBoxes'],
          },
        },
      },
      userProfile: userProfileMock,
      role: rolesMock.role,
      theme: themeMock,
    });

    renderComponent({ ...props, role: 'Volunteer' }, volunteerStore);

    expect(screen.getByRole('checkbox')).toBeInTheDocument();
    expect(screen.queryByTestId('deadline-Task 1')).not.toBeInTheDocument();
  });
  it('shows the count but not the deadline checkbox with only the time-added permission', () => {
    const volunteerStore = mockStore({
      auth: {
        ...authMock,
        user: {
          ...authMock.user,
          role: 'Volunteer',
          permissions: {
            frontPermissions: ['seeNumberOfTimesTimeAdded'],
          },
        },
      },
      userProfile: userProfileMock,
      role: rolesMock.role,
      theme: themeMock,
    });

    renderComponent({ ...props, role: 'Volunteer' }, volunteerStore);

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.getByTestId('deadline-Task 1')).toBeInTheDocument();
  });
  it('weeklycommittedHours, LoggedHours, remainingHours,  showing up beside the task is right', () => {
    renderComponent(props);

    // weeklycommitted Hours, totalTangibleHrs are available in the sample props. Calculated remaining time based on the two values.
    // verify if weeklycommittedHours, totalTangibleHrs, totalHoursRemaining are correct

    const weeklycommittedHours = parseFloat(
      screen.getByText(props.weeklycommittedHours).textContent,
    );

    const totalTangibleHrs = parseFloat(screen.getByText(props.totaltangibletime_hrs).textContent);

    let totalHoursRemaining = 0;

    if (props.tasks) {
      totalHoursRemaining = props.tasks.reduce((total, task) => {
        const hoursLogged = task.hoursLogged || 0;
        const estimatedHours = task.estimatedHours || 0;

        if (task.status !== 'Complete' && task.isAssigned !== 'false') {
          return total + (estimatedHours - hoursLogged);
        }
        return total;
      }, 0);
    }

    const tangibleHrs = props.totaltangibletime_hrs ? props.totaltangibletime_hrs.toFixed(1) : 0;
    const remainHours = totalHoursRemaining ? totalHoursRemaining.toFixed(1) : 0;
    const remainingHrs = parseFloat(screen.getByText(remainHours).textContent);
    expect(weeklycommittedHours).toBe(props.weeklycommittedHours);
    expect(totalTangibleHrs).toBe(parseFloat(tangibleHrs));
    expect(remainingHrs).toBe(parseFloat(remainHours));
  });
  it('task names should be displayed properly and icons associated with each task should function properly', () => {
    // modified the props for testing different permissions for icon display
    // added a second task with taskNotifications to check task name, link associated with task name, deadline count, icons: bell, tick, X mark

    // Note: changed role to volunteer to check which icons display for that role.

    const modifiedProps = { ...props, role: 'Volunteer' };
    const newTaskToAdd = {
      deadlineCount: undefined,
      dueDatetime: '2023-12-30T08:00:00.000Z',
      estimatedHours: 20,
      hoursBest: 20,
      hoursLogged: 12,
      hoursMost: 20,
      hoursWorst: 20,
      isAssigned: true,
      num: '2',
      projectId: 'project5678',
      resources: [{}],
      status: 'Started',
      taskName: 'Task 2',
      taskNotifications: [
        {
          dateCreated: '2023-10-28T21:30:37.640Z',
          isAcknowleged: 0,
          taskId: 'task21234',
          userId: '5edf141c78f1380017b829a6',
          __v: 0,
          _id: 'id1234',
        },
      ],
      wbsId: 'wbs5678',
      __v: 0,
      _id: 'task21234',
    };
    modifiedProps.tasks.push(newTaskToAdd);
    renderComponent(modifiedProps);

    modifiedProps.tasks.forEach(task => {
      // this is for checking task name
      const { taskName } = task;
      const taskElement = screen.getByText(`${task.num} ${taskName}`);
      expect(taskElement.textContent).toContain(`${task.num} ${taskName}`);

      // this is for checking link associated with the name
      const linkElement = screen.getByTestId(taskName);
      const href = linkElement.getAttribute('href');

      if (task.projectId) {
        expect(href).toBe(`/wbs/tasks/${task._id}`);
      } else {
        expect(href).toBe(`/`);
      }

      // check bell icon
      const iconElement = screen.queryByTestId(`task-info-icon-${taskName}`);
      if (iconElement != null) {
        fireEvent.click(iconElement);
        const taskNotificationId = task.taskNotifications.filter(taskNotification => {
          if (taskNotification.userId === props.personId) {
            return taskNotification;
          }
          return null;
        });
        expect(handleOpenTaskNotificationModal).toHaveBeenCalledWith(
          modifiedProps.personId,
          task,
          taskNotificationId,
        );
      } else {
        expect(iconElement).toBeNull();
      }
      // check tick mark
      const tickElement = screen.queryByTestId(`tick-${taskName}`);
      if (tickElement != null) {
        fireEvent.click(tickElement);
        expect(handleMarkAsDoneModal).toHaveBeenCalledWith(props.personId, task);
        expect(handleTaskModalOption).toHaveBeenCalledWith('Checkmark');
      } else {
        expect(tickElement).toBeNull();
      }

      // check X mark
      const XmarkElement = screen.queryByTestId(`Xmark-${task.taskName}`);
      if (XmarkElement != null) {
        fireEvent.click(XmarkElement);
        expect(handleRemoveFromTaskModal).toHaveBeenCalledWith(props.personId, task);
        expect(handleTaskModalOption).toHaveBeenCalledWith('XMark');
      } else {
        expect(XmarkElement).toBeNull();
      }

      // check deadline count
      const deadlineElement = screen.queryByTestId(`deadline-${task.taskName}`);
      if (deadlineElement != null) {
        if (task.deadlineCount === undefined) {
          expect(parseInt(deadlineElement.textContent, 10)).toBe(0);
        } else {
          expect(parseInt(deadlineElement.textContent, 10)).toBe(task.deadlineCount);
        }
      } else {
        expect(deadlineElement).toBeNull();
      }
    });
  });
  it('progress bar should show the right time for each task', () => {
    // verify the logged time and estimated time for each task

    const modifiedProps = { ...props };
    const newTaskToAdd = {
      deadlineCount: undefined,
      dueDatetime: '2023-12-30T08:00:00.000Z',
      estimatedHours: 20,
      hoursBest: 20,
      hoursLogged: 12,
      hoursMost: 20,
      hoursWorst: 20,
      isAssigned: true,
      num: '2',
      projectId: 'project5678',
      resources: [{}],
      status: 'Started',
      taskName: 'Task 2',
      taskNotifications: [
        {
          dateCreated: '2023-10-28T21:30:37.640Z',
          isAcknowleged: 0,
          taskId: 'task21234',
          userId: '5edf141c78f1380017b829a6',
          __v: 0,
          _id: 'id1234',
        },
      ],
      wbsId: 'wbs5678',
      __v: 0,
      _id: 'task21234',
    };
    modifiedProps.tasks.push(newTaskToAdd);
    renderComponent(modifiedProps);

    modifiedProps.tasks.forEach(task => {
      const timeElement = screen.getAllByTestId(`times-${task.taskName}`);
      expect(timeElement[0].textContent).toBe(`${task.hoursLogged} of ${task.estimatedHours}`);
    });
  });
  describe('red X (Remove User from Task)', () => {
    const renderWithPermissions = frontPermissions => {
      const volunteerStore = mockStore({
        auth: {
          ...authMock,
          user: { ...authMock.user, role: 'Volunteer', permissions: { frontPermissions } },
        },
        userProfile: userProfileMock,
        role: rolesMock.role,
        theme: themeMock,
      });
      // Earlier tests push into the shared props.tasks; keep one task
      renderComponent(
        { ...props, role: 'Volunteer', tasks: props.tasks.slice(0, 1) },
        volunteerStore,
      );
    };

    it.each(['canDeleteTask', 'removeUserFromTask'])('shows with only %s', key => {
      renderWithPermissions([key]);
      expect(screen.getByTitle('Remove User from Task')).toBeInTheDocument();
    });

    it('is hidden without either permission', () => {
      renderWithPermissions([]);
      expect(screen.queryByTitle('Remove User from Task')).not.toBeInTheDocument();
    });
  });
});
