import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import DeadlineAdminSection, { DEADLINE_ADMIN_INFO_TEXT } from '../DeadlineAdminSection';
import { EXTENSIONS_INFO_TEXT } from '../ExtensionsGrantedCard';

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

const renderSection = ({
  role = 'Owner',
  frontPermissions = [],
  darkMode = false,
  teamMemberTasks = { isLoading: false, usersWithTasks },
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

  it.each(['Administrator', 'Owner', 'Core Team'])('shows the card to %s', async role => {
    renderSection({ role });
    expect(await screen.findByText('9')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Extensions Granted This Week' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Granted this week')).toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.TASK_EXTENSIONS_THIS_WEEK());
    expect(screen.getByRole('heading', { name: 'Threshold Indicator' })).toBeInTheDocument();
  });

  it('shows the card to anyone with the deadline boxes permission', async () => {
    renderSection({
      role: 'Volunteer',
      frontPermissions: ['viewAndInteractWithTaskDeadlinesBoxes'],
    });
    expect(await screen.findByText('9')).toBeInTheDocument();
  });

  it('is hidden from everyone else and requests nothing', () => {
    renderSection({ role: 'Manager' });
    expect(screen.queryByText('Deadline Administration')).not.toBeInTheDocument();
    expect(axios.get).not.toHaveBeenCalled();
    expect(screen.queryByText('Threshold Indicator')).not.toBeInTheDocument();
  });

  it('shows zero as a count', async () => {
    axios.get.mockResolvedValue({ data: { count: 0 } });
    renderSection();
    const count = screen.getByRole('status', {
      name: 'Extensions Granted This Week',
    });
    await waitFor(() => expect(count).toHaveTextContent(/^0$/));
  });

  it('says when the count cannot be loaded', async () => {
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

  it('explains what is counted from the information icon', async () => {
    renderSection();
    await userEvent.click(
      screen.getByRole('button', { name: 'About Extensions Granted This Week' }),
    );
    expect(await screen.findByText(EXTENSIONS_INFO_TEXT)).toBeInTheDocument();
  });
});
