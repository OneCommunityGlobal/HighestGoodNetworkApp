import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import DeadlineAdminSection from '../DeadlineAdminSection';
import { EXTENSIONS_INFO_TEXT } from '../ExtensionsGrantedCard';
import { OVERDUE_INFO_TEXT } from '../OverdueCard';
import { READY_FOR_REVIEW_INFO_TEXT } from '../ReadyForReviewCard';

vi.mock('axios');

const mockStore = configureStore([thunk]);

const usersWithTasks = [
  {
    personId: 'u1',
    tasks: [
      {
        _id: 'overdue',
        hoursLogged: 12,
        estimatedHours: 10,
        status: 'Started',
        resources: [{ userID: 'u1', completedTask: false, reviewStatus: 'Unsubmitted' }],
      },
      {
        _id: 'review',
        hoursLogged: 4,
        estimatedHours: 10,
        status: 'Started',
        resources: [{ userID: 'u1', completedTask: false, reviewStatus: 'Submitted' }],
      },
      {
        _id: 'done-overdue',
        hoursLogged: 20,
        estimatedHours: 10,
        status: 'Complete',
        resources: [{ userID: 'u1', completedTask: true, reviewStatus: 'Reviewed' }],
      },
    ],
  },
];

const renderSection = ({
  role = 'Owner',
  frontPermissions = [],
  darkMode = false,
  teamMemberTasks = {
    isLoading: false,
    loaded: true,
    tasksLoaded: true,
    error: null,
    usersWithTasks,
  },
} = {}) =>
  render(
    <Provider
      store={mockStore({
        auth: { user: { role, permissions: { frontPermissions } } },
        role: { roles: [{ roleName: role, permissions: [] }] },
        teamMemberTasks,
      })}
    >
      <DeadlineAdminSection darkMode={darkMode} />
    </Provider>,
  );

describe('DeadlineAdminSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockResolvedValue({ data: { count: 9 } });
  });

  it.each(['Administrator', 'Owner', 'Core Team'])('shows the cards to %s', async role => {
    renderSection({ role });
    expect(await screen.findByText('9')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Overdue' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ready for Review' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Extensions Granted This Week' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Beyond allotted hours')).toBeInTheDocument();
    expect(screen.getByText('Waiting for feedback')).toBeInTheDocument();
    expect(screen.getByText('Granted this week')).toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.TASK_EXTENSIONS_THIS_WEEK());
  });

  it('shows the cards to anyone with the deadline boxes permission', async () => {
    renderSection({
      role: 'Volunteer',
      frontPermissions: ['viewAndInteractWithTaskDeadlinesBoxes'],
    });
    expect(await screen.findByText('9')).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Overdue' })).toHaveTextContent('1');
    expect(screen.getByRole('status', { name: 'Ready for Review' })).toHaveTextContent('1');
  });

  it('is hidden from everyone else and requests nothing', () => {
    renderSection({ role: 'Manager' });
    expect(screen.queryByText('Deadline Administration')).not.toBeInTheDocument();
    expect(axios.get).not.toHaveBeenCalled();
  });

  it('shows the overdue and ready for review counts from the task list', () => {
    renderSection();
    expect(screen.getByRole('status', { name: 'Overdue' })).toHaveTextContent('1');
    expect(screen.getByRole('status', { name: 'Ready for Review' })).toHaveTextContent('1');
  });

  it('shows zero as a count', async () => {
    axios.get.mockResolvedValue({ data: { count: 0 } });
    renderSection({
      teamMemberTasks: {
        isLoading: false,
        loaded: true,
        tasksLoaded: true,
        error: null,
        usersWithTasks: [],
      },
    });
    expect(await screen.findByRole('status', { name: 'Overdue' })).toHaveTextContent('0');
    expect(screen.getByRole('status', { name: 'Ready for Review' })).toHaveTextContent('0');
    expect(screen.getByText('Granted this week')).toBeInTheDocument();
  });

  it('shows no number while tasks are loading', () => {
    renderSection({
      teamMemberTasks: {
        isLoading: true,
        loaded: false,
        tasksLoaded: false,
        error: null,
        usersWithTasks: [],
      },
    });
    expect(screen.getByRole('status', { name: 'Overdue' })).toHaveTextContent('…');
    expect(screen.getByRole('status', { name: 'Ready for Review' })).toHaveTextContent('…');
  });

  it('does not show zero while a failed task load is retried', () => {
    renderSection({
      teamMemberTasks: {
        isLoading: true,
        loaded: true,
        tasksLoaded: false,
        error: null,
        usersWithTasks: [],
      },
    });
    expect(screen.getByRole('status', { name: 'Overdue' })).toHaveTextContent('…');
    expect(screen.getByRole('status', { name: 'Ready for Review' })).toHaveTextContent('…');
  });

  it('says when the task counts cannot be loaded', () => {
    renderSection({
      teamMemberTasks: {
        isLoading: false,
        loaded: true,
        tasksLoaded: false,
        error: 'failed',
        usersWithTasks: [],
      },
    });
    expect(screen.getByRole('status', { name: 'Overdue' })).toHaveTextContent('—');
    expect(screen.getByRole('status', { name: 'Ready for Review' })).toHaveTextContent('—');
    expect(screen.getAllByText('Could not load the count').length).toBeGreaterThan(0);
  });

  it('says when the extensions count cannot be loaded', async () => {
    axios.get.mockRejectedValue(new Error('nope'));
    renderSection({ darkMode: true });
    expect(await screen.findByText('Could not load the count')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('explains what Overdue counts from the information icon', async () => {
    renderSection();
    await userEvent.click(screen.getByRole('button', { name: 'About Overdue' }));
    expect(await screen.findByText(OVERDUE_INFO_TEXT)).toBeInTheDocument();
  });

  it('explains what Ready for Review counts from the information icon', async () => {
    renderSection();
    await userEvent.click(screen.getByRole('button', { name: 'About Ready for Review' }));
    expect(await screen.findByText(READY_FOR_REVIEW_INFO_TEXT)).toBeInTheDocument();
  });

  it('explains what is counted from the information icon', async () => {
    renderSection();
    await userEvent.click(
      screen.getByRole('button', { name: 'About Extensions Granted This Week' }),
    );
    expect(await screen.findByText(EXTENSIONS_INFO_TEXT)).toBeInTheDocument();
  });
});
