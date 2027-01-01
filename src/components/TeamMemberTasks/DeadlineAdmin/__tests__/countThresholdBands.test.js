import countThresholdBands, { getThresholdBand } from '../countThresholdBands';

const NONE = { fifty: 0, seventyFive: 0, ninetyPlus: 0 };

// estimatedHours is 100, so hoursLogged is also the percentage.
const task = (id, hoursLogged, extra = {}) => ({
  _id: id,
  hoursLogged,
  estimatedHours: 100,
  status: 'Started',
  resources: [],
  ...extra,
});

const user = (personId, ...tasks) => ({ personId, tasks });

const checked = (taskId, acceptedPercentage, extra = {}) => ({
  taskId,
  followUpCheck: true,
  markedComplete: true,
  acceptedPercentage,
  ...extra,
});

describe('getThresholdBand', () => {
  it.each([
    [0, null],
    [49.99, null],
    [50, 'fifty'],
    [74.5, 'fifty'],
    [75, 'seventyFive'],
    [89.5, 'seventyFive'],
    [90, 'ninetyPlus'],
    [150, 'ninetyPlus'],
  ])('puts %s percent in band %s', (progress, band) => {
    expect(getThresholdBand(progress)).toBe(band);
  });
});

describe('countThresholdBands', () => {
  it('counts each task only in the highest band it has reached', () => {
    const users = [
      user('u1', task('a', 20), task('b', 50), task('c', 60)),
      user('u2', task('d', 80), task('e', 90), task('f', 95), task('g', 120)),
    ];

    expect(countThresholdBands(users)).toEqual({ fifty: 2, seventyFive: 1, ninetyPlus: 3 });
  });

  it('returns zeros when there are no tasks', () => {
    expect(countThresholdBands()).toEqual(NONE);
    expect(countThresholdBands([{ personId: 'u1' }])).toEqual(NONE);
  });

  it('skips tasks with missing hours', () => {
    const users = [user('u1', task('a', null), task('b', 60, { estimatedHours: null }))];

    expect(countThresholdBands(users)).toEqual(NONE);
  });

  it('counts a task with logged hours but no estimate as 90 percent or more', () => {
    const users = [user('u1', task('a', 2, { estimatedHours: 0 }))];

    expect(countThresholdBands(users)).toEqual({ ...NONE, ninetyPlus: 1 });
  });

  describe('finished tasks', () => {
    it.each(['Complete', 'Completed', 'Closed'])('does not count status %s', status => {
      expect(countThresholdBands([user('u1', task('a', 95, { status }))])).toEqual(NONE);
    });

    it('does not count a task the volunteer has completed', () => {
      const resources = [{ userID: 'u1', completedTask: true }];

      expect(countThresholdBands([user('u1', task('a', 95, { resources }))])).toEqual(NONE);
    });

    it.each([
      ['a check mark', checked('a', 80)],
      ['a check mark with a warning sign', checked('a', 60)],
      ['a check mark with the warning cleared', checked('a', 60, { acknowledgedPercentage: 80 })],
    ])('does not count a task with %s', (_name, followUp) => {
      expect(countThresholdBands([user('u1', task('a', 80))], { u1: [followUp] })).toEqual(NONE);
    });

    it('still counts a task that was followed up but not checked off', () => {
      const followUp = {
        taskId: 'a',
        followUpCheck: true,
        markedComplete: false,
        followUpPercentageDeadline: 80,
      };

      expect(countThresholdBands([user('u1', task('a', 80))], { u1: [followUp] })).toEqual({
        ...NONE,
        seventyFive: 1,
      });
    });
  });

  describe('shared tasks', () => {
    it('counts a shared task once, using the highest logged hours', () => {
      const users = [user('u1', task('a', 91)), user('u2', task('a', 74))];

      expect(countThresholdBands(users)).toEqual({ ...NONE, ninetyPlus: 1 });
    });

    it('counts a shared task until every volunteer is checked off', () => {
      const users = [user('u1', task('a', 80)), user('u2', task('a', 80))];
      const u1 = [checked('a', 80)];
      const u2 = [checked('a', 80)];

      expect(countThresholdBands(users, { u1 })).toEqual({ ...NONE, seventyFive: 1 });
      expect(countThresholdBands(users, { u2 })).toEqual({ ...NONE, seventyFive: 1 });
      expect(countThresholdBands(users, { u1, u2 })).toEqual(NONE);
    });
  });
});
