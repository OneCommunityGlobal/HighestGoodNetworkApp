import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  bakeDarkMapTilesForExport,
  copyLiveCanvasesToClone,
  getExportBackgroundColor,
  removeCollapsedSections,
  replaceCanvasesWithImages,
  restoreCanvases,
  tagLiveCanvasesForExport,
  untagLiveCanvasesForExport,
} from '../exportDomHelpers';

function makeCanvas(width, height) {
  const parent = document.createElement('div');
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  parent.appendChild(canvas);
  return canvas;
}

describe('replaceCanvasesWithImages / restoreCanvases', () => {
  it('swaps each canvas for an img with the same size, then puts the canvas back', () => {
    const canvas = makeCanvas(40, 20);
    const parent = canvas.parentNode;

    const originalCanvases = replaceCanvasesWithImages([canvas]);

    expect(parent.querySelector('canvas')).toBeNull();
    const img = parent.querySelector('img');
    expect(img).not.toBeNull();
    expect(img.width).toBe(40);
    expect(img.height).toBe(20);

    restoreCanvases(originalCanvases);

    expect(parent.querySelector('img')).toBeNull();
    expect(parent.querySelector('canvas')).toBe(canvas);
  });

  it('does not throw when a canvas has no parent', () => {
    const orphanCanvas = document.createElement('canvas');
    expect(() => replaceCanvasesWithImages([orphanCanvas])).not.toThrow();
  });
});

describe('tagLiveCanvasesForExport / untagLiveCanvasesForExport', () => {
  it('tags canvases with their position within the root element', () => {
    const root = document.createElement('div');
    const first = document.createElement('canvas');
    const second = document.createElement('canvas');
    root.appendChild(first);
    root.appendChild(second);

    const tagged = tagLiveCanvasesForExport(root);

    expect(first.dataset.exportCanvasIndex).toBe('0');
    expect(second.dataset.exportCanvasIndex).toBe('1');
    expect(tagged).toEqual([first, second]);

    untagLiveCanvasesForExport(tagged);
    expect(first.dataset.exportCanvasIndex).toBeUndefined();
    expect(second.dataset.exportCanvasIndex).toBeUndefined();
  });
});

describe('copyLiveCanvasesToClone', () => {
  it('draws the matching live canvas onto the clone based on its tagged position', () => {
    const live = makeCanvas(30, 30);
    live.parentNode.className = 'chart-card';
    const drawImage = vi.fn();
    live.getContext = () => ({ drawImage, clearRect: vi.fn() });
    live.dataset.exportCanvasIndex = '0';

    const clone = makeCanvas(30, 30);
    clone.parentNode.className = 'chart-card';
    const cloneDraw = vi.fn();
    const cloneClear = vi.fn();
    clone.getContext = () => ({ drawImage: cloneDraw, clearRect: cloneClear });
    clone.dataset.exportCanvasIndex = '0';

    copyLiveCanvasesToClone([live], [clone]);

    expect(cloneClear).toHaveBeenCalled();
    expect(cloneDraw).toHaveBeenCalledWith(live, 0, 0);
  });

  // Regression test for a bug where two canvases of the same size inside same-class
  // wrappers (e.g. two side-by-side donut charts) both matched the first live canvas found,
  // so the second chart's clone silently showed the first chart's content.
  it('pairs each same-size clone with its own live canvas instead of always the first match', () => {
    const liveA = makeCanvas(30, 30);
    liveA.parentNode.className = 'chart-card';
    liveA.dataset.exportCanvasIndex = '0';
    const drawA = vi.fn();
    liveA.getContext = () => ({ drawImage: drawA, clearRect: vi.fn() });

    const liveB = makeCanvas(30, 30);
    liveB.parentNode.className = 'chart-card';
    liveB.dataset.exportCanvasIndex = '1';
    const drawB = vi.fn();
    liveB.getContext = () => ({ drawImage: drawB, clearRect: vi.fn() });

    const cloneA = makeCanvas(30, 30);
    cloneA.parentNode.className = 'chart-card';
    cloneA.dataset.exportCanvasIndex = '0';
    const cloneDrawA = vi.fn();
    cloneA.getContext = () => ({ drawImage: cloneDrawA, clearRect: vi.fn() });

    const cloneB = makeCanvas(30, 30);
    cloneB.parentNode.className = 'chart-card';
    cloneB.dataset.exportCanvasIndex = '1';
    const cloneDrawB = vi.fn();
    cloneB.getContext = () => ({ drawImage: cloneDrawB, clearRect: vi.fn() });

    copyLiveCanvasesToClone([liveA, liveB], [cloneA, cloneB]);

    expect(cloneDrawA).toHaveBeenCalledWith(liveA, 0, 0);
    expect(cloneDrawB).toHaveBeenCalledWith(liveB, 0, 0);
  });

  it('replaces a cloned canvas with an img when no live match is found', () => {
    const clone = makeCanvas(15, 15);
    const parent = clone.parentNode;

    copyLiveCanvasesToClone([], [clone]);

    expect(parent.querySelector('canvas')).toBeNull();
    expect(parent.querySelector('img')).not.toBeNull();
  });
});

