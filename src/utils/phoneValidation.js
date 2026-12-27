import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

const INVALID_PHONE =
  'Enter a valid international phone number with country code (e.g., +1 213-456-7890).';

// Consume the same format grammar in small groups instead of one nested regex.
function hasInternationalPhoneFormat(phone) {
  const prefix = /^\+\d+/.exec(phone);
  if (!prefix) return false;
  let remaining = phone.slice(prefix[0].length);
  while (remaining) {
    const group = /^[ .-]\d+/.exec(remaining) || /^[ .-]?\(\d+\)(?:[ .-]?\d+)?/.exec(remaining);
    if (!group) return false;
    remaining = remaining.slice(group[0].length);
  }
  return true;
}

/** Validate the entire input, allowing common international formatting, but no extensions. */
export function validatePhone(value, { required = true } = {}) {
  const phone = String(value ?? '').trim();
  if (!phone) return required ? 'Phone number is required.' : '';
  // Require a country code and balanced, nonempty parentheses. Separators cannot repeat.
  if (!hasInternationalPhoneFormat(phone)) return INVALID_PHONE;
  try {
    return parsePhoneNumberFromString(phone, { extract: false })?.isValid() ? '' : INVALID_PHONE;
  } catch {
    return INVALID_PHONE;
  }
}
