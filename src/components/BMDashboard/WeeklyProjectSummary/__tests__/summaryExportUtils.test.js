import { describe, it, expect, vi } from 'vitest';
import {
  getExpandedSections,
  buildJPEGFilenames,
  canvasToJPEG,
  compressJPEG,
  waitForSectionsToLoad,
  isSectionLoading,
  WEB_JPEG_MAX_BYTES,
} from '../summaryExportUtils';

describe('JPEG export utilities', () => {
  it('exports only expanded sections in page order', () => {
    const container = document.createElement('div');

    container.innerHTML = `
      <div data-pdf-section="first" data-pdf-title="Project Status">
        <div data-pdf-content>First chart</div>
      </div>
      <div data-pdf-section="second" data-pdf-title="Collapsed Section">
      </div>
      <div data-pdf-section="third" data-pdf-title="Financial Overview">
        <div data-pdf-content>Third chart</div>
      </div>
    `;

    const sections = getExpandedSections(container);

    expect(sections.map(section => section.title)).toEqual([
      'Project Status',
      'Financial Overview',
    ]);
  });

  it('returns no sections when all sections are collapsed', () => {
    const container = document.createElement('div');
    container.innerHTML = '<div data-pdf-section="first"></div>';

    expect(getExpandedSections(container)).toEqual([]);
  });

  it('generates filenames for a date range within one month', () => {
    expect(buildJPEGFilenames('2026-12-13', '2026-12-19')).toEqual({
      full: 'Total-Construction-Summary_Dec-13-19-2026_full.jpg',
      web: 'Total-Construction-Summary_Dec-13-19-2026_web.jpg',
    });
  });

  it('generates filenames for a date range across months', () => {
    expect(buildJPEGFilenames('2026-11-29', '2026-12-05')).toEqual({
      full: 'Total-Construction-Summary_Nov-29-Dec-5-2026_full.jpg',
      web: 'Total-Construction-Summary_Nov-29-Dec-5-2026_web.jpg',
    });
  });

  it('generates filenames for a date range across years', () => {
    expect(buildJPEGFilenames('2026-12-27', '2027-01-02')).toEqual({
      full: 'Total-Construction-Summary_Dec-27-2026-Jan-2-2027_full.jpg',
      web: 'Total-Construction-Summary_Dec-27-2026-Jan-2-2027_web.jpg',
    });
  });

  it('rejects invalid dates', () => {
    expect(() => buildJPEGFilenames('invalid', '2026-12-19')).toThrow();
  });

  it('rejects reversed date ranges', () => {
    expect(() => buildJPEGFilenames('2026-12-19', '2026-12-13')).toThrow();
  });

  it('uses the required web JPEG size limit', () => {
    expect(WEB_JPEG_MAX_BYTES).toBe(150000);
  });

  it('generates a maximum-quality JPEG blob', async () => {
    const blob = new Blob(['image'], { type: 'image/jpeg' });
    const canvas = {
      toBlob: vi.fn(callback => callback(blob)),
    };

    await expect(canvasToJPEG(canvas, 1)).resolves.toBe(blob);
    expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 1);
  });

  it('rejects a failed JPEG encoding', async () => {
    const canvas = {
      toBlob: vi.fn(callback => callback(null)),
    };

    await expect(canvasToJPEG(canvas)).rejects.toThrow();
  });

  it('detects loading text', () => {
    const element = document.createElement('div');
    element.innerText = 'Loading Project Status data...';

    expect(isSectionLoading(element)).toBe(true);
  });

  it('accepts loaded report content', () => {
    const element = document.createElement('div');
    element.innerText = 'Total Projects: 155';

    expect(isSectionLoading(element)).toBe(false);
  });
});

describe('JPEG compression and readiness', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('adaptively compresses JPEG until the file is below 150 KB', async () => {
    const context = {
      fillRect: vi.fn(),
      drawImage: vi.fn(),
    };

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);

    const encode = vi
      .spyOn(HTMLCanvasElement.prototype, 'toBlob')
      .mockImplementationOnce(callback => {
        callback(new Blob([new Uint8Array(180000)], { type: 'image/jpeg' }));
      })
      .mockImplementationOnce(callback => {
        callback(new Blob([new Uint8Array(140000)], { type: 'image/jpeg' }));
      });

    const source = document.createElement('canvas');
    source.width = 1000;
    source.height = 2000;

    const result = await compressJPEG(source);

    expect(result.size).toBeLessThan(WEB_JPEG_MAX_BYTES);
    expect(encode).toHaveBeenCalledTimes(2);
  });

  it('adaptively reduces image dimensions when the file exceeds 150 KB', async () => {
    const context = {
      fillRect: vi.fn(),
      drawImage: vi.fn(),
    };

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);

    const encode = vi
      .spyOn(HTMLCanvasElement.prototype, 'toBlob')
      .mockImplementationOnce(callback => {
        callback(new Blob([new Uint8Array(300000)], { type: 'image/jpeg' }));
      })
      .mockImplementationOnce(callback => {
        callback(new Blob([new Uint8Array(140000)], { type: 'image/jpeg' }));
      });

    const source = document.createElement('canvas');
    source.width = 1000;
    source.height = 2000;

    const result = await compressJPEG(source);

    expect(result.size).toBeLessThan(WEB_JPEG_MAX_BYTES);
    expect(encode).toHaveBeenCalledTimes(2);

    const firstCapture = context.drawImage.mock.calls[0];
    const secondCapture = context.drawImage.mock.calls[1];

    expect(secondCapture[3]).toBeLessThan(firstCapture[3]);
    expect(secondCapture[4]).toBeLessThan(firstCapture[4]);
  });

  it('waits until report loading has finished', async () => {
    vi.useFakeTimers();

    const content = document.createElement('div');
    content.innerText = 'Loading...';
    document.body.appendChild(content);

    const completed = vi.fn();

    const pending = waitForSectionsToLoad([{ content }], {
      timeout: 5000,
      pollInterval: 100,
      stableChecks: 2,
    }).then(completed);

    await vi.advanceTimersByTimeAsync(500);
    expect(completed).not.toHaveBeenCalled();

    content.innerText = 'Report ready';

    await vi.advanceTimersByTimeAsync(1500);
    await pending;

    expect(completed).toHaveBeenCalledTimes(1);
  });

  it('rejects when report loading exceeds the timeout', async () => {
    vi.useFakeTimers();

    const content = document.createElement('div');
    content.innerText = 'Loading...';
    document.body.appendChild(content);

    const pending = waitForSectionsToLoad([{ content }], { timeout: 500, pollInterval: 100 });

    const assertion = expect(pending).rejects.toThrow('still loading');

    await vi.advanceTimersByTimeAsync(600);
    await assertion;
  });
});
