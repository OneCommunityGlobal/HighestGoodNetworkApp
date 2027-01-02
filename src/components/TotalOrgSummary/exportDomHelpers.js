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

// Leaflet's heat layer canvas is sized exactly to the visible map viewport, but the Canvas
// renderer used for the green CircleMarker pins (preferCanvas) is deliberately oversized by
// Leaflet's own default ~20% renderer padding (so panning doesn't need an immediate redraw) and
// is positioned with its own offset transform to match. Once each is independently converted to
// an <img> with its own native size/transform, html2canvas does not correctly stack the two -
// the pins silently vanish from the capture even though both canvases still have the right pixel
// content at that point (confirmed by sampling each one's pixels right before capture). Flattening
// both into a single viewport-sized image - using each live canvas's getBoundingClientRect to line
// it up, then pinned flush to the clone's own top-left with no transform for html2canvas to misread
// - keeps the pins visible in the export. Must run before copyLiveCanvasesToClone, which would
// otherwise convert these same two canvases individually.
export async function mergeLeafletCanvasesForExport(liveRoot, clonedContent) {
  const liveContainer = liveRoot.querySelector('.leaflet-container');
  if (!liveContainer) return;
  const liveCanvases = Array.from(liveContainer.querySelectorAll('canvas'));
  if (liveCanvases.length < 2) return;

  const clonedContainer = clonedContent.querySelector('.leaflet-container');
  if (!clonedContainer) return;
  const clonedCanvases = Array.from(clonedContainer.querySelectorAll('canvas'));
  if (clonedCanvases.length !== liveCanvases.length) return;

  const containerRect = liveContainer.getBoundingClientRect();
  const width = Math.ceil(containerRect.width);
  const height = Math.ceil(containerRect.height);
  if (!width || !height) return;

  const merged = document.createElement('canvas');
  merged.width = width;
  merged.height = height;
  const ctx = merged.getContext('2d');
  liveCanvases.forEach(canvas => {
    const rect = canvas.getBoundingClientRect();
    try {
      ctx.drawImage(
        canvas,
        rect.left - containerRect.left,
        rect.top - containerRect.top,
        rect.width,
        rect.height,
      );
    } catch (err) {
      /* ignore */
    }
  });

  const img = document.createElement('img');
  img.src = merged.toDataURL('image/png');
  // The pre-existing `.containerTotalOrgWrapper img { height: auto !important; }` rule (see
  // TotalOrgSummary.module.css) wins over an inline (non-!important) CSS height, so without the
  // HTML width/height attributes below to give the browser an immediate intrinsic-size hint, it
  // computes this freshly created image's height as 0 until the data URL finishes decoding - by
  // which point html2canvas has already measured (and captured) an empty 0-height box.
  img.width = width;
  img.height = height;
  Object.assign(img.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    width: `${width}px`,
    height: `${height}px`,
    maxWidth: 'none',
    pointerEvents: 'none',
    // Leaflet's stylesheet gives .leaflet-pane (the map-pane this sits next to) z-index: 400.
    // An unpositioned z-index here defaults to "auto", which paints below any sibling with an
    // explicit z-index regardless of DOM order - hiding this image behind the tile pane. 400
    // matches the z-index the heat/marker canvases had in the original .leaflet-overlay-pane.
    zIndex: '400',
  });

  const mapPane = clonedContainer.querySelector('.leaflet-map-pane');
  if (mapPane?.nextSibling) {
    clonedContainer.insertBefore(img, mapPane.nextSibling);
  } else {
    clonedContainer.appendChild(img);
  }

  clonedCanvases.forEach(canvas => canvas.remove());

  // html2canvas paints this image's actual pixel data, not just its box - without waiting for
  // decode() to resolve, html2canvas can run (and capture a blank box) before the data URL set
  // above has finished decoding.
  try {
    await img.decode();
  } catch (err) {
    /* ignore */
  }
}

// The cloned Leaflet tiles/canvases are a fixed-size snapshot of the live map (.leaflet-container
// clips anything beyond its own box), but the export's compact 50/50 row layout shrinks the
// Volunteer Status column's natural height, which align-items: stretch then also imposes on the
// map - cropping its bottom (and the southernmost pins, e.g. Brazil) below the live-rendered
// height. Pinning the clone to the live map's actual height keeps the whole snapshot visible.
export function preserveLiveMapHeight(liveRoot, clonedContent) {
  const liveMap = liveRoot.querySelector('.leaflet-container');
  if (!liveMap) return;
  const liveHeight = liveMap.getBoundingClientRect().height;
  if (!liveHeight) return;
  clonedContent.querySelectorAll('.leaflet-container, .map-container').forEach(el => {
    el.style.setProperty('min-height', `${Math.ceil(liveHeight)}px`, 'important');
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
