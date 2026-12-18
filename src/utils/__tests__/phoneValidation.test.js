import { describe, expect, it } from 'vitest';
import { validatePhone } from '../phoneValidation';

describe('validatePhone', () => {
  it.each(['+1 213-456-7890', '+1 (213) 456-7890', '+44 20 7946 0018', '+33 1 42 68 53 00', '+91 98765 43210', '  +12134567890  ', '+1.213.456.7890'])('accepts %s', value => {
    expect(validatePhone(value)).toBe('');
  });
  it.each(['abcXYZ!!!!!!!', 'call +1 213-456-7890', '+12134567890abc', '+1 111-111-1111', '+123', '2134567890', '++12134567890', '+1 (213 456-7890', '+1 213) 456-7890', '+1 213--456-7890', '+1/213/456/7890', '+12134567890!', '+12134567890 ext 12'])('rejects %s', value => {
    expect(validatePhone(value)).not.toBe('');
    expect(validatePhone(value, { required: false })).not.toBe('');
  });
  it.each(['', '   ', null, undefined])('preserves required/optional behavior for %s', value => {
    expect(validatePhone(value)).toBe('Phone number is required.');
    expect(validatePhone(value, { required: false })).toBe('');
  });
});
