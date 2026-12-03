import { describe, it, expect } from 'vitest';
import { sortByDateDesc, singularUnit, unitFor } from '../recordsFormat';

describe('sortByDateDesc', () => {
  it('sorts by date, newest first, regardless of the order entries were typed in', () => {
    const typedOrder = [
      { id: 'today', date: '2026-12-03' },
      { id: 'last month', date: '2026-11-03' },
      { id: 'yesterday', date: '2026-12-02' },
    ];
    expect(sortByDateDesc(typedOrder).map(r => r.id)).toEqual(['today', 'yesterday', 'last month']);
  });

  it('puts entries without a valid date last and does not change the original list', () => {
    const records = [
      { id: 'no date' },
      { id: 'old', date: '2026-01-01' },
      { id: 'bad', date: 'x' },
    ];
    expect(sortByDateDesc(records).map(r => r.id)).toEqual(['old', 'no date', 'bad']);
    expect(records.map(r => r.id)).toEqual(['no date', 'old', 'bad']);
  });

  it('handles a missing list', () => {
    expect(sortByDateDesc(undefined)).toEqual([]);
  });
});

describe('unit display', () => {
  it('uses the singular unit for exactly 1', () => {
    expect(unitFor(1, 'Bags')).toBe('Bag');
    expect(unitFor('1', 'Kilograms')).toBe('Kilogram');
    expect(unitFor(1, 'Grams (g)')).toBe('Gram (g)');
  });

  it('keeps the unit as stored for other quantities', () => {
    expect(unitFor(2, 'Bags')).toBe('Bags');
    expect(unitFor(1.5, 'Bags')).toBe('Bags');
    expect(unitFor(0, 'Bags')).toBe('Bags');
  });

  it('handles common plural endings and leaves singular words alone', () => {
    expect(singularUnit('Boxes')).toBe('Box');
    expect(singularUnit('Inches')).toBe('Inch');
    expect(singularUnit('Pieces')).toBe('Piece');
    expect(singularUnit('Glass')).toBe('Glass');
    expect(singularUnit('Cubic Meter')).toBe('Cubic Meter');
  });

  it('returns an empty unit unchanged', () => {
    expect(unitFor(1, undefined)).toBeUndefined();
    expect(unitFor(1, '')).toBe('');
  });
});
