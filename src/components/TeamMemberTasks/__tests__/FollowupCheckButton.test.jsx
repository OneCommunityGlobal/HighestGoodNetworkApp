import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import { setUserFollowUp } from '../../../actions/followUpActions';
import FollowupCheckButton, { getFollowUpState } from '../FollowupCheckButton';

vi.mock('../../../actions/followUpActions', () => ({
  setUserFollowUp: vi.fn(() => ({ type: 'SET_FOLLOWUP_TEST' })),
}));

const user = { personId: 'u1' };
const task = { _id: 't1', hoursLogged: 4, estimatedHours: 10 }; // 40%

const setupBox = (followUp, taskOverride = {}) => {
  const store = configureStore([])({
    userFollowUp: { followUps: { u1: followUp ? [{ taskId: 't1', ...followUp }] : [] } },
  });
  render(
    <Provider store={store}>
      <FollowupCheckButton user={user} task={{ ...task, ...taskOverride }} />
    </Provider>,
  );
  return screen.getByRole('checkbox');
};

const lastUpdate = () => setUserFollowUp.mock.calls.at(-1)[2];

describe('getFollowUpState', () => {
  const unchecked = { followUpCheck: false, markedComplete: false };
  const green = at => ({ followUpCheck: true, followUpPercentageDeadline: at });
  const done = at => ({ followUpCheck: true, markedComplete: true, acceptedPercentage: at });

  it.each([
    ['unchecked under 50%', unchecked, 40, 'idle'],
    ['unchecked past 50%', unchecked, 51, 'needsFollowUp'],
    ['unchecked over 100%', unchecked, 130, 'needsFollowUp'],
    ['green before the next threshold', green(55), 74, 'onTrack'],
    ['green past 50%', green(40), 51, 'needsFollowUp'],
    ['green past 75%', green(60), 76, 'needsFollowUp'],
    ['green past 90%', green(80), 91, 'needsFollowUp'],
    ['green past 100%', green(95), 101, 'needsFollowUp'],
    ['green at 100% or more stays green', green(100), 140, 'onTrack'],
    ['done', done(40), 40, 'done'],
    ['done past every threshold', { ...done(140), followUpPercentageDeadline: 10 }, 140, 'done'],
    ['done with time logged after', done(40), 95, 'doneWithTime'],
  ])('%s', (_, followUp, progress, expected) => {
    expect(getFollowUpState({ ...followUp, progress })).toBe(expected);
  });
});

describe('FollowupCheckButton', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders an idle box with no icons', () => {
    const box = setupBox(null);
    expect(box.className).not.toMatch(/red|on-track/);
    expect(box.checked).toBe(false);
    expect(screen.queryByTitle(/Accepted as complete|Time was logged/)).not.toBeInTheDocument();
  });

  it('renders a red box past a threshold', () => {
    expect(setupBox(null, { hoursLogged: 6 }).className).toMatch(/follow-up-red/);
  });

  it('renders a green box with no check mark after a follow-up', () => {
    const box = setupBox({ followUpCheck: true, followUpPercentageDeadline: 20 });
    expect(box.className).toMatch(/on-track/);
    expect(box.checked).toBe(false);
    expect(screen.queryByTitle('Accepted as complete')).not.toBeInTheDocument();
  });

  it('renders a check mark when done, and never red', () => {
    const fu = { followUpCheck: true, markedComplete: true, acceptedPercentage: 120 };
    const box = setupBox(fu, { hoursLogged: 12 });
    expect(box.checked).toBe(true);
    expect(box.className).not.toMatch(/red/);
    expect(screen.getByTitle('Accepted as complete')).toBeInTheDocument();
  });

  it('renders the check mark and the ! together when time is logged after done', () => {
    const fu = { followUpCheck: true, markedComplete: true, acceptedPercentage: 40 };
    const box = setupBox(fu, { hoursLogged: 6 });
    expect(box.checked).toBe(true);
    expect(box.className).not.toMatch(/red/);
    expect(screen.getByTitle('Accepted as complete')).toBeInTheDocument();
    expect(screen.getByTitle(/Time was logged after/)).toBeInTheDocument();
  });

  it.each([
    ['red -> green', null, { followUpCheck: true, markedComplete: false, acceptedPercentage: 0 }],
    [
      'green -> check mark',
      { followUpCheck: true, followUpPercentageDeadline: 55 },
      { followUpCheck: true, markedComplete: true, acceptedPercentage: 60 },
    ],
    [
      'check mark -> unchecked',
      { followUpCheck: true, markedComplete: true, acceptedPercentage: 60 },
      { followUpCheck: false, markedComplete: false, acceptedPercentage: 0 },
    ],
  ])('clicking the box goes %s', (_, followUp, expected) => {
    fireEvent.click(setupBox(followUp, { hoursLogged: 6 }));
    expect(lastUpdate()).toEqual({ ...expected, followUpPercentageDeadline: 60 });
  });

  it('turns an idle box green on click', () => {
    fireEvent.click(setupBox(null));
    expect(lastUpdate()).toMatchObject({ followUpCheck: true, markedComplete: false });
  });

  it('keeps the check mark and clears the ! when the ! is clicked, with finite progress', () => {
    const fu = { followUpCheck: true, markedComplete: true, acceptedPercentage: 40 };
    setupBox(fu, { hoursLogged: 6, estimatedHours: 0 });
    fireEvent.click(screen.getByTitle(/Time was logged after/));
    expect(lastUpdate()).toEqual({
      followUpCheck: true,
      markedComplete: true,
      followUpPercentageDeadline: 100,
      acceptedPercentage: 100,
    });
  });
});
