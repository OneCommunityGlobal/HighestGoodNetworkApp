import countReadyForReviewTasks from '../countReadyForReviewTasks';

const task = (id, reviewStatus, extra = {}) => ({
  _id: id,
  hoursLogged: 4,
  estimatedHours: 10,
  status: 'Started',
  resources: [{ userID: 'u1', completedTask: false, reviewStatus }],
  ...extra,
});

describe('countReadyForReviewTasks', () => {
  it('counts tasks marked Ready for Review and skips completed work', () => {
    const usersWithTasks = [
      {
        personId: 'u1',
        tasks: [
          task('waiting', 'Submitted'),
          task('open', 'Unsubmitted'),
          task('reviewed', 'Reviewed', {
            resources: [{ userID: 'u1', completedTask: true, reviewStatus: 'Reviewed' }],
          }),
          task('complete', 'Submitted', { status: 'Complete' }),
        ],
      },
    ];

    expect(countReadyForReviewTasks(usersWithTasks)).toBe(1);
  });

  it('counts a shared submitted task once', () => {
    const shared = task('shared', 'Submitted');
    expect(
      countReadyForReviewTasks([
        { personId: 'u1', tasks: [shared] },
        { personId: 'u2', tasks: [shared] },
      ]),
    ).toBe(1);
  });

  it('counts a shared task when only one copy is submitted', () => {
    expect(
      countReadyForReviewTasks([
        { personId: 'u1', tasks: [task('shared', 'Unsubmitted')] },
        { personId: 'u2', tasks: [task('shared', 'Submitted')] },
      ]),
    ).toBe(1);
  });

  it('returns zero when there are no tasks', () => {
    expect(countReadyForReviewTasks([])).toBe(0);
  });
});
