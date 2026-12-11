const costFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

// "$12,345" (whole dollars, thousands separators)
export const formatCost = value => costFormatter.format(Number(value) || 0);

// Tooltip lines under the issue title: how long it has been open and what it cost.
export const buildIssueTooltipLines = issue => {
  if (!issue) return [];
  const lines = [];
  if (Number.isFinite(Number(issue.daysOpen)) && issue.daysOpen !== null) {
    lines.push(`Days open: ${Number(issue.daysOpen)}`);
  }
  if (Number.isFinite(Number(issue.totalCost)) && issue.totalCost !== null) {
    lines.push(`Total cost: ${formatCost(issue.totalCost)}`);
  }
  return lines;
};
