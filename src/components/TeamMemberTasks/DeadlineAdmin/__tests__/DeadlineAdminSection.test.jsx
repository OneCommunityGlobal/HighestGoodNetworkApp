import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import DeadlineAdminSection, { DEADLINE_ADMIN_INFO_TEXT } from '../DeadlineAdminSection';
import { EXTENSIONS_INFO_TEXT } from '../ExtensionsGrantedCard';
import { NEED_FOLLOWUP_INFO_TEXT } from '../NeedFollowupCard';
import { OVERDUE_INFO_TEXT } from '../OverdueCard';
import { READY_FOR_REVIEW_INFO_TEXT } from '../ReadyForReviewCard';

vi.mock('axios');

const mockStore = configureStore([thunk]);

const task = (id, hoursLogged, extra = {}) => ({
  _id: id,
  hoursLogged,
  estimatedHours: 10,
  resources: [],
  ...extra,
});

const usersWithTasks = [
  {
    personId: 'u1',
    tasks: [
      task('under', 4),
      task('atFifty', 5),
      task('red', 6),
      task('followedUp', 6),
      task('nextThreshold', 8),
      task('accepted', 9),
      task('timeAfterDone', 9),
      task('finished', 9, { resources: [{ userID: 'u1', completedTask: true }] }),
      task('noHoursData', null),
    ],
  },
  { personId: 'u2', tasks: [task('red', 6)] },
];

const followUps = {
  u1: [
    { taskId: 'followedUp', followUpCheck: true, followUpPercentageDeadline: 60 },
    { taskId: 'nextThreshold', followUpCheck: true, followUpPercentageDeadline: 60 },
    { taskId: 'accepted', followUpCheck: true, markedComplete: true, acceptedPercentage: 90 },
    { taskId: 'timeAfterDone', followUpCheck: true, markedComplete: true, acceptedPercentage: 80 },
  ],
};

const countUsersWithTasks = [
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
  userFollowUp = { followUps, loaded: true, error: null },
} = {}) =>
  render(
    <Provider
      store={mockStore({
        auth: { user: { role, permissions: { frontPermissions } } },
        role: { roles: [{ roleName: role, permissions: [] }] },
        teamMemberTasks,
        userFollowUp,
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
    expect(screen.getByRole('heading', { name: 'Need Followup' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Overdue' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ready for Review' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Extensions Granted This Week' }),
    ).toBeInTheDocument();
    expect(screen.getByText('50%+ · 75%+ · 90%+')).toBeInTheDocument();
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
    expect(screen.getByRole('heading', { name: 'Need Followup' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Overdue' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ready for Review' })).toBeInTheDocument();
  });

  it('is hidden from everyone else and requests nothing', () => {
    renderSection({ role: 'Manager' });
    expect(screen.queryByText('Deadline Administration')).not.toBeInTheDocument();
    expect(axios.get).not.toHaveBeenCalled();
  });

  it('shows the overdue and ready for review counts from the task list', () => {
    renderSection({
      teamMemberTasks: {
        isLoading: false,
        loaded: true,
        tasksLoaded: true,
        error: null,
        usersWithTasks: countUsersWithTasks,
      },
    });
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

  // red (u1), nextThreshold, timeAfterDone, red (u2)
  it('counts the boxes that need follow-up', () => {
    renderSection();
    expect(screen.getByRole('status', { name: 'Need Followup' })).toHaveTextContent('4');
    expect(screen.getByText('50%+ · 75%+ · 90%+')).toBeInTheDocument();
  });

  it.each([
    ['tasks are loading', { teamMemberTasks: { isLoading: true, usersWithTasks } }],
    ['follow-ups are not loaded', { userFollowUp: { followUps: {}, loaded: false } }],
  ])('shows no number while %s', (_, state) => {
    renderSection(state);
    expect(screen.getByRole('status', { name: 'Need Followup' })).toHaveTextContent('…');
  });

  it('says when follow-ups cannot be loaded', () => {
    renderSection({ userFollowUp: { followUps: {}, loaded: false, error: new Error('x') } });
    expect(screen.getByRole('status', { name: 'Need Followup' })).toHaveTextContent('—');
  });

  it('explains the section from its information icon', async () => {
    renderSection();
    await userEvent.click(screen.getByRole('button', { name: 'About Deadline Administration' }));
    expect(await screen.findByText(DEADLINE_ADMIN_INFO_TEXT)).toBeInTheDocument();
  });

  it('explains what Need Followup counts from the information icon', async () => {
    renderSection();
    await userEvent.click(screen.getByRole('button', { name: 'About Need Followup' }));
    expect(await screen.findByText(NEED_FOLLOWUP_INFO_TEXT)).toBeInTheDocument();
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
