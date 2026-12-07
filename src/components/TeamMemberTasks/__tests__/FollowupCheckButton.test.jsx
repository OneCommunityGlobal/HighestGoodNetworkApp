import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import { setUserFollowUp } from '../../../actions/followUpActions';
import FollowupCheckButton, { getNextFollowUp } from '../FollowupCheckButton';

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

describe('getNextFollowUp', () => {
  const base = {
    isChecked: false,
    isComplete: false,
    needFollowUp: false,
    violated: false,
    progress: 40,
  };

  it('turns an unchecked box green', () => {
    expect(getNextFollowUp(base)).toEqual({
      followUpCheck: true,
      markedComplete: false,
      followUpPercentageDeadline: 40,
      acceptedPercentage: 0,
    });
  });

  it('turns a green box purple and records progress', () => {
    expect(getNextFollowUp({ ...base, isChecked: true })).toEqual({
      followUpCheck: true,
      markedComplete: true,
      followUpPercentageDeadline: 40,
      acceptedPercentage: 40,
    });
  });

  it('turns a purple box back to green', () => {
    expect(getNextFollowUp({ ...base, isChecked: true, isComplete: true })).toMatchObject({
      followUpCheck: true,
      markedComplete: false,
    });
  });

  it('turns a red (needs follow-up) box green, not purple', () => {
    expect(getNextFollowUp({ ...base, isChecked: true, needFollowUp: true })).toMatchObject({
      followUpCheck: true,
      markedComplete: false,
    });
  });
});

describe('FollowupCheckButton', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows a green box with no triangle when hours grow after a plain follow-up', () => {
    const box = setupBox({
      followUpCheck: true,
      followUpPercentageDeadline: 20,
      acceptedPercentage: 0,
    });
    expect(box.checked).toBe(true);
    expect(box.className).not.toMatch(/complete/);
    expect(screen.queryByTitle(/Time was logged after/)).not.toBeInTheDocument();
  });

  it('shows a purple box when marked complete', () => {
    const box = setupBox({
      followUpCheck: true,
      markedComplete: true,
      followUpPercentageDeadline: 40,
      acceptedPercentage: 40,
    });
    expect(box.className).toMatch(/follow-up-complete/);
    expect(box.title).toBe('Communicated as complete, waiting to be cleared');
  });

  it('shows the triangle when time is logged after purple, even past 50%', () => {
    setupBox(
      {
        followUpCheck: true,
        markedComplete: true,
        followUpPercentageDeadline: 40,
        acceptedPercentage: 40,
      },
      { hoursLogged: 6 },
    );
    expect(screen.getAllByTitle(/Time was logged after/).length).toBeGreaterThan(0);
    expect(screen.getByRole('checkbox').checked).toBe(true);
  });

  it('sends the purple update when a green box is clicked', () => {
    const box = setupBox({
      followUpCheck: true,
      followUpPercentageDeadline: 40,
      acceptedPercentage: 0,
    });
    fireEvent.click(box);
    expect(setUserFollowUp).toHaveBeenCalledWith('u1', 't1', {
      followUpCheck: true,
      markedComplete: true,
      followUpPercentageDeadline: 40,
      acceptedPercentage: 40,
    });
  });

  it('turns a purple box with the triangle green when clicked, with finite progress', () => {
    const fu = { followUpCheck: true, markedComplete: true, acceptedPercentage: 40 };
    setupBox({ ...fu, followUpPercentageDeadline: 40 }, { hoursLogged: 6, estimatedHours: 0 });
    const triangle = screen
      .getAllByTitle(/Time was logged after/)
      .find(el => el.tagName !== 'INPUT');
    fireEvent.click(triangle);
    expect(setUserFollowUp).toHaveBeenCalledWith('u1', 't1', {
      followUpCheck: true,
      markedComplete: false,
      followUpPercentageDeadline: 100,
      acceptedPercentage: 0,
    });
  });
});
