import { describe, it, expect } from 'vitest';
import { clearEntries, dropStaleEntries, hasValidationError } from '../staleStock';

const material = (id, stock, name) => ({ _id: id, stockAvailable: stock, itemType: { name } });

describe('staleStock', () => {
  it('drops values typed against stock that has changed and returns their names', () => {
    const updated = {
      a: { material: material('a', 200, 'Cement'), newAvailable: 190 },
      b: { material: material('b', 50, 'Sand'), newAvailable: 45 },
    };
    const validations = { a: { quantityUsed: '' }, b: { quantityUsed: '' } };

    const stale = dropStaleEntries(
      [material('a', 210, 'Cement'), material('b', 50, 'Sand')],
      updated,
      validations,
    );

    expect(stale).toEqual(['Cement']);
    expect(Object.keys(updated)).toEqual(['b']);
    expect(Object.keys(validations)).toEqual(['b']);
  });

  it('keeps everything when stock is unchanged or the material is not in the new list', () => {
    const updated = { a: { material: material('a', 200, 'Cement') } };
    expect(dropStaleEntries([material('a', 200, 'Cement')], updated, {})).toEqual([]);
    expect(dropStaleEntries([], updated, {})).toEqual([]);
    expect(Object.keys(updated)).toEqual(['a']);
  });

  it('detects validation messages', () => {
    expect(hasValidationError({ quantityUsed: '', quantityWasted: '', quantityTogether: '' })).toBe(
      false,
    );
    expect(hasValidationError({ quantityUsed: 'Quantity Used exceeds the available stock' })).toBe(
      true,
    );
    expect(hasValidationError(undefined)).toBe(false);
  });

  it('clears all entries after a successful submit, so nothing is flagged as stale', () => {
    const updated = { a: { material: material('a', 1562, 'cement test 1') } };
    const validations = { a: { quantityUsed: '' } };

    clearEntries(updated, validations);

    expect(updated).toEqual({});
    expect(validations).toEqual({});
    expect(dropStaleEntries([material('a', 1560, 'cement test 1')], updated, validations)).toEqual(
      [],
    );
  });
});
