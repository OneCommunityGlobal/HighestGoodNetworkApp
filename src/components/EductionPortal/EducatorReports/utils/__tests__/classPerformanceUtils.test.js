import { describe, it, expect } from 'vitest';
import {
  STRATEGY_COLORS,
  getStrategyColor,
  withStrategyColors,
  getChangeType,
} from '../classPerformanceUtils';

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

describe('withImpactColors', () => {
  it('colors each bar from its impact value', () => {
    const { withImpactColors, IMPACT_COLORS } = require('../classPerformanceUtils');
    const chart = { labels: ['a', 'b', 'c', 'd'], datasets: [{ data: [91, 80, 55, 40] }] };

    expect(withImpactColors(chart).datasets[0].backgroundColor).toEqual([
      IMPACT_COLORS.veryGood,
      IMPACT_COLORS.good,
      IMPACT_COLORS.moderate,
      IMPACT_COLORS.low,
    ]);
  });

  it('returns the chart unchanged when it has no datasets', () => {
    const { withImpactColors } = require('../classPerformanceUtils');
    expect(withImpactColors(null)).toBeNull();
  });
});
