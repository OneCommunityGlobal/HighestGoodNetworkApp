// Shared by the Save as PDF and Download Website Images flows: both clone the live report into an
// offscreen container, so they need the same canvas-swapping and collapsed-section handling
// to keep the capture faithful to what's on screen.

function canvasToImageElement(canvas) {
  const img = document.createElement('img');
  img.src = canvas.toDataURL('image/png');
  img.width = canvas.width;
  img.height = canvas.height;
  img.style.cssText = canvas.style.cssText;
  return img;
}

export function replaceCanvasesWithImages(canvasElements) {
  const originalCanvases = [];
  canvasElements.forEach(canvasElem => {
    try {
      const img = canvasToImageElement(canvasElem);
      originalCanvases.push({ canvas: canvasElem, parent: canvasElem.parentNode });
      canvasElem.parentNode.replaceChild(img, canvasElem);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('Error converting canvas to image:', err);
    }
  });
  return originalCanvases;
}

export function restoreCanvases(originalCanvases) {
  originalCanvases.forEach(({ canvas, parent }) => {
    const img = parent.querySelector('img');
    if (img) img.replaceWith(canvas);
  });
}

// Two charts the same size and in a same-class wrapper (e.g. Actual Hours Worked and
// Weekly Committed Hours) are indistinguishable by width/height/parent class alone, which
// used to pair a clone with the wrong live canvas. Tagging every live canvas with its
// position before cloning - and matching on that tag instead - keeps each clone paired with
// the one live canvas it actually came from, even after collapsed sections remove others
// from the clone's list.
export function tagLiveCanvasesForExport(rootEl) {
  const canvases = Array.from(rootEl.querySelectorAll('canvas'));
  canvases.forEach((canvas, index) => {
    canvas.dataset.exportCanvasIndex = String(index);
  });
  return canvases;
}

export function untagLiveCanvasesForExport(taggedCanvases) {
  taggedCanvases.forEach(canvas => {
    delete canvas.dataset.exportCanvasIndex;
  });
}

export function copyLiveCanvasesToClone(liveCanvases, clonedCanvases) {
  const liveByTag = new Map(
    liveCanvases
      .filter(canvas => canvas.dataset.exportCanvasIndex !== undefined)
      .map(canvas => [canvas.dataset.exportCanvasIndex, canvas]),
  );

  clonedCanvases.forEach(clonedCanvas => {
    try {
      const match = liveByTag.get(clonedCanvas.dataset.exportCanvasIndex);
      if (match) {
        const ctx = clonedCanvas.getContext('2d');
        ctx.clearRect(0, 0, clonedCanvas.width, clonedCanvas.height);
        ctx.drawImage(match, 0, 0);
      }
      if (clonedCanvas.width > 0 && clonedCanvas.height > 0) {
        const img = canvasToImageElement(clonedCanvas);
        clonedCanvas.parentNode.replaceChild(img, clonedCanvas);
      }
    } catch (err) {
      /* ignore */
    }
  });
}

export function removeCollapsedSections(clonedContent) {
  clonedContent.querySelectorAll('.Collapsible').forEach(collapsible => {
    const trigger = collapsible.querySelector('.Collapsible__trigger');
    if (!trigger?.classList.contains('is-open')) {
      collapsible.remove();
    }
  });
}

// Must match the filter in GlobalVolunteerMap.module.css's .volunteerMapDarkTiles - html2canvas
// 1.4 does not support the CSS `filter` property, so dark-mode map tiles capture at their
// original light colors unless the filter is baked into each tile's pixels first.
const DARK_MAP_TILE_FILTER = 'invert(1) hue-rotate(180deg) brightness(0.9) contrast(0.9)';

export async function bakeDarkMapTilesForExport(clonedContent) {
  const tileImages = Array.from(clonedContent.querySelectorAll('.leaflet-tile-pane img'));

  await Promise.all(
    tileImages.map(
      img =>
        new Promise(resolve => {
          const reloaded = new Image();
          reloaded.crossOrigin = 'anonymous';
          reloaded.onload = () => {
            try {
              const canvas = document.createElement('canvas');
              canvas.width = reloaded.naturalWidth || reloaded.width;
              canvas.height = reloaded.naturalHeight || reloaded.height;
              const ctx = canvas.getContext('2d');
              ctx.filter = DARK_MAP_TILE_FILTER;
              ctx.drawImage(reloaded, 0, 0);
              img.src = canvas.toDataURL('image/png');
            } catch (err) {
              // Tile could not be re-fetched with CORS or drawn; it keeps its light colors.
            }
            resolve();
          };
          reloaded.onerror = () => resolve();
          reloaded.src = img.src;
        }),
    ),
  );
}

export function getExportBackgroundColor(darkMode) {
  if (!darkMode) return '#ffffff';
  const bodyBg = window.getComputedStyle(document.body).backgroundColor;
  const isTransparent = !bodyBg || bodyBg === 'transparent' || bodyBg === 'rgba(0, 0, 0, 0)';
  return isTransparent ? '#1B2A41' : bodyBg;
}
