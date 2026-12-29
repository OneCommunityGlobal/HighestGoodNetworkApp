// The Total Org Summary PDF used to embed a scale-2 PNG, which jsPDF stores as raw,
// uncompressed pixels (~115 MB for one report). Capture at a bounded resolution and
// embed a JPEG instead, which the PDF stores as-is (DCT), keeping the file to a few MB.
export const PDF_MAX_CAPTURE_SCALE = 1.5;
// Stays under Safari's canvas area limit (16,777,216 px) so long reports don't render blank.
export const PDF_MAX_CANVAS_PIXELS = 16000000;
export const PDF_JPEG_QUALITY = 0.85;

export function getPdfCaptureScale(width, height) {
  if (!width || !height) return 1;
  const areaScale = Math.sqrt(PDF_MAX_CANVAS_PIXELS / (width * height));
  return Math.min(PDF_MAX_CAPTURE_SCALE, areaScale);
}
