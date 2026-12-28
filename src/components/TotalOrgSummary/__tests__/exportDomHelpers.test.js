import { describe, expect, it, vi } from 'vitest';
import {
  copyLiveCanvasesToClone,
  getExportBackgroundColor,
  removeCollapsedSections,
  replaceCanvasesWithImages,
  restoreCanvases,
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

describe('copyLiveCanvasesToClone', () => {
  it('draws the matching live canvas onto the clone when dimensions and parent class match', () => {
    const live = makeCanvas(30, 30);
    live.parentNode.className = 'chart-card';
    const drawImage = vi.fn();
    live.getContext = () => ({ drawImage, clearRect: vi.fn() });

    const clone = makeCanvas(30, 30);
    clone.parentNode.className = 'chart-card';
    const cloneDraw = vi.fn();
    const cloneClear = vi.fn();
    clone.getContext = () => ({ drawImage: cloneDraw, clearRect: cloneClear });

    copyLiveCanvasesToClone([live], [clone]);

    expect(cloneClear).toHaveBeenCalled();
    expect(cloneDraw).toHaveBeenCalledWith(live, 0, 0);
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
