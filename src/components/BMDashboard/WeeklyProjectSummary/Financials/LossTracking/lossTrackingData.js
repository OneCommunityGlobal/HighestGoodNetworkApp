export const LOSS_CATEGORIES = ['Materials', 'Labor', 'Equipment', 'Waste'];

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

// Purchases are often saved with unitPrice 0; the material type's price is used then,
// the same rule the backend uses for material cost.
function getUnitPrice({ purchaseRecord, itemType }) {
  const priced = (purchaseRecord || []).filter(
    ({ status, quantity, unitPrice }) => status === 'Approved' && quantity > 0 && unitPrice > 0,
  );
  const quantity = priced.reduce((sum, record) => sum + record.quantity, 0);
  if (quantity > 0) {
    return priced.reduce((sum, record) => sum + record.quantity * record.unitPrice, 0) / quantity;
  }
  return itemType?.unitPrice > 0 ? itemType.unitPrice : 0;
}

/**
 * Turn material waste into loss records: wasted quantity x average unit price paid.
 * Waste without any known price is counted, not reported as a $0 loss.
 */
export function buildLossRecords(materials) {
  const records = [];
  let unpricedCount = 0;
  materials.forEach(material => {
    const unitPrice = getUnitPrice(material);
    (material.updateRecord || []).forEach(({ date, quantityWasted }) => {
      const wasted = Number(quantityWasted) || 0; // missing or invalid counts as no waste
      const wastedOn = new Date(date);
      if (wasted <= 0 || Number.isNaN(wastedOn.getTime())) return;
      if (unitPrice === 0) {
        unpricedCount += 1;
        return;
      }
      records.push({
        date: wastedOn.toISOString().slice(0, 7),
        project: material.project?.name || 'Unknown project',
        category: 'Materials',
        cost: wasted * unitPrice,
      });
    });
  });
  return { records, unpricedCount };
}

const toMonth = value => (value ? String(value).slice(0, 7) : '');

/** Keep records for the selected project and month range ('YYYY-MM'). */
export function filterLossRecords(records, filters = {}) {
  const project = filters.project || 'All';
  const start = toMonth(filters.startMonth);
  const end = toMonth(filters.endMonth);
  return records.filter(record => {
    const projectMatches = project === 'All' || record.project === project;
    const afterStart = start === '' || record.date >= start;
    const beforeEnd = end === '' || record.date <= end;
    return projectMatches && afterStart && beforeEnd;
  });
}

export function totalLoss(records) {
  return records.reduce((sum, record) => sum + record.cost, 0);
}

function sumBy(records, getKey) {
  const totals = new Map();
  records.forEach(record => {
    const key = getKey(record);
    totals.set(key, (totals.get(key) || 0) + record.cost);
  });
  return totals;
}

// "share" is the percentage of the total (named share, not percent, so it
// doesn't clash with the percent field Recharts adds to pie slices).
function withShare(entries, total) {
  return entries.map(([name, value]) => ({
    name,
    value,
    share: total > 0 ? Math.round((value / total) * 1000) / 10 : 0,
  }));
}

export function lossByCategory(records) {
  const totals = sumBy(records, record => record.category);
  const ordered = LOSS_CATEGORIES.filter(category => totals.has(category)).map(category => [
    category,
    totals.get(category),
  ]);
  return withShare(ordered, totalLoss(records));
}

export function lossByProject(records) {
  const totals = sumBy(records, record => record.project);
  return withShare([...totals.entries()], totalLoss(records)).sort((a, b) => b.value - a.value);
}

export function formatMonthLabel(month) {
  const [year, monthNumber] = month.split('-');
  return `${MONTH_LABELS[Number(monthNumber) - 1]} ${year.slice(2)}`;
}

function nextMonth(month) {
  const [year, monthNumber] = month.split('-').map(Number);
  return monthNumber === 12
    ? `${year + 1}-01`
    : `${year}-${String(monthNumber + 1).padStart(2, '0')}`;
}

/** Every month from the first to the last loss, so gaps show as $0 on the time axis. */
export function lossByMonth(records) {
  const totals = sumBy(records, record => record.date);
  const recorded = [...totals.keys()].sort((a, b) => a.localeCompare(b));
  const last = recorded.at(-1);
  const months = [];
  for (let month = recorded[0]; month && month <= last; month = nextMonth(month)) {
    months.push({ month, label: formatMonthLabel(month), value: totals.get(month) || 0 });
  }
  return months;
}

export function formatCurrency(value) {
  return `$${Math.round(value).toLocaleString('en-US')}`;
}
