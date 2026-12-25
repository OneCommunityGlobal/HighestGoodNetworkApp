import { describe, expect, it, vi } from 'vitest';
import {
  JPEG_EXPORT_MAX_CAPTURE_SCALE,
  JPEG_EXPORT_MAX_CANVAS_PIXELS,
  JPEG_EXPORT_BLOG_MAX_BYTES,
  getJpegCaptureScale,
  buildJpegExportFilenames,
  compressJpegUnderLimit,
} from '../jpegExport';

describe('getJpegCaptureScale', () => {
  it('uses the max scale for a normal-height report', () => {
    expect(getJpegCaptureScale(1000, 2000)).toBe(JPEG_EXPORT_MAX_CAPTURE_SCALE);
  });

  it('lowers the scale so a very tall report stays under the canvas pixel cap', () => {
    const width = 1650;
    const height = 12000;
    const scale = getJpegCaptureScale(width, height);
    expect(scale).toBeLessThan(JPEG_EXPORT_MAX_CAPTURE_SCALE);
    expect(width * scale * (height * scale)).toBeLessThanOrEqual(JPEG_EXPORT_MAX_CANVAS_PIXELS);
  });

  it('falls back to 1 when the container has no size', () => {
    expect(getJpegCaptureScale(0, 0)).toBe(1);
  });
});

describe('buildJpegExportFilenames', () => {
  it('names both files with the date range and the right suffix', () => {
    const { full, blog } = buildJpegExportFilenames('2026-12-08', '2026-12-14');
    expect(full).toBe('total-org-summary-2026-12-08_to_2026-12-14-full.jpg');
    expect(blog).toBe('total-org-summary-2026-12-08_to_2026-12-14-blog.jpg');
  });

  it('falls back to a generic name when no date range is given', () => {
    const { full, blog } = buildJpegExportFilenames(undefined, undefined);
    expect(full).toBe('total-org-summary-export-full.jpg');
    expect(blog).toBe('total-org-summary-export-blog.jpg');
  });
});

function makeFakeCanvas(width, height, blobSizeForQuality) {
  return {
    width,
    height,
    getContext: () => ({ drawImage: vi.fn(), clearRect: vi.fn() }),
    toBlob: (callback, _type, quality) => {
      const size = blobSizeForQuality(quality);
      callback(size === null ? null : { size });
    },
  };
}

describe('compressJpegUnderLimit', () => {
  it('returns the first quality tier that fits under the limit, without resizing', async () => {
    const sizesByQuality = { 0.8: 300 * 1024, 0.7: 120 * 1024, 0.6: 90 * 1024 };
    const canvas = makeFakeCanvas(1000, 1000, q => sizesByQuality[q] ?? 50 * 1024);
    const blob = await compressJpegUnderLimit(canvas, JPEG_EXPORT_BLOG_MAX_BYTES, {
      qualities: [0.8, 0.7, 0.6],
      scaleSteps: [1],
    });
    expect(blob.size).toBe(120 * 1024);
  });

  it('shrinks resolution when no quality at full size fits under the limit', async () => {
    let sawScaledCanvas = false;
    const original = document.createElement;
    vi.spyOn(document, 'createElement').mockImplementation(tag => {
      if (tag === 'canvas') {
        sawScaledCanvas = true;
        return makeFakeCanvas(500, 500, () => 100 * 1024);
      }
      return original.call(document, tag);
    });

    const bigCanvas = makeFakeCanvas(2000, 2000, () => 300 * 1024);
    const blob = await compressJpegUnderLimit(bigCanvas, JPEG_EXPORT_BLOG_MAX_BYTES, {
      qualities: [0.8],
      scaleSteps: [1, 0.5],
    });

    expect(sawScaledCanvas).toBe(true);
    expect(blob.size).toBe(100 * 1024);
    vi.restoreAllMocks();
  });

  it('falls back to the smallest blob found when the limit can never be met', async () => {
    const canvas = makeFakeCanvas(500, 500, () => 500 * 1024);
    const blob = await compressJpegUnderLimit(canvas, JPEG_EXPORT_BLOG_MAX_BYTES, {
      qualities: [0.8, 0.7],
      scaleSteps: [1],
    });
    expect(blob.size).toBe(500 * 1024);
  });
});
