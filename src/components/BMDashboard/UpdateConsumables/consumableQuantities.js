/* global BigInt */
// Stock is stored in ten-thousandths. Keep this calculation in sync across the form and API.
const SCALE = 10000;
const DECIMAL_BASE = BigInt(10);
const PERCENT_BASE = BigInt(100);
const toTicks = value => Math.round(value * SCALE);

function validateQuantity(value, unit, label, available) {
  if (!Number.isFinite(value)) return `${label} must be a finite number.`;
  if (value < 0) {
    return 'Please check the used and wasted stock values. Negative numbers are invalid.';
  }
  if (unit !== 'percent' && toTicks(value) / SCALE !== value) {
    return `${label} must have at most 4 decimal places.`;
  }
  if (value > (unit === 'percent' ? 100 : available)) {
    return `${label} exceeds the available stock.`;
  }
  return '';
}

// Express a percentage as a fraction of ticks, including small values written as 1e-7.
function tickFraction(value, unit, stock) {
  if (unit !== 'percent') return { numerator: BigInt(toTicks(value)), denominator: BigInt(1) };

  const [decimal, exponent = '0'] = String(value).split('e-');
  const [whole, fraction = ''] = decimal.split('.');
  const places = fraction.length + Number(exponent);
  return {
    numerator: BigInt(whole + fraction) * stock,
    denominator: PERCENT_BASE * DECIMAL_BASE ** BigInt(places),
  };
}

function calculateConsumableUpdate({
  stockAvailable,
  quantityUsed,
  quantityWasted,
  qtyUsedLogUnit,
  qtyWastedLogUnit,
}) {
  if (
    !Number.isFinite(stockAvailable) ||
    !Number.isSafeInteger(toTicks(stockAvailable)) ||
    stockAvailable <= 0 ||
    toTicks(stockAvailable) / SCALE !== stockAvailable
  ) {
    return { error: 'No stock is available for this update.' };
  }

  const usedError = validateQuantity(quantityUsed, qtyUsedLogUnit, 'Quantity Used', stockAvailable);
  const wastedError = validateQuantity(
    quantityWasted,
    qtyWastedLogUnit,
    'Quantity Wasted',
    stockAvailable,
  );
  if (usedError || wastedError) return { usedError, wastedError };

  const stock = BigInt(toTicks(stockAvailable));
  const used = tickFraction(quantityUsed, qtyUsedLogUnit, stock);
  const wasted = tickFraction(quantityWasted, qtyWastedLogUnit, stock);

  // A common denominator lets us reject even sub-tick overages before rounding.
  const denominator = used.denominator * wasted.denominator;
  const usedParts = used.numerator * wasted.denominator;
  const wastedParts = wasted.numerator * used.denominator;
  const total = usedParts + wastedParts;
  if (total > stock * denominator) {
    return { error: 'The sum of Used and Wasted exceeds the available stock.' };
  }

  const roundedTotal = Number((total + denominator / BigInt(2)) / denominator);
  if (roundedTotal === 0) {
    return { error: 'Used and Wasted together round to zero. Enter a larger amount.' };
  }

  // Both fields may need rounding up. For one remaining tick, Used wins a tie.
  const usedFloor = Number(usedParts / denominator);
  const wastedFloor = Number(wastedParts / denominator);
  const remaining = roundedTotal - usedFloor - wastedFloor;
  const roundUsedUp =
    remaining === 2 || (remaining === 1 && usedParts % denominator >= wastedParts % denominator);
  const usedTicks = usedFloor + (roundUsedUp ? 1 : 0);
  return {
    unitsUsed: usedTicks / SCALE,
    unitsWasted: (roundedTotal - usedTicks) / SCALE,
    newAvailable: (Number(stock) - roundedTotal) / SCALE,
  };
}

export default calculateConsumableUpdate;
