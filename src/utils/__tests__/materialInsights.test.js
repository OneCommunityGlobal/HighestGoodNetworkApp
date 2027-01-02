import {
  calculateMaterialInsights,
  calculateStockRatio,
  calculateSummaryMetrics,
  calculateUsagePercentage,
  formatNumber,
  getClampedUsagePercentage,
  getStockHealthColor,
  getStockHealthIcon,
  getStockHealthLabel,
  getStockHealthStatus,
  getStockHealthTooltip,
  getUsagePercentageTooltip,
} from '../materialInsights';

describe('materialInsights', () => {
  describe('formatNumber', () => {
    it('rounds values to the requested number of decimal places', () => {
      expect(formatNumber(180.60000000000002)).toBe(180.6);
      expect(formatNumber(1.23456, 3)).toBe(1.235);
      expect(formatNumber(12.345, 0)).toBe(12);
    });

    it.each([undefined, null, '12', NaN])('returns null for invalid values: %j', value => {
      expect(formatNumber(value)).toBeNull();
    });
  });

  describe('calculateUsagePercentage', () => {
    it('calculates and rounds the percentage of material used', () => {
      expect(calculateUsagePercentage(25, 40)).toBe(62.5);
      expect(calculateUsagePercentage(1, 3)).toBe(33.33);
    });

    it.each([0, -1, null, undefined])('returns null when bought is %j', bought => {
      expect(calculateUsagePercentage(10, bought)).toBeNull();
    });
  });

  describe('getClampedUsagePercentage', () => {
    it.each([
      [50, 50],
      [0, 0],
      [100, 100],
      [125, 100],
      [-10, 0],
      [null, 0],
      [undefined, 0],
    ])('clamps %j to %j', (value, expected) => {
      expect(getClampedUsagePercentage(value)).toBe(expected);
    });
  });

  describe('calculateStockRatio', () => {
    it('calculates and rounds the available-to-bought ratio', () => {
      expect(calculateStockRatio(25, 40)).toBe(0.63);
      expect(calculateStockRatio(1, 3)).toBe(0.33);
    });

    it.each([0, -1, null, undefined])('returns null when bought is %j', bought => {
      expect(calculateStockRatio(10, bought)).toBeNull();
    });
  });

  describe('stock health display helpers', () => {
    it.each([
      [null, 'no-data'],
      [undefined, 'no-data'],
      [0.2, 'critical'],
      [0.4, 'low'],
      [0.41, 'healthy'],
    ])('classifies a stock ratio of %j as %s', (ratio, expected) => {
      expect(getStockHealthStatus(ratio)).toBe(expected);
    });

    it.each([
      ['healthy', 'green'],
      ['low', 'yellow'],
      ['critical', 'red'],
      ['no-data', 'gray'],
      ['unexpected', 'gray'],
    ])('maps %s status to the %s color', (status, expected) => {
      expect(getStockHealthColor(status)).toBe(expected);
    });

    it.each([
      ['healthy', '✓'],
      ['low', '⚠'],
      ['critical', '✕'],
      ['no-data', '○'],
      ['unexpected', '○'],
    ])('maps %s status to its icon', (status, expected) => {
      expect(getStockHealthIcon(status)).toBe(expected);
    });

    it.each([
      ['healthy', 'Healthy'],
      ['low', 'Low'],
      ['critical', 'Critical'],
      ['no-data', 'No Data'],
      ['unexpected', 'No Data'],
    ])('maps %s status to its display label', (status, expected) => {
      expect(getStockHealthLabel(status)).toBe(expected);
    });
  });

  describe('calculateMaterialInsights', () => {
    it('calculates material metrics and display values from stock fields', () => {
      expect(
        calculateMaterialInsights({
          stockBought: 100,
          stockUsed: 85,
          stockAvailable: 15,
          stockWasted: 4,
          stockHold: 2,
        }),
      ).toEqual({
        bought: 100,
        used: 85,
        available: 15,
        wasted: 4,
        hold: 2,
        usagePct: 85,
        usagePctClamped: 85,
        stockRatio: 0.15,
        stockHealth: 'critical',
        stockHealthColor: 'red',
        stockHealthLabel: 'Critical',
        hasBoughtData: true,
      });
    });

    it('uses safe defaults when material data is missing', () => {
      expect(calculateMaterialInsights()).toEqual({
        bought: 0,
        used: 0,
        available: 0,
        wasted: 0,
        hold: 0,
        usagePct: null,
        usagePctClamped: 0,
        stockRatio: null,
        stockHealth: 'no-data',
        stockHealthColor: 'gray',
        stockHealthLabel: 'No Data',
        hasBoughtData: false,
      });
    });
  });

  describe('calculateSummaryMetrics', () => {
    it('returns zeroed summary metrics for an empty collection', () => {
      expect(calculateSummaryMetrics()).toEqual({
        totalMaterials: 0,
        lowStockCount: 0,
        lowStockPercentage: 0,
        overUsageCount: 0,
        overUsagePercentage: 0,
        onHoldCount: 0,
        usageThreshold: 80,
      });
      expect(calculateSummaryMetrics([])).toEqual(calculateSummaryMetrics());
    });

    it('counts low stock, over-usage, and on-hold materials', () => {
      expect(
        calculateSummaryMetrics([
          { stockBought: 100, stockUsed: 80, stockAvailable: 40 },
          { stockBought: 100, stockUsed: 81, stockAvailable: 20, stockHold: 3 },
          { stockBought: 0, stockUsed: 10, stockAvailable: 0, stockHold: 1 },
          { stockBought: 50, stockUsed: 0, stockAvailable: 50 },
        ]),
      ).toEqual({
        totalMaterials: 4,
        lowStockCount: 2,
        lowStockPercentage: 50,
        overUsageCount: 2,
        overUsagePercentage: 50,
        onHoldCount: 2,
        usageThreshold: 80,
      });
    });
  });

  describe('tooltips', () => {
    it('returns a no-purchases message when stock has not been bought', () => {
      expect(getStockHealthTooltip({})).toBe('No purchases recorded');
      expect(getUsagePercentageTooltip({ stockUsed: 4 })).toBe('No purchases recorded');
    });

    it('describes stock health with available units, ratio, and label', () => {
      expect(
        getStockHealthTooltip({ stockBought: 100, stockAvailable: 25 }),
      ).toBe('Available: 25 of 100 units remaining\nStock ratio: 25%\nStatus: Low');
    });

    it('describes usage with used units, bought units, and percentage', () => {
      expect(getUsagePercentageTooltip({ stockBought: 40, stockUsed: 10 })).toBe(
        'Used: 10 of 40 (25%)',
      );
    });
  });
});
