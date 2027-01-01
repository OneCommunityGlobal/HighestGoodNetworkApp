import countOverdueTasks from '../countOverdueTasks';

const task = (id, hoursLogged, estimatedHours, extra = {}) => ({
  _id: id,
  hoursLogged,
  estimatedHours,
  status: 'Started',
  resources: [{ userID: 'u1', completedTask: false, reviewStatus: 'Unsubmitted' }],
  ...extra,
});

describe('countOverdueTasks', () => {
  it('counts incomplete tasks whose logged hours are beyond allotted hours', () => {
    const usersWithTasks = [
      {
        personId: 'u1',
        tasks: [
          task('over', 11, 10),
          task('equal', 10, 10),
          task('under', 4, 10),
          task('done', 12, 10, { status: 'Complete' }),
          task('checked', 12, 10, {
            resources: [{ userID: 'u1', completedTask: true, reviewStatus: 'Reviewed' }],
          }),
        ],
      },
    ];

    expect(countOverdueTasks(usersWithTasks)).toBe(1);
  });

  it('counts a shared overdue task once', () => {
    const shared = task('shared', 15, 10);
    expect(
      countOverdueTasks([
        { personId: 'u1', tasks: [shared] },
        { personId: 'u2', tasks: [shared] },
      ]),
    ).toBe(1);
  });

  it('uses the highest logged hours when shared copies diverge', () => {
    expect(
      countOverdueTasks([
        { personId: 'u1', tasks: [task('shared', 9.5, 10)] },
        { personId: 'u2', tasks: [task('shared', 10.5, 10)] },
      ]),
    ).toBe(1);
  });

  it('returns zero when there are no tasks', () => {
    expect(countOverdueTasks([])).toBe(0);
  });
});
