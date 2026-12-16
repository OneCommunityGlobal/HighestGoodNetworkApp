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

// One box per test: a new setupBox call replaces the box rendered before it.
let mounted;
beforeEach(() => {
  mounted = null;
});

const setupBox = (followUp, taskOverride = {}) => {
  mounted?.unmount();
  const store = configureStore([])({
    userFollowUp: { followUps: { u1: followUp ? [{ taskId: 't1', ...followUp }] : [] } },
  });
  mounted = render(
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
  const acked = (at, ack) => ({ ...done(at), acknowledgedPercentage: ack });
  const cleared = { ...unchecked, acceptedPercentage: 40, acknowledgedPercentage: 60 };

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
    ['done, ! acknowledged', acked(40, 60), 60, 'doneAcknowledged'],
    ['done, more time after the acknowledgement', acked(40, 60), 61, 'doneWithTime'],
    ['check mark cleared after the !', cleared, 90, 'clearedAfterTime'],
    [
      'old record with no acknowledgedPercentage',
      { ...unchecked, acceptedPercentage: 40 },
      30,
      'idle',
    ],
  ])('%s', (_, followUp, progress, expected) => {
    expect(getFollowUpState({ ...followUp, progress })).toBe(expected);
  });
});

describe('FollowupCheckButton', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders an idle box with no icons', () => {
    const box = setupBox(null);
    expect(box.className).not.toMatch(/red/);
    expect(box.checked).toBe(false);
    expect(screen.queryByTitle(/Accepted as complete|Time was logged/)).not.toBeInTheDocument();
  });

  it('renders a red box past a threshold', () => {
    expect(setupBox(null, { hoursLogged: 6 }).className).toMatch(/follow-up-red/);
  });

  it('renders a followed-up box exactly like an idle box', () => {
    const idleClass = setupBox(null).className;
    const box = setupBox({ followUpCheck: true, followUpPercentageDeadline: 20 });
    expect(box.className).toBe(idleClass);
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

  const record = (followUpCheck, markedComplete, acceptedPercentage, acknowledgedPercentage) => ({
    followUpCheck,
    markedComplete,
    followUpPercentageDeadline: 60,
    acceptedPercentage,
    acknowledgedPercentage,
  });

  it.each([
    ['unchecked -> check mark', { followUpCheck: false }, 4, record(true, true, 40, null)],
    ['red -> green', null, 6, record(true, false, 0, null)],
    [
      'green -> check mark',
      { followUpCheck: true, followUpPercentageDeadline: 55 },
      6,
      record(true, true, 60, null),
    ],
    ['check mark -> unchecked', record(true, true, 60, null), 6, record(false, false, 0, null)],
  ])('clicking the box goes %s', (_, followUp, hoursLogged, expected) => {
    fireEvent.click(setupBox(followUp, { hoursLogged }));
    const deadline = hoursLogged * 10;
    expect(lastUpdate()).toEqual({ ...expected, followUpPercentageDeadline: deadline });
  });

  // Jae 12/07: from check + !, click 1 clears the !, click 2 clears the check, click 3 restores both.
  it('cycles check + ! -> check -> unchecked -> check + ! and the ! returns on more time', () => {
    const at = (hoursLogged, followUp) => setupBox(followUp, { hoursLogged });
    const warned = record(true, true, 40, null);

    fireEvent.click(at(6, warned));
    const acked = lastUpdate();
    expect(acked).toEqual(record(true, true, 40, 60));

    at(6, acked);
    expect(screen.queryByTitle(/Time was logged after/)).not.toBeInTheDocument();
    at(7, acked);
    expect(screen.getByTitle(/Time was logged after/)).toBeInTheDocument();

    fireEvent.click(at(6, acked));
    const cleared = lastUpdate();
    expect(cleared).toEqual(record(false, false, 40, 60));
    expect(at(6, cleared).checked).toBe(false);

    fireEvent.click(at(6, cleared));
    expect(lastUpdate()).toEqual(warned);
    at(6, lastUpdate());
    expect(screen.getByTitle(/Time was logged after/)).toBeInTheDocument();
  });

  it('clicking the ! acknowledges it like a box click, with finite progress', () => {
    const fu = { followUpCheck: true, markedComplete: true, acceptedPercentage: 40 };
    setupBox(fu, { hoursLogged: 6, estimatedHours: 0 });
    fireEvent.click(screen.getByTitle(/Time was logged after/));
    expect(lastUpdate()).toEqual({
      followUpCheck: true,
      markedComplete: true,
      followUpPercentageDeadline: 100,
      acceptedPercentage: 40,
      acknowledgedPercentage: 100,
    });
  });
});
