import { PRONOUN_OPTIONS, isValidPronoun } from '../pronouns';

describe('isValidPronoun', () => {
  test('accepts every listed option', () => {
    PRONOUN_OPTIONS.forEach(option => expect(isValidPronoun(option)).toBe(true));
  });

  test('rejects values not in the list', () => {
    ['', 'he/him', 'Xe/Xem', undefined, null].forEach(value =>
      expect(isValidPronoun(value)).toBe(false),
    );
  });
});
