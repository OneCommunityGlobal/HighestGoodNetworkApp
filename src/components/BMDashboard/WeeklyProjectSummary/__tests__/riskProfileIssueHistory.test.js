import { buildDateRange, buildIssueHistory } from '../riskProfileIssueHistory';

const counts = series => series.map(point => point.totalOpenIssues);

describe('buildDateRange', () => {
  it('lists every day inclusive, across a month boundary', () => {
    expect(buildDateRange('2026-01-30', '2026-02-02')).toEqual([
      '2026-01-30',
      '2026-01-31',
      '2026-02-01',
      '2026-02-02',
    ]);
  });

  it('returns no days for an invalid or reversed range', () => {
    expect(buildDateRange('bad', '2026-01-02')).toEqual([]);
    expect(buildDateRange('2026-01-05', '2026-01-01')).toEqual([]);
  });
});

describe('buildIssueHistory', () => {
  it('builds a running total from per-day counts that ends at the project total', () => {
    const series = buildIssueHistory('2026-01-01', '2026-01-05', 3, [
      { date: '2026-01-04', issues: 2 },
      { date: '2026-01-02', issues: 1 },
    ]);
    expect(series.map(point => point.date)).toEqual([
      '2026-01-01',
      '2026-01-02',
      '2026-01-03',
      '2026-01-04',
      '2026-01-05',
    ]);
    expect(counts(series)).toEqual([0, 1, 1, 3, 3]);
  });

  it('folds counts dated before the window into the first day', () => {
    const series = buildIssueHistory('2026-01-02', '2026-01-03', 2, [
      { date: '2026-01-01', issues: 1 },
      { date: '2026-01-03', issues: 1 },
    ]);
    expect(counts(series)).toEqual([1, 2]);
  });

  it('pins the last day to the total even when a count lands after the window', () => {
    const series = buildIssueHistory('2026-01-01', '2026-01-02', 1, [
      { date: '2026-01-03', issues: 1 },
    ]);
    expect(counts(series)).toEqual([0, 1]);
  });

  it('is flat at zero for a project with no open issues', () => {
    expect(counts(buildIssueHistory('2026-01-01', '2026-01-03', 0, []))).toEqual([0, 0, 0]);
  });

  it('returns null when the API sends no daily counts or no total', () => {
    expect(buildIssueHistory('2026-01-01', '2026-01-03', 2, undefined)).toBeNull();
    expect(buildIssueHistory('2026-01-01', '2026-01-03', null, [])).toBeNull();
  });
});
