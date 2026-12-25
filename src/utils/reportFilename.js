export const getReportFilename = (displayName, reportType, format, date = new Date()) => {
  // Keep Unicode names while removing path separators, control characters, and reserved punctuation.
  const sanitizedName =
    typeof displayName === 'string'
      ? displayName.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '_')
      : '';
  // Scan only the edges so trimming stays linear even for long underscore sequences.
  let start = 0;
  let end = sanitizedName.length;
  while (start < end && sanitizedName[start] === '_') start += 1;
  while (end > start && sanitizedName[end - 1] === '_') end -= 1;
  const safeName = sanitizedName.slice(start, end);
  if (!safeName) {
    const timestamp = date.toISOString().split('T')[0];
    return `${reportType}_report_${timestamp}.${format}`;
  }
  // Bound the UTF-8 filename length, leaving room for the date and extension.
  const name = Array.from(safeName)
    .slice(0, 50)
    .join('');
  const localDate = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
  return `${name}_${localDate}.${format}`;
};
