// Lowest score still counted as a strength (the Good status cut-off).
const STRONG_MIN = 70;

const joinNames = names =>
  names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];

/** Insight from the subject table: the two strongest and the two weakest subjects. */
export function buildStrengthsInsight(rows = []) {
  const valid = rows.filter(row => Number.isFinite(row?.performance));
  if (valid.length === 0) return '';
  const sorted = [...valid].sort((a, b) => b.performance - a.performance);
  if (sorted.length === 1) {
    return `Your performance in ${sorted[0].subject} is ${sorted[0].performance}%.`;
  }
  const count = Math.max(1, Math.min(2, Math.floor(sorted.length / 2)));
  const strongest = sorted
    .slice(0, count)
    .filter(row => row.performance >= STRONG_MIN)
    .map(row => row.subject);
  const weakest = sorted
    .slice(-count)
    .reverse()
    .filter(row => row.performance < STRONG_MIN)
    .map(row => row.subject);
  const parts = [];
  if (strongest.length > 0) parts.push(`You excel in ${joinNames(strongest)}.`);
  if (weakest.length > 0) {
    parts.push(`Consider focusing extra effort on ${joinNames(weakest)}.`);
  }
  return parts.join(' ');
}

/** Insight from the trend chart: the biggest improvement and the biggest drop (first vs last point). */
export function buildTrendInsight(datasets = []) {
  const changes = datasets
    .filter(set => Array.isArray(set?.data) && set.data.length >= 2)
    .map(set => ({ label: set.label, change: set.data[set.data.length - 1] - set.data[0] }));
  if (changes.length === 0) return '';
  const sorted = [...changes].sort((a, b) => b.change - a.change);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  const improved =
    best.change > 0
      ? `${best.label} improved the most over this period (+${best.change} points).`
      : 'No subject improved over this period.';
  const dropped =
    worst.change < 0
      ? ` ${worst.label} dropped the most (${worst.change} points); consider extra support there.`
      : ' No subject dropped over this period.';
  return improved + dropped;
}

/**
 * Insight from the life strategy impact list: the strategy whose tasks are completed most
 * often and the one completed least often.
 */
export function buildLifeStrategyInsight(strategies = []) {
  const valid = strategies.filter(item => item?.strategy && Number.isFinite(item?.impact));
  if (valid.length === 0) return '';
  const sorted = [...valid].sort((a, b) => b.impact - a.impact);
  const best = sorted[0];
  const worst = sorted.at(-1);
  if (sorted.length === 1 || best.impact === worst.impact) {
    const names = joinNames(sorted.map(item => `'${item.strategy}'`));
    return `Tasks applying ${names} have a completion rate of ${best.impact}%.`;
  }
  return (
    `Tasks applying '${best.strategy}' have the highest completion rate (${best.impact}%). ` +
    `'${worst.strategy}' has the lowest (${worst.impact}%); consider reinforcing it with your students.`
  );
}
