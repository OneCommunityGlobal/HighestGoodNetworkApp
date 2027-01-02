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

// Life strategy impact levels, using the same ranges as the chart legend.
export const IMPACT_COLORS = {
  veryGood: '#10b981',
  good: '#84cc16',
  moderate: '#f59e0b',
  low: '#ef4444',
};

export function getImpactColor(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return IMPACT_COLORS.low;
  if (num >= 85) return IMPACT_COLORS.veryGood;
  if (num >= 70) return IMPACT_COLORS.good;
  if (num >= 50) return IMPACT_COLORS.moderate;
  return IMPACT_COLORS.low;
}

// Returns a copy of the chart data with each bar colored from its impact value.
export function withImpactColors(chart) {
  if (!chart || !Array.isArray(chart.datasets)) return chart;
  return {
    ...chart,
    datasets: chart.datasets.map(dataset => ({
      ...dataset,
      backgroundColor: (dataset.data || []).map(getImpactColor),
    })),
  };
}

// Direction of a metric change: an increase is positive, a decrease negative, no change neutral.
export function getChangeType(change) {
  if (typeof change !== 'number' || Number.isNaN(change) || change === 0) return 'neutral';
  return change > 0 ? 'positive' : 'negative';
}
