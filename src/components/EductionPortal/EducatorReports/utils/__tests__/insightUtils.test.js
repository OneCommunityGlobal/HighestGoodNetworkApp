import { describe, it, expect } from 'vitest';
import {
  buildStrengthsInsight,
  buildTrendInsight,
  buildLifeStrategyInsight,
} from '../insightUtils';
import { strengthsGapsData, performanceTrendData } from '../../mockdata';

describe('buildStrengthsInsight', () => {
  it('names the two strongest and the two weakest subjects (weakest first)', () => {
    const rows = [
      { subject: 'Arts/Trades', performance: 95 },
      { subject: 'English', performance: 90 },
      { subject: 'Health', performance: 48 },
      { subject: 'Mathematics', performance: 67 },
      { subject: 'Tech & Innovation', performance: 35 },
    ];
    expect(buildStrengthsInsight(rows)).toBe(
      'You excel in Arts/Trades and English. Consider focusing extra effort on Tech & Innovation and Health.',
    );
  });

  it('matches the subject table on the Reports page', () => {
    const insight = buildStrengthsInsight(strengthsGapsData);
    expect(insight).toContain('You excel in Arts/Trades');
    expect(insight).toContain('Tech & Innovation');
    expect(insight).not.toContain('excel in Mathematics');
  });

  it('does not praise subjects scored 0% or push subjects scored 100%', () => {
    const zero = [
      { subject: 'React for Beginners', performance: 0 },
      { subject: 'Research', performance: 0 },
    ];
    const full = [
      { subject: 'Science', performance: 100 },
      { subject: 'Mathematics', performance: 100 },
    ];
    expect(buildStrengthsInsight(zero)).toBe('Consider focusing extra effort on Research.');
    expect(buildStrengthsInsight(full)).toBe('You excel in Science.');
  });

  it('handles small and empty lists', () => {
    expect(buildStrengthsInsight([{ subject: 'Science', performance: 80 }])).toBe(
      'Your performance in Science is 80%.',
    );
    expect(
      buildStrengthsInsight([
        { subject: 'Science', performance: 80 },
        { subject: 'Health', performance: 40 },
      ]),
    ).toBe('You excel in Science. Consider focusing extra effort on Health.');
    expect(buildStrengthsInsight([])).toBe('');
  });
});

describe('buildTrendInsight', () => {
  it('names the biggest improvement and the biggest drop', () => {
    const datasets = [
      { label: 'Mathematics', data: [60, 65, 70] },
      { label: 'Arts/Trades', data: [90, 88, 85] },
      { label: 'English', data: [80, 80, 81] },
    ];
    expect(buildTrendInsight(datasets)).toBe(
      'Mathematics improved the most over this period (+10 points). Arts/Trades dropped the most (-5 points); consider extra support there.',
    );
  });

  it('says so when nothing improved or dropped', () => {
    expect(buildTrendInsight([{ label: 'Science', data: [70, 70] }])).toBe(
      'No subject improved over this period. No subject dropped over this period.',
    );
  });

  it('works with the trend data on the Reports page, and with no data', () => {
    expect(buildTrendInsight(performanceTrendData.datasets)).not.toBe('');
    expect(buildTrendInsight([])).toBe('');
  });
});

describe('buildLifeStrategyInsight', () => {
  it('names the strongest and weakest strategy with their completion rates', () => {
    const items = [
      { strategy: 'Lead with observation', impact: 76 },
      { strategy: 'Increase choices', impact: 92 },
      { strategy: 'What would Love do?', impact: 88 },
    ];
    expect(buildLifeStrategyInsight(items)).toBe(
      "Tasks applying 'Increase choices' have the highest completion rate (92%). 'Lead with observation' has the lowest (76%); consider reinforcing it with your students.",
    );
  });

  it('uses a single sentence when there is one strategy or all are tied', () => {
    expect(buildLifeStrategyInsight([{ strategy: 'Increase choices', impact: 80 }])).toBe(
      "Tasks applying 'Increase choices' have a completion rate of 80%.",
    );
    expect(
      buildLifeStrategyInsight([
        { strategy: 'A', impact: 50 },
        { strategy: 'B', impact: 50 },
      ]),
    ).toBe("Tasks applying 'A' and 'B' have a completion rate of 50%.");
  });

  it('returns an empty string for empty or invalid input', () => {
    expect(buildLifeStrategyInsight()).toBe('');
    expect(buildLifeStrategyInsight([{ strategy: 'A', impact: NaN }, { impact: 50 }])).toBe('');
  });
});
