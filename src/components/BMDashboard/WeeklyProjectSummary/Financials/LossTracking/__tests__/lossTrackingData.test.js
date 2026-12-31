import { describe, it, expect } from 'vitest';
import {
  buildLossRecords,
  filterLossRecords,
  totalLoss,
  lossByCategory,
  lossByProject,
  lossByMonth,
  formatMonthLabel,
  formatCurrency,
} from '../lossTrackingData';

const records = [
  { date: '2024-01', project: 'A', category: 'Materials', cost: 100 },
  { date: '2024-01', project: 'B', category: 'Labor', cost: 50 },
  { date: '2024-02', project: 'A', category: 'Waste', cost: 30 },
  { date: '2024-03', project: 'B', category: 'Materials', cost: 20 },
];

describe('lossTrackingData', () => {
  describe('buildLossRecords', () => {
    const waste = (date, quantityWasted) => ({ date, quantityWasted });
    const material = overrides => ({
      project: { name: 'A' },
      itemType: { name: 'Brick' },
      purchaseRecord: [],
      updateRecord: [waste('2026-11-30T23:30:00.000Z', 4)],
      ...overrides,
    });

    it('prices waste at the average price paid in approved purchases', () => {
      const purchaseRecord = [
        { status: 'Approved', quantity: 10, unitPrice: 2 },
        { status: 'Approved', quantity: 30, unitPrice: 6 },
        { status: 'Approved', quantity: 500, unitPrice: 0 },
        { status: 'Pending', quantity: 100, unitPrice: 90 },
      ];
      expect(buildLossRecords([material({ purchaseRecord })])).toEqual({
        records: [{ date: '2026-11', project: 'A', category: 'Materials', cost: 20 }],
        unpricedCount: 0,
      });
    });

    it('falls back to the material type price when purchases have none', () => {
      const { records: built } = buildLossRecords([
        material({
          itemType: { name: 'Brick', unitPrice: 3 },
          purchaseRecord: [{ status: 'Approved', quantity: 10, unitPrice: 0 }],
        }),
      ]);
      expect(built).toEqual([expect.objectContaining({ cost: 12 })]);
    });

    it('counts waste without any price instead of showing it as $0', () => {
      expect(buildLossRecords([material()])).toEqual({ records: [], unpricedCount: 1 });
    });

    it('ignores empty or invalid waste and tolerates missing references', () => {
      const itemType = { unitPrice: 1 };
      const updateRecord = [waste('2026-01-01', 0), waste('2026-01-01', -2), waste('bad', 5)];
      expect(buildLossRecords([material({ itemType, updateRecord })]).records).toEqual([]);
      expect(buildLossRecords([{ project: null, itemType: null }]).records).toEqual([]);
      expect(buildLossRecords([material({ itemType, project: null })]).records[0].project).toBe(
        'Unknown project',
      );
    });
  });

  it('filters by project and month range', () => {
    expect(filterLossRecords(records, { project: 'A' })).toHaveLength(2);
    expect(filterLossRecords(records, { startMonth: '2024-02' })).toHaveLength(2);
    expect(filterLossRecords(records, { endMonth: '2024-01' })).toHaveLength(2);
    expect(
      filterLossRecords(records, { project: 'B', startMonth: '2024-02', endMonth: '2024-03' }),
    ).toEqual([records[3]]);
    expect(filterLossRecords(records)).toHaveLength(4);
  });

  it('totals the cost', () => {
    expect(totalLoss(records)).toBe(200);
    expect(totalLoss([])).toBe(0);
  });

  it('groups by category in a fixed order with shares', () => {
    expect(lossByCategory(records)).toEqual([
      { name: 'Materials', value: 120, share: 60 },
      { name: 'Labor', value: 50, share: 25 },
      { name: 'Waste', value: 30, share: 15 },
    ]);
  });

  it('groups by project, largest first', () => {
    expect(lossByProject(records)).toEqual([
      { name: 'A', value: 130, share: 65 },
      { name: 'B', value: 70, share: 35 },
    ]);
  });

  it('groups by month in date order with readable labels', () => {
    expect(lossByMonth(records)).toEqual([
      { month: '2024-01', label: 'Jan 24', value: 150 },
      { month: '2024-02', label: 'Feb 24', value: 30 },
      { month: '2024-03', label: 'Mar 24', value: 20 },
    ]);
  });

  it('shows months without losses as zero, across years', () => {
    const sparse = [
      { date: '2025-11', cost: 5 },
      { date: '2026-02', cost: 7 },
    ];
    expect(lossByMonth(sparse).map(({ month, value }) => [month, value])).toEqual([
      ['2025-11', 5],
      ['2025-12', 0],
      ['2026-01', 0],
      ['2026-02', 7],
    ]);
  });

  it('returns empty groups and zero shares for no records', () => {
    expect(lossByCategory([])).toEqual([]);
    expect(lossByProject([])).toEqual([]);
    expect(lossByMonth([])).toEqual([]);
  });

  it('formats month labels and currency', () => {
    expect(formatMonthLabel('2024-12')).toBe('Dec 24');
    expect(formatCurrency(1234.6)).toBe('$1,235');
  });
});
