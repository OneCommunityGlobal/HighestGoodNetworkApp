// Teaching strategy effectiveness levels. The chart legend shows these same cut-offs,
// so a bar's color always matches the legend.
export const STRATEGY_COLORS = {
  highlyEffective: '#10b981',
  effective: '#3b82f6',
  needsImprovement: '#ef4444',
};

export function getStrategyColor(value) {
  const num = Number(value);
  if (Number.isFinite(num) && num >= 85) return STRATEGY_COLORS.highlyEffective;
  if (Number.isFinite(num) && num >= 70) return STRATEGY_COLORS.effective;
  return STRATEGY_COLORS.needsImprovement;
}

// Returns a copy of the chart data with each bar colored from its value.
export function withStrategyColors(chart) {
  if (!chart || !Array.isArray(chart.datasets)) return chart;
  return {
    ...chart,
    datasets: chart.datasets.map(dataset => ({
      ...dataset,
      backgroundColor: (dataset.data || []).map(getStrategyColor),
    })),
  };
}

// Direction of a metric change: an increase is positive, a decrease negative, no change neutral.
export function getChangeType(change) {
  if (typeof change !== 'number' || Number.isNaN(change) || change === 0) return 'neutral';
  return change > 0 ? 'positive' : 'negative';
}

const LOW_COMPLETION = 70;
const LOW_SCORE = 60;
const SUPPORT_LIMIT = 5;

export function getStudentsNeedingSupport(students) {
  if (!Array.isArray(students)) return [];
  const flagged = [];
  students.forEach(student => {
    if (typeof student?.id !== 'string' || !student.id.trim()) return;
    const { completionRate, overdue, lowestScore } = student;
    const reasons = [];
    if (Number.isFinite(completionRate) && completionRate >= 0 && completionRate < LOW_COMPLETION) {
      reasons.push(`Low completion rate (${Number(completionRate.toFixed(1))}%)`);
    }
    if (Number.isInteger(overdue) && overdue > 0) {
      reasons.push(`${overdue} overdue task${overdue === 1 ? '' : 's'}`);
    }
    if (Number.isFinite(lowestScore) && lowestScore >= 0 && lowestScore < LOW_SCORE) {
      reasons.push(`Score below 60% (${Number(lowestScore.toFixed(1))}%)`);
    }
    if (reasons.length) {
      const name = typeof student.name === 'string' && student.name.trim();
      flagged.push({ id: student.id, name: name || 'Unnamed student', reasons });
    }
  });
  return flagged
    .sort((a, b) => b.reasons.length - a.reasons.length || a.name.localeCompare(b.name))
    .slice(0, SUPPORT_LIMIT);
}
