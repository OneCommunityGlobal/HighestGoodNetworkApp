/** Returns a copy of the records sorted by date, newest first; records without a date go last. */
export function sortByDateDesc(records = []) {
  const time = record => {
    const t = record?.date ? new Date(record.date).getTime() : Number.NaN;
    return Number.isNaN(t) ? Number.NEGATIVE_INFINITY : t;
  };
  return [...records].sort((a, b) => time(b) - time(a));
}

/** Singular form of a unit such as "Bags", "Kilograms", "Grams (g)", "Boxes" or "Inches". */
export function singularUnit(unit) {
  const match = /^(.*?)(\s*\([^)]*\))?$/.exec(String(unit).trim());
  const main = match[1];
  const abbreviation = match[2] || '';
  if (/(x|ch|sh|ss)es$/i.test(main)) return main.slice(0, -2) + abbreviation;
  if (/[^s]s$/i.test(main)) return main.slice(0, -1) + abbreviation;
  return main + abbreviation;
}

/** The unit to show next to a quantity: singular for exactly 1 ("1 Bag"), as stored otherwise. */
export function unitFor(value, unit) {
  if (!unit) return unit;
  return Number(value) === 1 ? singularUnit(unit) : unit;
}
