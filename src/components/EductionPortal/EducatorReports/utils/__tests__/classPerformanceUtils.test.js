import { describe, it, expect } from 'vitest';
import {
  STRATEGY_COLORS,
  getStrategyColor,
  withStrategyColors,
  getChangeType,
  getStudentsNeedingSupport,
} from '../classPerformanceUtils';

describe('getStudentsNeedingSupport', () => {
  it('keeps all reasons together, including real zero values', () => {
    expect(
      getStudentsNeedingSupport([
        { id: 'a', name: 'Sam', completionRate: 0, overdue: 2, lowestScore: 0 },
        { id: 'b', overdue: 1 },
      ]),
    ).toEqual([
      {
        id: 'a',
        name: 'Sam',
        reasons: ['Low completion rate (0%)', '2 overdue tasks', 'Score below 60% (0%)'],
      },
      { id: 'b', name: 'Unnamed student', reasons: ['1 overdue task'] },
    ]);
  });

  it('ignores missing or invalid values, unlinked rows and exact cutoffs', () => {
    expect(
      getStudentsNeedingSupport([
        null,
        { id: 'a', completionRate: null, lowestScore: null },
        { id: 'b', completionRate: 70, lowestScore: 60, overdue: 0 },
        { id: 'c', completionRate: NaN, lowestScore: -1, overdue: -1 },
        { overdue: 3 },
      ]),
    ).toEqual([]);
  });

  it('prioritizes multiple reasons and limits the list to five students', () => {
    const rows = ['F', 'E', 'D', 'C', 'B', 'A'].map(id => ({ id, name: id, overdue: 1 }));
    rows.push({ id: 'G', name: 'G', completionRate: 69, lowestScore: 59 });
    expect(getStudentsNeedingSupport(rows).map(student => student.id)).toEqual([
      'G',
      'A',
      'B',
      'C',
      'D',
    ]);
  });
});

describe('getStrategyColor', () => {
  it('uses the legend cut-offs, including the boundaries', () => {
    expect(getStrategyColor(95)).toBe(STRATEGY_COLORS.highlyEffective);
    expect(getStrategyColor(85)).toBe(STRATEGY_COLORS.highlyEffective);
    expect(getStrategyColor(84.9)).toBe(STRATEGY_COLORS.effective);
    expect(getStrategyColor(70)).toBe(STRATEGY_COLORS.effective);
    expect(getStrategyColor(69.9)).toBe(STRATEGY_COLORS.needsImprovement);
  });

  it('fixes the bars that contradicted the legend', () => {
    expect(getStrategyColor(82)).toBe(STRATEGY_COLORS.effective); // was green
    expect(getStrategyColor(67)).toBe(STRATEGY_COLORS.needsImprovement); // was blue
  });

  it('treats missing values as needing improvement', () => {
    expect(getStrategyColor(undefined)).toBe(STRATEGY_COLORS.needsImprovement);
    expect(getStrategyColor('abc')).toBe(STRATEGY_COLORS.needsImprovement);
  });
});

describe('withStrategyColors', () => {
  it('colors every bar from its value without changing the input', () => {
    const chart = {
      labels: ['A', 'B', 'C'],
      datasets: [{ label: 'Effectiveness', data: [92, 82, 67], backgroundColor: ['x', 'y', 'z'] }],
    };
    const result = withStrategyColors(chart);
    expect(result.datasets[0].backgroundColor).toEqual([
      STRATEGY_COLORS.highlyEffective,
      STRATEGY_COLORS.effective,
      STRATEGY_COLORS.needsImprovement,
    ]);
    expect(result.labels).toEqual(['A', 'B', 'C']);
    expect(chart.datasets[0].backgroundColor).toEqual(['x', 'y', 'z']);
  });

  it('returns missing or malformed chart data unchanged', () => {
    expect(withStrategyColors(undefined)).toBeUndefined();
    expect(withStrategyColors({ labels: [] })).toEqual({ labels: [] });
  });
});

describe('getChangeType', () => {
  it('follows the sign of the change', () => {
    expect(getChangeType(3.1)).toBe('positive');
    expect(getChangeType(-1.8)).toBe('negative');
  });

  it('is neutral for no change or a missing value', () => {
    expect(getChangeType(0)).toBe('neutral');
    expect(getChangeType(undefined)).toBe('neutral');
    expect(getChangeType(Number.NaN)).toBe('neutral');
  });
});
