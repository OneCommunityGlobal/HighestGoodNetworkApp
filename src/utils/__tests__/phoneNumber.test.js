import { describe, expect, it } from 'vitest';
import { getCountries, getCountryCallingCode } from 'libphonenumber-js/max';
import {
  PHONE_VALIDATION_REASONS,
  validateAndNormalizePhoneNumber,
} from '../phoneNumber';

describe('phone country metadata', () => {
  it.each([
    ['IL', '972'],
    ['MX', '52'],
    ['US', '1'],
    ['CA', '1'],
    ['MH', '692'],
  ])('maps %s to +%s', (country, callingCode) => {
    expect(getCountries()).toContain(country);
    expect(getCountryCallingCode(country)).toBe(callingCode);
  });

  it('provides a calling code for every supported country', () => {
    const countriesWithoutCallingCodes = getCountries().filter(country => {
      try {
        return !getCountryCallingCode(country);
      } catch {
        return true;
      }
    });

    expect(countriesWithoutCallingCodes).toEqual([]);
  });
});

describe('validateAndNormalizePhoneNumber', () => {
  it.each([
    ['972526387156', { countryCode: 'il', dialCode: '972' }, '+972526387156', 'IL'],
    ['0526387156', { countryCode: 'il', dialCode: '972' }, '+972526387156', 'IL'],
    ['525512345678', { countryCode: 'mx', dialCode: '52' }, '+525512345678', 'MX'],
    ['14155552671', { countryCode: 'us', dialCode: '1' }, '+14155552671', 'US'],
    ['14165551234', { countryCode: 'ca', dialCode: '1' }, '+14165551234', 'CA'],
  ])('normalizes %s for the selected country', (value, country, e164, parsedCountry) => {
    expect(validateAndNormalizePhoneNumber(value, country)).toEqual({
      isValid: true,
      reason: null,
      country: parsedCountry,
      callingCode: country.dialCode,
      e164,
    });
  });

  it('reports a required value', () => {
    expect(validateAndNormalizePhoneNumber('', { countryCode: 'il', dialCode: '972' })).toMatchObject({
      isValid: false,
      reason: PHONE_VALIDATION_REASONS.REQUIRED,
    });
  });

  it('reports an Israeli number that is too short', () => {
    expect(
      validateAndNormalizePhoneNumber('9725263', { countryCode: 'il', dialCode: '972' }),
    ).toMatchObject({
      isValid: false,
      reason: PHONE_VALIDATION_REASONS.TOO_SHORT,
    });
  });

  it('rejects a country selection that conflicts with an explicit calling code', () => {
    expect(
      validateAndNormalizePhoneNumber('+972526387156', {
        countryCode: 'mx',
        dialCode: '52',
      }),
    ).toMatchObject({
      isValid: false,
      reason: PHONE_VALIDATION_REASONS.COUNTRY_MISMATCH,
      country: 'IL',
    });
  });

  it('rejects a possible-length number with an invalid Israeli prefix', () => {
    expect(
      validateAndNormalizePhoneNumber('+972123456789', {
        countryCode: 'il',
        dialCode: '972',
      }),
    ).toMatchObject({
      isValid: false,
      reason: PHONE_VALIDATION_REASONS.INVALID,
    });
  });
});
