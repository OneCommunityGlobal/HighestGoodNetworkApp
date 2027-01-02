import html2canvas from 'html2canvas';
import {
  bakeDarkMapTilesForExport,
  copyLiveCanvasesToClone,
  getExportBackgroundColor,
  mergeLeafletCanvasesForExport,
  preserveLiveMapHeight,
  removeCollapsedSections,
  replaceCanvasesWithImages,
  restoreCanvases,
  tagLiveCanvasesForExport,
  untagLiveCanvasesForExport,
} from './exportDomHelpers';
import styles from './TotalOrgSummary.module.css';

export const JPEG_EXPORT_MAX_CAPTURE_SCALE = 2;
export const JPEG_EXPORT_MAX_CANVAS_PIXELS = 16000000; // Safari's canvas area limit.
export const JPEG_EXPORT_FULL_QUALITY = 0.95;
export const JPEG_EXPORT_BLOG_WIDTH = 656; // the website's published content width
export const JPEG_EXPORT_BLOG_MAX_BYTES = 150 * 1024;
export const JPEG_EXPORT_MIN_QUALITY = 0.4;
export const JPEG_EXPORT_QUALITY_STEPS = [0.8, 0.7, 0.6, 0.5, JPEG_EXPORT_MIN_QUALITY];

export function getJpegCaptureScale(width, height) {
  if (!width || !height) return 1;
  const areaScale = Math.sqrt(JPEG_EXPORT_MAX_CANVAS_PIXELS / (width * height));
  return Math.min(JPEG_EXPORT_MAX_CAPTURE_SCALE, areaScale);
}

export function buildJpegExportFilenames(fromDate, toDate) {
  const range = fromDate && toDate ? `${fromDate}_to_${toDate}` : 'export';
  return {
    full: `total-org-summary-${range}-full.jpg`,
    blog: `total-org-summary-${range}-blog.jpg`,
  };
}

function canvasToJpegBlob(canvas, quality) {
  return new Promise(resolve => {
    canvas.toBlob(blob => resolve(blob), 'image/jpeg', quality);
  });
}

function scaleCanvasToWidth(sourceCanvas, targetWidth) {
  const scale = targetWidth / sourceCanvas.width;
  const scaled = document.createElement('canvas');
  scaled.width = targetWidth;
  scaled.height = Math.max(1, Math.round(sourceCanvas.height * scale));
  const ctx = scaled.getContext('2d');
  ctx.drawImage(sourceCanvas, 0, 0, scaled.width, scaled.height);
  return scaled;
}

// The blog image must always be exactly JPEG_EXPORT_BLOG_WIDTH wide to match the website's
// content column, so only JPEG quality is lowered to fit the byte budget - never the resolution.
export async function compressJpegUnderLimit(
  sourceCanvas,
  maxBytes = JPEG_EXPORT_BLOG_MAX_BYTES,
  { qualities = JPEG_EXPORT_QUALITY_STEPS, width = JPEG_EXPORT_BLOG_WIDTH } = {},
) {
  const canvas =
    sourceCanvas.width === width ? sourceCanvas : scaleCanvasToWidth(sourceCanvas, width);
  let smallest = null;
  for (const quality of qualities) {
    // eslint-disable-next-line no-await-in-loop
    const blob = await canvasToJpegBlob(canvas, quality);
    if (!blob) continue;
    if (!smallest || blob.size < smallest.size) smallest = blob;
    if (blob.size <= maxBytes) return blob;
  }
  // Best effort: the limit couldn't be met even at the lowest quality tried.
  return smallest;
}

export function removeExportHiddenElements(clonedContent) {
  clonedContent.querySelectorAll('[data-export-hide]').forEach(el => el.remove());
}

// Elements marked data-export-expand (e.g. the Anniversary Celebrated list) use a
// fixed max-height + scroll on the live page; for a static capture that just clips
// content mid-row, so let them render at their full natural height instead.
export function expandScrollableExportSections(clonedContent) {
  clonedContent.querySelectorAll('[data-export-expand]').forEach(el => {
    el.style.maxHeight = 'none';
    el.style.overflow = 'visible';
  });
}

// Elements marked data-export-plain (e.g. the Team Stats minimum-members dropdown
// button) should keep their text content but lose the interactive-control chrome
// (border/background/padding/shadow/cursor) that makes them look clickable in a still image.
export function plainifyExportElements(clonedContent) {
  clonedContent.querySelectorAll('[data-export-plain]').forEach(el => {
    Object.assign(el.style, {
      border: 'none',
      background: 'none',
      backgroundColor: 'transparent',
      padding: '0',
      boxShadow: 'none',
      cursor: 'default',
    });
  });
}

// Native <select> dropdowns (e.g. the "This year / Week" timeframe filters) render as
// interactive form chrome; swap each one for plain text showing its selected option.
export function replaceSelectsWithPlainText(clonedContent) {
  clonedContent.querySelectorAll('select').forEach(select => {
    const selectedOption = select.options[select.selectedIndex];
    const span = document.createElement('span');
    span.textContent = selectedOption ? selectedOption.text : '';
    span.style.cssText = select.style.cssText;
    span.style.border = 'none';
    span.style.background = 'none';
    select.parentNode.replaceChild(span, select);
  });
}

