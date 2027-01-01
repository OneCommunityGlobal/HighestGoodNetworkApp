import { describe, it, expect } from 'vitest';
import { formatCost, buildIssueTooltipLines } from '../issueChartFormat';

describe('issueChartFormat', () => {
  it('formats costs in whole dollars with separators', () => {
    expect(formatCost(12345)).toBe('$12,345');
    expect(formatCost(0)).toBe('$0');
    expect(formatCost(undefined)).toBe('$0');
  });

  it('shows days open and total cost in the tooltip', () => {
    expect(buildIssueTooltipLines({ daysOpen: 742, totalCost: 12345 })).toEqual([
      'Days open: 742',
      'Total cost: $12,345',
    ]);
  });

  it('leaves out values the issue does not have', () => {
    expect(buildIssueTooltipLines({ daysOpen: 5 })).toEqual(['Days open: 5']);
    expect(buildIssueTooltipLines(undefined)).toEqual([]);
  });
});
