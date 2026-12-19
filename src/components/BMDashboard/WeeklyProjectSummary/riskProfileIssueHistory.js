const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Every UTC day from startISO to endISO (YYYY-MM-DD), inclusive.
// UTC days have no DST shifts, so stepping by a fixed day length is exact.
export function buildDateRange(startISO, endISO) {
  const dates = [];
  const startMs = Date.parse(`${startISO}T00:00:00Z`);
  const endMs = Date.parse(`${endISO}T00:00:00Z`);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return dates;
  for (let dayMs = startMs; dayMs <= endMs; dayMs += MS_PER_DAY) {
    dates.push(new Date(dayMs).toISOString().slice(0, 10));
  }
  return dates;
}

// Open issue count on each day of the window: a running total of the API's per-day
// counts (dailyIssueCounts: [{ date, issues }]). Earlier days fold into the first point
// and the last point always equals the project's total, so it matches the bar chart.
// Returns null when the API sends no daily counts, so callers keep the snapshot.
export function buildIssueHistory(startISO, endISO, total, dailyIssueCounts) {
  if (!Array.isArray(dailyIssueCounts) || total === null || total === undefined) return null;
  const dates = buildDateRange(startISO, endISO);
  if (!dates.length) return null;
  const daily = dailyIssueCounts
    .map(d => ({ date: d?.date, issues: Number(d?.issues) || 0 }))
    .filter(d => d.date)
    .sort((a, b) => a.date.localeCompare(b.date));
  const dailySum = daily.reduce((sum, d) => sum + d.issues, 0);
  let running = Math.max(0, total - dailySum);
  let next = 0;
  return dates.map((date, idx) => {
    while (next < daily.length && daily[next].date <= date) {
      running += daily[next].issues;
      next += 1;
    }
    return { date, totalOpenIssues: idx === dates.length - 1 ? total : running };
  });
}
