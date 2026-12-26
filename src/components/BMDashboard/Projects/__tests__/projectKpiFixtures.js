export const reportingPeriod = {
  startDate: '2024-03-31',
  endDate: '2024-03-31',
  timezone: 'UTC',
};

function series(days) {
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(Date.UTC(2024, 2, 31 - (days - 1 - index)));
    const value = date.getUTCMonth() === 1 && date.getUTCDate() <= 5 ? 1 : 0;
    return { date: date.toISOString().slice(0, 10), value, complete: true };
  });
}

function metric(value, unit, availability, unavailableReason = null) {
  return {
    value,
    unit,
    availability,
    unavailableReason,
    trend: null,
    comparisons: { wow: null, mom: null },
    alerts: null,
  };
}

export function projectKpiReport(projectId = '507f1f77bcf86cd799439011') {
  return {
    projectId,
    metrics: {
      hours: {
        ...metric(0, 'hours', 'PERIOD_COMPARABLE'),
        trend: {
          timezone: 'UTC',
          series: { 7: series(7), 30: series(30), 90: series(90) },
          unavailableReasons: {},
        },
        comparisons: {
          wow: { current: 0, previous: 0, percentageChange: 0 },
          mom: { current: 0, previous: 5, percentageChange: -100 },
        },
      },
      materialsCost: metric(
        12,
        null,
        'PARTIAL',
        'Request dates and completed purchases are unverified, and unknown currencies may differ.',
      ),
      equipmentCost: metric(null, 'USD', 'UNAVAILABLE', 'Equipment prices are unavailable.'),
      wastePercentage: metric(
        null,
        '%',
        'UNAVAILABLE',
        'No valid usage or the denominator is zero.',
      ),
      members: metric(2, 'members', 'CURRENT_ONLY'),
      rentals: metric(null, null, 'UNAVAILABLE', 'Rental lifecycle is not available.'),
      mostBoughtMaterial: metric(
        {
          materialId: '507f1f77bcf86cd799439012',
          name: 'Wood',
          unit: 'kg',
          approvedRequestCount: 3,
        },
        null,
        'PARTIAL',
        'Approval does not establish a completed purchase.',
      ),
      stockHealth: {
        ...metric(
          { healthy: 2, low: 1, critical: 0, unknown: 1 },
          null,
          'PARTIAL',
          'Stock counters can include unapproved or incomplete values.',
        ),
        alerts: {
          availability: 'UNAVAILABLE',
          unavailableReason: 'Project-specific reorder thresholds are not available.',
        },
      },
    },
  };
}
