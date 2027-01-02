import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import ThresholdIndicator, { THRESHOLD_INFO_TEXT } from '../ThresholdIndicator';

const mockStore = configureMockStore([]);

// estimatedHours is 100, so hoursLogged is also the percentage.
const task = (id, hoursLogged) => ({
  _id: id,
  hoursLogged,
  estimatedHours: 100,
  status: 'Started',
  resources: [],
});

const usersWithTasks = [
  {
    personId: 'u1',
    tasks: [
      task('under', 40),
      task('fifty', 50),
      task('seventyFive1', 75),
      task('seventyFive2', 80),
      task('ninety1', 90),
      task('ninety2', 95),
      task('ninety3', 99),
      task('over', 120),
      task('checked', 95),
    ],
  },
];

const followUps = {
  u1: [{ taskId: 'checked', followUpCheck: true, markedComplete: true, acceptedPercentage: 95 }],
};

const renderIndicator = ({
  teamMemberTasks = { isLoading: false, usersWithTasks },
  userFollowUp = { followUps, loaded: true, error: null },
} = {}) =>
  render(
    <Provider store={mockStore({ teamMemberTasks, userFollowUp })}>
      <ThresholdIndicator />
    </Provider>,
  );

const shownCounts = () => screen.getAllByRole('status').map(count => count.textContent);

describe('ThresholdIndicator', () => {
  it('shows each threshold with its count, leaving out the checked task', () => {
    renderIndicator();

    expect(screen.getByRole('heading', { name: 'Threshold Indicator' })).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Tasks at 50%+' })).toHaveTextContent(/^1$/);
    expect(screen.getByRole('status', { name: 'Tasks at 75%+' })).toHaveTextContent(/^2$/);
    expect(screen.getByRole('status', { name: 'Tasks at 90%+' })).toHaveTextContent(/^4$/);
  });

  it('draws each bar in proportion to the largest count', () => {
    renderIndicator();
    const widths = screen.getAllByTestId('threshold-bar').map(bar => bar.style.width);

    expect(widths).toEqual(['25%', '50%', '100%']);
  });

  it('shows zeros when no task has reached a threshold', () => {
    renderIndicator({
      teamMemberTasks: {
        isLoading: false,
        usersWithTasks: [{ personId: 'u1', tasks: [task('under', 40)] }],
      },
    });

    expect(shownCounts()).toEqual(['0', '0', '0']);
  });

  it.each([
    ['tasks are loading', { teamMemberTasks: { isLoading: true, usersWithTasks } }],
    ['follow-ups are not loaded', { userFollowUp: { followUps: {}, loaded: false } }],
  ])('shows no numbers while %s', (_name, state) => {
    renderIndicator(state);

    expect(shownCounts()).toEqual(['…', '…', '…']);
  });

  it('says when the counts cannot be loaded', () => {
    renderIndicator({ userFollowUp: { followUps: {}, loaded: false, error: new Error('x') } });

    expect(screen.getByText('Could not load the counts')).toBeInTheDocument();
    expect(shownCounts()).toEqual(['—', '—', '—']);
  });

  it('explains what is counted from the information icon', async () => {
    renderIndicator();
    await userEvent.click(screen.getByRole('button', { name: 'About Threshold Indicator' }));

    expect(await screen.findByText(THRESHOLD_INFO_TEXT)).toBeInTheDocument();
  });
});