describe('removeCollapsedSections', () => {
  it('removes collapsed sections but keeps the one that is open', () => {
    const container = document.createElement('div');
    container.innerHTML = `
      <div class="Collapsible" id="closed">
        <div class="Collapsible__trigger"></div>
      </div>
      <div class="Collapsible" id="open">
        <div class="Collapsible__trigger is-open"></div>
      </div>
    `;

    removeCollapsedSections(container);

    expect(container.querySelector('#closed')).toBeNull();
    expect(container.querySelector('#open')).not.toBeNull();
  });
});

describe('bakeDarkMapTilesForExport', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('replaces each tile image with a filtered version baked onto a canvas', async () => {
    const container = document.createElement('div');
    container.innerHTML = `
      <div class="leaflet-tile-pane">
        <img src="https://tile.openstreetmap.org/2/1/1.png" />
      </div>
    `;
    const img = container.querySelector('img');

    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage,
      set filter(_value) {},
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,ok');

    class FakeImage {
      set src(value) {
        this._src = value;
        this.naturalWidth = 256;
        this.naturalHeight = 256;
        this.onload?.();
      }

      get src() {
        return this._src;
      }
    }
    vi.stubGlobal('Image', FakeImage);

    await bakeDarkMapTilesForExport(container);

    expect(drawImage).toHaveBeenCalled();
    expect(img.src).toBe('data:image/png;base64,ok');
  });

  it('leaves the tile untouched when it fails to load', async () => {
    const container = document.createElement('div');
    container.innerHTML = `
      <div class="leaflet-tile-pane">
        <img src="https://tile.openstreetmap.org/2/1/1.png" />
      </div>
    `;
    const img = container.querySelector('img');
    const originalSrc = img.src;

    class FailingImage {
      set src(value) {
        this._src = value;
        this.onerror?.();
      }

      get src() {
        return this._src;
      }
    }
    vi.stubGlobal('Image', FailingImage);

    await bakeDarkMapTilesForExport(container);

    expect(img.src).toBe(originalSrc);
  });
});

describe('getExportBackgroundColor', () => {
  it('returns white in light mode', () => {
    expect(getExportBackgroundColor(false)).toBe('#ffffff');
  });

  it('falls back to the dark navy when the body has no background set', () => {
    expect(getExportBackgroundColor(true)).toBe('#1B2A41');
  });

  it('uses the computed body background when dark mode has one set', () => {
    document.body.style.backgroundColor = 'rgb(10, 20, 30)';
    expect(getExportBackgroundColor(true)).toBe('rgb(10, 20, 30)');
    document.body.style.backgroundColor = '';
  });
});
