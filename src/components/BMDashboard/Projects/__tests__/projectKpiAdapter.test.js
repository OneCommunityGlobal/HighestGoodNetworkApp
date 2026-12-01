import { adaptProjectKpiReport } from '../projectKpiAdapter';
import { projectKpiReport, reportingPeriod } from './projectKpiFixtures';

describe('adaptProjectKpiReport', () => {
  it('adapts all eight verified metric keys without treating partial data as verified', () => {
    const report = projectKpiReport();
    const original = JSON.stringify(report);
    const cards = adaptProjectKpiReport(report, { reportingPeriod });
    expect(Object.keys(cards)).toEqual([
      'hours',
      'materialsCost',
      'equipmentCost',
      'wastePercentage',
      'members',
      'rentals',
      'mostBoughtMaterial',
      'stockHealth',
    ]);
    expect(cards.hours.value).toBe(0);
    expect(cards.hours.unit).toBe('hours');
    expect(cards.hours.dataExplanation).toContain('2024-03-31 to 2024-03-31 (UTC)');
    expect(cards.materialsCost).toMatchObject({
      value: 12,
      unit: null,
      dataExplanation: expect.stringContaining('not verified spending'),
      trend: null,
      comparisons: null,
    });
    expect(cards.materialsCost.dataExplanation).toContain('unknown currencies');
    expect(cards.equipmentCost).toMatchObject({
      value: null,
      unavailableReason: 'Equipment prices are unavailable.',
    });
    expect(cards.wastePercentage.value).toBeNull();
    expect(cards.members).toMatchObject({
      value: 2,
      dataExplanation: 'Snapshot time not provided.',
    });
    expect(cards.rentals.value).toBeNull();
    expect(cards.mostBoughtMaterial.value).toBe('Wood (3 approved requests)');
    expect(cards.mostBoughtMaterial.unit).toBeNull();
    expect(cards.stockHealth.value).toBe('2 healthy, 1 low, 0 critical, 1 unknown');
    expect(cards.stockHealth.dataExplanation).toContain('Snapshot time not provided.');
    expect(cards.stockHealth.dataExplanation).not.toContain('Reporting period:');
    expect(cards.stockHealth.alertNotice).toBe(
      'Alerts unavailable: Project-specific reorder thresholds are not available.',
    );
    expect(JSON.stringify(report)).toBe(original);
  });

  it.each([7, 30, 90])('maps the actual %i-day series and comparison percentages', days => {
    const source = projectKpiReport();
    const cards = adaptProjectKpiReport(source, { trendDays: days, reportingPeriod });
    expect(cards.hours.trend.days).toBe(days);
    expect(cards.hours.trend.points).toHaveLength(days);
    expect(cards.hours.trend.points[0]).toEqual({
      date: source.metrics.hours.trend.series[days][0].date,
      value: 0,
    });
    expect(cards.hours.trend.points[days - 1].date).toBe('2024-03-31');
    expect(cards.hours.comparisons).toEqual({ wow: 0, mom: -100 });
  });

  it('keeps recorded zero and turns unknown or incomplete points into gaps', () => {
    const source = projectKpiReport();
    source.metrics.hours.trend.series[7][1] = {
      date: source.metrics.hours.trend.series[7][1].date,
      value: null,
      complete: false,
    };
    source.metrics.hours.trend.series[7][2].complete = false;
    const points = adaptProjectKpiReport(source).hours.trend.points;
    expect(points[0].value).toBe(0);
    expect(points[1].value).toBeNull();
    expect(points[2].value).toBeNull();
    expect(points[3].value).toBe(0);
    expect(adaptProjectKpiReport(source).hours.comparisons).toEqual({ wow: null, mom: null });
  });

  it('suppresses partial trends and comparisons, even if a response includes them', () => {
    const source = projectKpiReport();
    source.metrics.hours.availability = 'PARTIAL';
    source.metrics.hours.unavailableReason = 'Some dates have no records.';
    const hours = adaptProjectKpiReport(source).hours;
    expect(hours.value).toBe(0);
    expect(hours.dataExplanation).toContain('Partial data: Some dates have no records.');
    expect(hours.trend).toBeNull();
    expect(hours.comparisons).toBeNull();
  });

  it('does not expose partial values without an explanation', () => {
    const source = projectKpiReport();
    source.metrics.materialsCost.unavailableReason = null;
    expect(adaptProjectKpiReport(source).materialsCost.value).toBeNull();
  });

  it.each([undefined, null, {}, { metrics: null }])(
    'returns unavailable values for a missing report or metric: %p',
    report => {
      const cards = adaptProjectKpiReport(report);
      Object.values(cards).forEach(card => {
        expect(card.value).toBeNull();
        expect(card.unavailableReason).toBe('Data is not available.');
      });
    },
  );

  it('never displays stale values attached to unavailable or unrecognized states', () => {
    const source = projectKpiReport();
    source.metrics.equipmentCost.value = 600;
    source.metrics.rentals = { value: 4, availability: 'STALE', unavailableReason: 'Out of date.' };
    source.metrics.hours.value = '10';
    const cards = adaptProjectKpiReport(source);
    expect(cards.equipmentCost.value).toBeNull();
    expect(cards.rentals.value).toBeNull();
    expect(cards.rentals.dataExplanation).toBe('Unrecognized availability state: Out of date.');
    expect(cards.hours.value).toBeNull();
  });

  it('supports AVAILABLE and CURRENT_ONLY while labeling unspecified snapshot time', () => {
    const source = projectKpiReport();
    source.metrics.hours.availability = 'AVAILABLE';
    const cards = adaptProjectKpiReport(source);
    expect(cards.hours.value).toBe(0);
    expect(cards.hours.dataExplanation).toBe('Measurement time not provided.');
    expect(cards.hours.trend.points).toHaveLength(7);
    expect(cards.hours.comparisons).toEqual({ wow: 0, mom: -100 });
    expect(cards.members.trend).toBeNull();
    expect(cards.members.comparisons).toBeNull();
  });

  it('uses only supplied periods and does not infer a report period', () => {
    const source = projectKpiReport();
    expect(adaptProjectKpiReport(source).hours.dataExplanation).toBe(
      'Reporting period dates not provided.',
    );
    expect(
      adaptProjectKpiReport(source, { reportingPeriod: { ...reportingPeriod, timezone: 'PST' } })
        .hours.dataExplanation,
    ).toBe('Reporting period dates not provided.');
  });

  it('does not invent missing trend points or comparison percentages', () => {
    const source = projectKpiReport();
    source.metrics.hours.trend.series[7].splice(1, 1);
    source.metrics.hours.comparisons.mom.percentageChange = null;
    const cards = adaptProjectKpiReport(source);
    expect(cards.hours.trend).toBeNull();
    expect(cards.hours.comparisons).toEqual({ wow: null, mom: null });
  });

  it('does not report a percentage for an undefined zero baseline or incomplete comparison', () => {
    const source = projectKpiReport();
    source.metrics.hours.comparisons.wow = { current: 4, previous: 0, percentageChange: 50 };
    source.metrics.hours.comparisons.mom = { current: null, previous: 5, percentageChange: -20 };
    expect(adaptProjectKpiReport(source).hours.comparisons).toEqual({ wow: null, mom: null });
  });

  it('suppresses a trend whose end date does not match the supplied report period', () => {
    const source = projectKpiReport();
    const otherPeriod = { ...reportingPeriod, startDate: '2024-03-30', endDate: '2024-03-30' };
    expect(adaptProjectKpiReport(source, { reportingPeriod: otherPeriod }).hours).toMatchObject({
      value: null,
      unavailableReason: 'KPI trend dates do not match the supplied reporting period.',
    });
  });

  it('suppresses a trend with invalid dates, unexpected timezone or unsupported window', () => {
    const source = projectKpiReport();
    source.metrics.hours.trend.series[7][2].date = '2024-02-30';
    expect(adaptProjectKpiReport(source).hours.trend).toBeNull();
    source.metrics.hours.trend.timezone = 'local';
    expect(adaptProjectKpiReport(source, { trendDays: 30 }).hours.trend).toBeNull();
    expect(adaptProjectKpiReport(source, { trendDays: 14 }).hours.trend).toBeNull();
  });

  it('does not treat unknown alert data as healthy or invent a severity', () => {
    const source = projectKpiReport();
    source.metrics.stockHealth.alerts = { availability: 'UNKNOWN' };
    const stock = adaptProjectKpiReport(source).stockHealth;
    expect(stock.alertNotice).toBeNull();
    expect(stock.status).toBeUndefined();
  });

  it('rejects malformed structured material and stock values', () => {
    const source = projectKpiReport();
    source.metrics.mostBoughtMaterial.value = { name: 'Wood', quantity: 3 };
    source.metrics.stockHealth.value.unknown = null;
    const cards = adaptProjectKpiReport(source);
    expect(cards.mostBoughtMaterial.value).toBeNull();
    expect(cards.stockHealth.value).toBeNull();
  });

  it('rejects invalid numbers instead of treating them as verified measurements', () => {
    const source = projectKpiReport();
    source.metrics.hours.value = -1;
    source.metrics.wastePercentage = {
      ...source.metrics.hours,
      value: 101,
      unit: '%',
    };
    source.metrics.members.value = 1.5;
    const cards = adaptProjectKpiReport(source);
    expect(cards.hours).toMatchObject({
      value: null,
      unavailableReason: 'The KPI value is invalid.',
    });
    expect(cards.wastePercentage.value).toBeNull();
    expect(cards.members.value).toBeNull();
  });
});
