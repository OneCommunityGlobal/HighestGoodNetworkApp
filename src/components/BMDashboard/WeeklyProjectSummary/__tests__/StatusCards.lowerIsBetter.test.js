import { describe, it, expect } from 'vitest';
import { buildStatusCards } from '../StatusCards';
import {
  LOWER_IS_BETTER_METRICS,
  PROJECT_STATUS_GOOD_COLOR,
  PROJECT_STATUS_BAD_COLOR,
} from '../projectStatusTrend';

const metric = percentageChange => ({
  value: 10,
  comparisonType: 'PERIOD_COMPARABLE',
  percentageChange,
});

const buttons = [
  { title: 'Total Projects', metricKey: 'totalProjects' },
  { title: 'Delayed Projects', metricKey: 'delayedProjects' },
  { title: 'Material Wasted', metricKey: 'materialWasted' },
  { title: 'Avg Project Duration', metricKey: 'avgProjectDuration' },
];

const metrics = {
  totalProjects: metric(0.16),
  delayedProjects: metric(-0.18),
  materialWasted: metric(0.14),
  avgProjectDuration: metric(0.13),
};

const colorOf = (cards, key) => cards.find(card => card.metricKey === key).changeColor;

describe('buildStatusCards change colors', () => {
  it('Project Status: a decrease is good for lower-is-better metrics', () => {
    const cards = buildStatusCards(buttons, metrics, 'Week Over Week', LOWER_IS_BETTER_METRICS);
    expect(colorOf(cards, 'totalProjects')).toBe(PROJECT_STATUS_GOOD_COLOR); // +16% good
    expect(colorOf(cards, 'delayedProjects')).toBe(PROJECT_STATUS_GOOD_COLOR); // -18% good
    expect(colorOf(cards, 'materialWasted')).toBe(PROJECT_STATUS_BAD_COLOR); // +14% bad
    expect(colorOf(cards, 'avgProjectDuration')).toBe(PROJECT_STATUS_BAD_COLOR); // +13% bad
  });

  it('other card groups (e.g. Financials) keep increase = good by default', () => {
    const cards = buildStatusCards(buttons, metrics, 'Week Over Week');
    expect(colorOf(cards, 'delayedProjects')).toBe(PROJECT_STATUS_BAD_COLOR); // -18% red
    expect(colorOf(cards, 'materialWasted')).toBe(PROJECT_STATUS_GOOD_COLOR); // +14% green
  });
});
