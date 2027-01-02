import { getPdfCaptureScale, PDF_MAX_CAPTURE_SCALE, PDF_MAX_CANVAS_PIXELS } from '../pdfCapture';

describe('getPdfCaptureScale', () => {
  it('uses the max scale for a normal-height report', () => {
    expect(getPdfCaptureScale(1600, 4000)).toBe(PDF_MAX_CAPTURE_SCALE);
  });

  it('lowers the scale so a very tall report stays under the canvas pixel cap', () => {
    const width = 1650;
    const height = 12000;
    const scale = getPdfCaptureScale(width, height);
    expect(scale).toBeLessThan(PDF_MAX_CAPTURE_SCALE);
    expect(width * scale * (height * scale)).toBeLessThanOrEqual(PDF_MAX_CANVAS_PIXELS);
  });

  it('falls back to 1 when the container has no size', () => {
    expect(getPdfCaptureScale(0, 0)).toBe(1);
  });
});
