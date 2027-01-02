// Strict numeric checks preserve zero without coercing empty strings or null to zero.
export const formatCookTime = value =>
  Number.isFinite(value) && value >= 0 ? `${value} min` : 'Time unavailable';

// The API may omit onsite data; unknown ingredient origins cannot supply a percentage.
export const formatOnsitePercentage = value =>
  Number.isFinite(value) && value >= 0 && value <= 100
    ? `${value}% Onsite`
    : 'Onsite data unavailable';
