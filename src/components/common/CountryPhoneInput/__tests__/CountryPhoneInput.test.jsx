import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CountryPhoneInput from '../CountryPhoneInput';

let phoneInputProps;

vi.mock('react-phone-input-2', () => ({
  default: props => {
    phoneInputProps = props;
    return (
      <button
        type="button"
        data-testid="phone-input"
        onClick={() =>
          props.onChange('972526387156', {
            name: 'Israel',
            countryCode: 'il',
            dialCode: '972',
          })
        }
      >
        phone input
      </button>
    );
  },
}));

describe('CountryPhoneInput', () => {
  beforeEach(() => {
    phoneInputProps = undefined;
  });

  it('does not apply a region filter, so Middle Eastern countries remain available', () => {
    render(<CountryPhoneInput value="" onChange={vi.fn()} />);

    expect(phoneInputProps.regions).toBeUndefined();
    expect(phoneInputProps.country).toBe('us');
    expect(phoneInputProps.disableCountryGuess).toBe(true);
  });

  it('returns the selected country and normalized validation result', () => {
    const onChange = vi.fn();
    render(<CountryPhoneInput value="" onChange={onChange} />);

    fireEvent.click(screen.getByTestId('phone-input'));

    expect(onChange).toHaveBeenCalledWith(
      '972526387156',
      expect.objectContaining({ countryCode: 'il', dialCode: '972' }),
      expect.objectContaining({
        isValid: true,
        country: 'IL',
        e164: '+972526387156',
      }),
      undefined,
      undefined,
    );
  });
});
