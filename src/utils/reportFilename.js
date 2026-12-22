export const getReportFilename = (displayName, reportType, format, date = new Date()) => {
  // Keep Unicode names while removing path separators, control characters, and reserved punctuation.
  const safeName =
    typeof displayName === 'string'
      ? displayName
          .normalize('NFC')
          .replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '_')
          .replace(/^_+|_+$/g, '')
      : '';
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
