export const PROJECT_PARAM = 'bmProject';
export const STATUS_START_PARAM = 'statusStartDate';
export const STATUS_END_PARAM = 'statusEndDate';
export const KPI_START_PARAM = 'kpiStartDate';
export const KPI_END_PARAM = 'kpiEndDate';
export const KPI_TREND_PARAM = 'kpiTrendDays';
export const DEFAULT_KPI_TREND_DAYS = 30;
const KPI_TREND_DAYS = [7, 30, 90];
const PROJECT_ID = /^[0-9a-fA-F]{24}$/;

export function updateDashboardQuery(history, updates) {
  const { pathname, search, hash, state } = history.location;
  const params = new URLSearchParams(search);
  Object.entries(updates).forEach(([key, values]) => {
    params.delete(key);
    values.forEach(value => params.append(key, value));
  });
  const nextSearch = params.toString();
  const next = nextSearch ? `?${nextSearch}` : '';
  if (next !== search) history.push({ pathname, search: next, hash, state });
}

export function readProjectIds(search) {
  return [...new Set(new URLSearchParams(search).getAll(PROJECT_PARAM).filter(Boolean))];
}

export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= days[month - 1];
}

export function validateKpiFilters({ startDate, endDate, trendDays }) {
  if (!KPI_TREND_DAYS.includes(trendDays)) return 'Choose a 7, 30, or 90 day trend window.';
  if (!startDate && !endDate) return null;
  if (!validDate(startDate) || !validDate(endDate) || startDate > endDate) {
    return 'Enter both valid dates with the start date on or before the end date.';
  }
  const today = new Date().toISOString().slice(0, 10);
  if (startDate > today || endDate > today) {
    return 'KPI reporting dates cannot be in the future.';
  }
  return null;
}

export function readKpiFilters(search) {
  const params = new URLSearchParams(search);
  const starts = params.getAll(KPI_START_PARAM);
  const ends = params.getAll(KPI_END_PARAM);
  const trends = params.getAll(KPI_TREND_PARAM);
  const startDate = starts[0] || '';
  const endDate = ends[0] || '';
  const trendDays = trends.length ? Number(trends[0]) : DEFAULT_KPI_TREND_DAYS;
  const invalid =
    starts.length > 1 ||
    ends.length > 1 ||
    trends.length > 1 ||
    (starts.length === 1 && !starts[0]) ||
    (ends.length === 1 && !ends[0]) ||
    (trends.length === 1 && !['7', '30', '90'].includes(trends[0])) ||
    validateKpiFilters({ startDate, endDate, trendDays });
  if (invalid) {
    return {
      startDate: '',
      endDate: '',
      trendDays: DEFAULT_KPI_TREND_DAYS,
      error: 'Saved KPI filters are invalid. Enter a complete valid range and apply, or reset.',
    };
  }
  return { startDate, endDate, trendDays, error: '' };
}

// Each object matches the backend's single-project query; it does not authorize or send requests.
export function buildKpiRequestParams({ projectIds, hasProjectSelection, filters }) {
  if (!Array.isArray(projectIds) || typeof hasProjectSelection !== 'boolean') {
    throw new Error('Project selection is invalid.');
  }
  if (
    (!hasProjectSelection && projectIds.length) ||
    (hasProjectSelection &&
      (!projectIds.length ||
        projectIds.some(id => typeof id !== 'string' || !PROJECT_ID.test(id)) ||
        new Set(projectIds.map(id => id.toLowerCase())).size !== projectIds.length))
  ) {
    throw new Error('Project selection is invalid.');
  }
  if (!filters || validateKpiFilters(filters) || !filters.startDate || !filters.endDate) {
    throw new Error('A valid complete KPI reporting period and trend window are required.');
  }
  return (hasProjectSelection ? projectIds : ['all']).map(projectId => ({
    projectId,
    startDate: filters.startDate,
    endDate: filters.endDate,
    trendDays: String(filters.trendDays),
  }));
}

export function readStatusDates(search) {
  const params = new URLSearchParams(search);
  const starts = params.getAll(STATUS_START_PARAM);
  const ends = params.getAll(STATUS_END_PARAM);
  if (
    starts.length > 1 ||
    ends.length > 1 ||
    (starts.length === 1 && !validDate(starts[0])) ||
    (ends.length === 1 && !validDate(ends[0]))
  ) {
    return { start: '', end: '' };
  }
  const start = starts.length === 1 && validDate(starts[0]) ? starts[0] : '';
  const end = ends.length === 1 && validDate(ends[0]) ? ends[0] : '';
  if (start && end && start > end) return { start: '', end: '' };
  return { start, end };
}
