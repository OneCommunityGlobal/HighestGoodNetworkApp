export const KPI_METRIC_KEYS = [
  'hours',
  'materialsCost',
  'equipmentCost',
  'wastePercentage',
  'members',
  'rentals',
  'mostBoughtMaterial',
  'stockHealth',
];
const TREND_DAYS = [7, 30, 90];
const DAY_MS = 86400000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_REASON = 'Data is not available.';

function isDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isReportingPeriod(period) {
  return (
    period?.timezone === 'UTC' &&
    isDate(period.startDate) &&
    isDate(period.endDate) &&
    period.startDate <= period.endDate
  );
}

function periodDescription(period) {
  if (isReportingPeriod(period)) {
    return `Reporting period: ${period.startDate} to ${period.endDate} (UTC).`;
  }
  return 'Reporting period dates not provided.';
}

function displayValue(key, value) {
  if (key === 'mostBoughtMaterial') {
    if (
      typeof value?.name !== 'string' ||
      !value.name.trim() ||
      !Number.isSafeInteger(value.approvedRequestCount) ||
      value.approvedRequestCount < 0
    ) {
      return null;
    }
    return `${value.name.trim()} (${value.approvedRequestCount} approved requests)`;
  }
  if (key === 'stockHealth') {
    const categories = ['healthy', 'low', 'critical', 'unknown'];
    if (
      !value ||
      !categories.every(category => Number.isSafeInteger(value[category]) && value[category] >= 0)
    ) {
      return null;
    }
    return categories.map(category => `${value[category]} ${category}`).join(', ');
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  if (key === 'members' && !Number.isSafeInteger(value)) return null;
  if (key === 'wastePercentage' && value > 100) return null;
  return value;
}

function mapTrend(key, trend, days) {
  if (!TREND_DAYS.includes(days) || trend?.timezone !== 'UTC') return null;
  const series = trend.series?.[days];
  if (!Array.isArray(series) || series.length !== days) return null;
  if (
    !series.every((point, index) => {
      if (!point || !isDate(point.date)) return false;
      if (!index) return true;
      return (
        Date.parse(`${point.date}T00:00:00.000Z`) -
          Date.parse(`${series[index - 1].date}T00:00:00.000Z`) ===
        DAY_MS
      );
    })
  ) {
    return null;
  }
  return {
    days,
    points: series.map(point => {
      const value = point.complete === true ? displayValue(key, point.value) : null;
      return { date: point.date, value: typeof value === 'number' ? value : null };
    }),
  };
}

function mapComparisons(comparisons, trend) {
  return Object.fromEntries(
    ['wow', 'mom'].map(period => {
      const { current, previous, percentageChange } = comparisons?.[period] || {};
      const window = period === 'wow' ? 7 : 30;
      const relevantPoints = trend?.points.slice(-window * 2) || [];
      const valid =
        Number.isFinite(current) &&
        current >= 0 &&
        Number.isFinite(previous) &&
        previous >= 0 &&
        Number.isFinite(percentageChange) &&
        (previous !== 0 || (current === 0 && percentageChange === 0)) &&
        relevantPoints.every(point => point.value !== null);
      return [period, valid ? percentageChange : null];
    }),
  );
}

function adaptAlert(alerts, metricAvailability) {
  if (alerts === null || alerts === undefined) return {};
  const explanation =
    typeof alerts.explanation === 'string' && alerts.explanation.trim()
      ? alerts.explanation.trim()
      : null;
  const unavailableReason =
    typeof alerts.unavailableReason === 'string' && alerts.unavailableReason.trim()
      ? alerts.unavailableReason.trim()
      : null;
  const unavailable = reason => ({
    alertAvailability: 'UNAVAILABLE',
    alertNotice: `Alerts unavailable: ${reason}`,
    alertDescription: explanation,
  });

  if (alerts.availability === 'UNAVAILABLE') {
    return unavailable(unavailableReason || 'Alert information is not available.');
  }
  if (alerts.availability !== 'AVAILABLE') {
    return unavailable(unavailableReason || 'Alert availability is not recognized.');
  }
  if (!['normal', 'warning', 'critical'].includes(alerts.severity)) {
    return unavailable(unavailableReason || 'Alert severity is not recognized.');
  }
  if (!explanation || unavailableReason) {
    return unavailable(unavailableReason || 'Alert explanation is not available.');
  }
  if (metricAvailability === 'PARTIAL' && alerts.severity === 'normal') {
    return {
      alertAvailability: 'AVAILABLE',
      alertNotice: 'A healthy alert status is not shown because the KPI data is partial.',
      alertDescription: explanation,
    };
  }
  return {
    alertAvailability: 'AVAILABLE',
    status: alerts.severity,
    alertDescription: explanation,
  };
}

function adaptMetric(key, metric, { trendDays, reportingPeriod }) {
  const availability = metric?.availability;
  const alert = adaptAlert(metric?.alerts, availability);
  const suppliedReason =
    typeof metric?.unavailableReason === 'string' && metric.unavailableReason.trim()
      ? metric.unavailableReason.trim()
      : null;
  const allowed = ['AVAILABLE', 'CURRENT_ONLY', 'PERIOD_COMPARABLE', 'PARTIAL'].includes(
    availability,
  );
  const series = metric?.trend?.series?.[trendDays];
  if (
    isReportingPeriod(reportingPeriod) &&
    Array.isArray(series) &&
    series.length &&
    isDate(series[series.length - 1]?.date) &&
    series[series.length - 1].date !== reportingPeriod.endDate
  ) {
    const reason = 'KPI trend dates do not match the supplied reporting period.';
    return {
      value: null,
      availability: 'UNAVAILABLE',
      unavailableReason: reason,
      dataExplanation: reason,
      ...alert,
    };
  }
  const value =
    allowed && (availability !== 'PARTIAL' || suppliedReason)
      ? displayValue(key, metric.value)
      : null;
  if (value === null) {
    let reason = suppliedReason || DEFAULT_REASON;
    if (availability === 'PARTIAL' && !suppliedReason) {
      reason = 'Partial data explanation is not available.';
    } else if (allowed && metric?.value !== null && metric?.value !== undefined) {
      reason = 'The KPI value is invalid.';
    } else if (availability && !allowed && availability !== 'UNAVAILABLE') {
      reason = suppliedReason
        ? `Unrecognized availability state: ${suppliedReason}`
        : 'The KPI availability state is unrecognized.';
    }
    return {
      value: null,
      availability: 'UNAVAILABLE',
      unavailableReason: reason,
      dataExplanation: reason,
      ...alert,
    };
  }

  let context = periodDescription(reportingPeriod);
  if (availability === 'CURRENT_ONLY' || key === 'members' || key === 'stockHealth') {
    context = 'Snapshot time not provided.';
  } else if (availability === 'AVAILABLE') {
    context = 'Measurement time not provided.';
  }
  const partialLabel =
    key === 'materialsCost' ? 'Partial request indicator, not verified spending' : 'Partial data';
  const dataExplanation =
    availability === 'PARTIAL' ? `${partialLabel}: ${suppliedReason} ${context}` : context;
  const comparable = availability === 'PERIOD_COMPARABLE' || availability === 'AVAILABLE';
  const trend = comparable ? mapTrend(key, metric.trend, trendDays) : null;
  const comparisons =
    comparable && series !== undefined && !trend
      ? { wow: null, mom: null }
      : comparable
      ? mapComparisons(metric.comparisons, trend)
      : null;
  return {
    value,
    availability: availability === 'PARTIAL' ? 'PARTIAL' : 'AVAILABLE',
    unit:
      !['mostBoughtMaterial', 'stockHealth'].includes(key) &&
      typeof metric.unit === 'string' &&
      metric.unit.trim()
        ? metric.unit.trim()
        : null,
    dataExplanation,
    ...alert,
    comparisons,
    comparisonContext: comparable ? { wow: 'rolling 7 days', mom: 'rolling 30 days' } : null,
    trend,
  };
}

// Accepts the per-project report returned by the internal KPI service.
export function adaptProjectKpiReport(report, { trendDays = 7, reportingPeriod } = {}) {
  return Object.fromEntries(
    KPI_METRIC_KEYS.map(key => [
      key,
      adaptMetric(key, report?.metrics?.[key], { trendDays, reportingPeriod }),
    ]),
  );
}
