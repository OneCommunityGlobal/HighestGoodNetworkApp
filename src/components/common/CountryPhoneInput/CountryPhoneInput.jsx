import PropTypes from 'prop-types';
import PhoneInput from 'react-phone-input-2';
import { validateAndNormalizePhoneNumber } from '~/utils/phoneNumber';

const CountryPhoneInput = ({ country = 'us', onChange, ...phoneInputProps }) => {
  const handleChange = (value, countryData, event, formattedValue) => {
    const validation = validateAndNormalizePhoneNumber(value, countryData);
    onChange(value, countryData, validation, event, formattedValue);
  };

  return (
    <PhoneInput
      {...phoneInputProps}
      country={country}
      disableCountryGuess
      onChange={handleChange}
    />
  );
};

CountryPhoneInput.propTypes = {
  country: PropTypes.string,
  onChange: PropTypes.func.isRequired,
};

export default CountryPhoneInput;