export function buildExportContainer(darkMode) {
  const container = document.createElement('div');
  container.id = 'jpeg-export-container';
  // Most of this page's dark-mode text/chart colors are CSS rules scoped to
  // `.containerTotalOrgWrapper.bg-oxford-blue` on the live <Container> - without both
  // classes here too, the clone falls back to light-mode text colors on dark backgrounds.
  container.className = `${styles.containerTotalOrgWrapper} ${
    darkMode ? 'bg-oxford-blue text-light' : 'cbg--white-smoke'
  }`;
  Object.assign(container.style, {
    width: '100%',
    position: 'absolute',
    left: '-9999px',
    top: '0',
    margin: '0',
    boxSizing: 'border-box',
  });
  return container;
}

// Forces the blog/full image layout as compact as the live page allows: the 5-card stat
// rows, the map/status pair, and the two chart pairs below never wrap onto extra rows, and
// collapsed-looking vertical gaps between sections are trimmed. Scoped to the export
// container only, so none of this touches the live page's own layout.
export function buildExportCompactStyles() {
  const style = document.createElement('style');
  style.textContent = `
    #jpeg-export-container [data-pdf-grid] {
      display: flex !important;
      flex-wrap: nowrap !important;
      gap: 12px !important;
    }
    #jpeg-export-container [data-pdf-grid] > * {
      flex: 1 1 0 !important;
      min-width: 0 !important;
    }
    #jpeg-export-container [data-export-row] {
      display: flex !important;
      flex-wrap: nowrap !important;
      align-items: flex-start !important;
    }
    #jpeg-export-container [data-export-row] > * {
      flex: 1 1 0 !important;
      max-width: 50% !important;
      min-width: 0 !important;
    }
    /* The map card must stretch to match the Volunteer Status card's height, same as the
       live page (align-items: stretch). generateTotalOrgJpeg also pins the cloned map to its
       live rendered height directly - see preserveLiveMapHeight - since the tiles/canvases
       pasted into the clone are a fixed-size snapshot that this row's 50/50 nowrap columns
       would otherwise crop short. */
    #jpeg-export-container [data-export-row="global-distribution"] {
      align-items: stretch !important;
    }
    #jpeg-export-container .Collapsible {
      margin: 6px 14px !important;
    }
    #jpeg-export-container .Collapsible__contentOuter > .Collapsible__contentInner {
      padding: 10px 10px 4px !important;
    }
    #jpeg-export-container .row {
      row-gap: 10px !important;
    }
  `;
  return style;
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function generateTotalOrgJpeg({ rootRef, darkMode, fromDate, toDate }) {
  // Tagged before anything is cloned or swapped to images, so each clone can be paired back
  // with the one live canvas it came from instead of guessing from size/parent class.
  const taggedCanvases = tagLiveCanvasesForExport(rootRef.current);

  const chartCanvases = document.querySelectorAll(
    '[data-chart="volunteer-status"] canvas, [data-chart="mentor-status"] canvas',
  );
  const originalCanvases = replaceCanvasesWithImages(chartCanvases);

  const container = buildExportContainer(darkMode);
  const clonedContent = rootRef.current.cloneNode(true);
  clonedContent
    .querySelectorAll('[data-pdf-hide], .controls, .no-print')
    .forEach(el => el.remove());
  removeCollapsedSections(clonedContent);
  removeExportHiddenElements(clonedContent);
  expandScrollableExportSections(clonedContent);
  plainifyExportElements(clonedContent);
  replaceSelectsWithPlainText(clonedContent);
  await mergeLeafletCanvasesForExport(rootRef.current, clonedContent);
  copyLiveCanvasesToClone(
    Array.from(rootRef.current.querySelectorAll('canvas')),
    Array.from(clonedContent.querySelectorAll('canvas')),
  );
  preserveLiveMapHeight(rootRef.current, clonedContent);
  if (darkMode) {
    await bakeDarkMapTilesForExport(clonedContent);
  }
  container.appendChild(buildExportCompactStyles());
  container.appendChild(clonedContent);
  document.body.appendChild(container);

  try {
    const width = container.scrollWidth;
    const height = container.scrollHeight;
    const canvas = await html2canvas(container, {
      scale: getJpegCaptureScale(width, height),
      useCORS: true,
      backgroundColor: getExportBackgroundColor(darkMode),
      windowWidth: width,
      windowHeight: height,
      logging: false,
    });
    if (!canvas) throw new Error('html2canvas failed to capture the content.');

    const { full, blog } = buildJpegExportFilenames(fromDate, toDate);

    const fullBlob = await canvasToJpegBlob(canvas, JPEG_EXPORT_FULL_QUALITY);
    if (!fullBlob) throw new Error('Could not generate the full-size JPEG.');
    downloadBlob(fullBlob, full);

    const blogBlob = await compressJpegUnderLimit(canvas, JPEG_EXPORT_BLOG_MAX_BYTES);
    if (!blogBlob) throw new Error('Could not generate the blog-size JPEG.');
    downloadBlob(blogBlob, blog);
  } finally {
    restoreCanvases(originalCanvases);
    untagLiveCanvasesForExport(taggedCanvases);
    container.remove();
  }
}
