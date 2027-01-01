import { getWeeklyTaskLogSummary } from '../studentTaskHours';

describe('getWeeklyTaskLogSummary', () => {
  it('sums only individual entries from the current Sunday-to-Sunday week', () => {
    const summary = getWeeklyTaskLogSummary(
      [{
        logged_hours: 40,
        timeLogEntries: [
          { hours: 0.5, loggedAt: '2024-06-02T08:00:00.000Z' },
          { hours: 1.25, loggedAt: '2024-06-05T19:00:00.000Z' },
          { hours: 8, loggedAt: '2024-05-26T19:00:00.000Z' },
          { hours: 4, loggedAt: '2024-06-09T07:00:00.000Z' },
        ],
      }],
      '2024-06-05T19:00:00.000Z',
    );

    expect(summary).toEqual({ hours: 1.75, logEntries: 2 });
  });

  it('includes the Sunday start, excludes the next Sunday, and spans spring DST correctly', () => {
    const summary = getWeeklyTaskLogSummary(
      [{
        timeLogEntries: [
          { hours: 1, loggedAt: '2024-03-10T07:59:59.999Z' },
          { hours: 0.25, loggedAt: '2024-03-10T08:00:00.000Z' },
          { hours: 0.5, loggedAt: '2024-03-10T09:30:00.000Z' },
          { hours: 1, loggedAt: '2024-03-10T10:30:00.000Z' },
          { hours: 2, loggedAt: '2024-03-17T06:59:59.999Z' },
          { hours: 4, loggedAt: '2024-03-17T07:00:00.000Z' },
        ],
      }],
      '2024-03-13T12:00:00.000Z',
    );

    expect(summary).toEqual({ hours: 3.75, logEntries: 4 });
  });

  it('uses the fall DST-adjusted next-Sunday boundary', () => {
    const summary = getWeeklyTaskLogSummary(
      [{
        timeLogEntries: [
          { hours: 1, loggedAt: '2024-11-03T07:00:00.000Z' },
          { hours: 2, loggedAt: '2024-11-10T07:59:59.999Z' },
          { hours: 4, loggedAt: '2024-11-10T08:00:00.000Z' },
        ],
      }],
      '2024-11-06T12:00:00.000Z',
    );

    expect(summary).toEqual({ hours: 3, logEntries: 2 });
  });

  it('does not count undated legacy hours or fabricate entries', () => {
    expect(getWeeklyTaskLogSummary([
      { logged_hours: 12 },
      { logged_hours: 8, timeLogEntries: [{ hours: 2 }] },
    ], '2024-06-05T19:00:00.000Z')).toEqual({ hours: 0, logEntries: 0 });
  });

  it('returns zero weekly totals for an empty task list', () => {
    expect(getWeeklyTaskLogSummary([], '2024-06-05T19:00:00.000Z')).toEqual({
      hours: 0,
      logEntries: 0,
    });
  });
});
