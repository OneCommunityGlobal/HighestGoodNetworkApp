import {
  getCountryCallingCode,
  parsePhoneNumberFromString,
  validatePhoneNumberLength,
} from 'libphonenumber-js/max';

export const PHONE_VALIDATION_REASONS = Object.freeze({
  REQUIRED: 'REQUIRED',
  TOO_SHORT: 'TOO_SHORT',
  TOO_LONG: 'TOO_LONG',
  INVALID_LENGTH: 'INVALID_LENGTH',
  COUNTRY_MISMATCH: 'COUNTRY_MISMATCH',
  INVALID: 'INVALID',
});

const invalidResult = (reason, details = {}) => ({
  isValid: false,
  reason,
  country: details.country || null,
  callingCode: details.callingCode || null,
  e164: null,
});

const getSelectedCountry = countryData => {
  const country = typeof countryData === 'string' ? countryData : countryData?.countryCode;
  return country ? country.toUpperCase() : undefined;
};

const getSelectedCallingCode = (countryData, selectedCountry) => {
  if (typeof countryData === 'object' && countryData?.dialCode) {
    return String(countryData.dialCode);
  }

  if (!selectedCountry) return undefined;

  try {
    return getCountryCallingCode(selectedCountry);
  } catch {
    return undefined;
  }
};

const toParseableNumber = (value, selectedCallingCode) => {
  const rawValue = String(value).trim();
  const digits = rawValue.replace(/\D/g, '');

  if (rawValue.startsWith('+')) return `+${digits}`;
  if (selectedCallingCode && digits.startsWith(selectedCallingCode)) return `+${digits}`;
  return digits;
};

export const getPhoneValidationMessage = result => {
  switch (result?.reason) {
    case PHONE_VALIDATION_REASONS.REQUIRED:
      return 'Phone number is required';
    case PHONE_VALIDATION_REASONS.TOO_SHORT:
      return 'Phone number is too short for the selected country';
    case PHONE_VALIDATION_REASONS.TOO_LONG:
      return 'Phone number is too long for the selected country';
    case PHONE_VALIDATION_REASONS.INVALID_LENGTH:
      return 'Phone number length is invalid for the selected country';
    case PHONE_VALIDATION_REASONS.COUNTRY_MISMATCH:
      return 'Phone number does not match the selected country';
    default:
      return 'Please enter a valid phone number for the selected country';
  }
};

export const validateAndNormalizePhoneNumber = (value, countryData) => {
  if (value === null || value === undefined || String(value).trim() === '') {
    return invalidResult(PHONE_VALIDATION_REASONS.REQUIRED);
  }

  const selectedCountry = getSelectedCountry(countryData);
  const selectedCallingCode = getSelectedCallingCode(countryData, selectedCountry);
  const parseableNumber = toParseableNumber(value, selectedCallingCode);
  const phoneNumber = parsePhoneNumberFromString(parseableNumber, selectedCountry);

  if (phoneNumber?.country && selectedCountry && phoneNumber.country !== selectedCountry) {
    return invalidResult(PHONE_VALIDATION_REASONS.COUNTRY_MISMATCH, {
      country: phoneNumber.country,
      callingCode: phoneNumber.countryCallingCode,
    });
  }

  const lengthReason = validatePhoneNumberLength(parseableNumber, selectedCountry);
  if (lengthReason && PHONE_VALIDATION_REASONS[lengthReason]) {
    return invalidResult(PHONE_VALIDATION_REASONS[lengthReason], {
      country: phoneNumber?.country || selectedCountry,
      callingCode: phoneNumber?.countryCallingCode || selectedCallingCode,
    });
  }

  if (!phoneNumber?.isValid()) {
    return invalidResult(PHONE_VALIDATION_REASONS.INVALID, {
      country: phoneNumber?.country || selectedCountry,
      callingCode: phoneNumber?.countryCallingCode || selectedCallingCode,
    });
  }

  return {
    isValid: true,
    reason: null,
    country: phoneNumber.country || selectedCountry,
    callingCode: phoneNumber.countryCallingCode,
    e164: phoneNumber.number,
  };
};
