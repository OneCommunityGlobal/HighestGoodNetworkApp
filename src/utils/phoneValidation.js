import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

const INVALID_PHONE =
  'Enter a valid international phone number with country code (e.g., +1 213-456-7890).';

/** Validate the entire input, allowing common international formatting, but no extensions. */
export function validatePhone(value, { required = true } = {}) {
  const phone = String(value ?? '').trim();
  if (!phone) return required ? 'Phone number is required.' : '';
  // Require a country code and balanced, nonempty parentheses. Separators cannot repeat.
  if (!/^\+\d+(?:[ .-]\d+|[ .-]?\(\d+\)(?:[ .-]?\d+)?)*$/.test(phone)) return INVALID_PHONE;
  try {
    return parsePhoneNumberFromString(phone, { extract: false })?.isValid() ? '' : INVALID_PHONE;
  } catch {
    return INVALID_PHONE;
  }
}
