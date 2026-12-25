import html2canvas from 'html2canvas';
import styles from './TotalOrgSummary.module.css';

// These mirror the sizing/collapse rules generateTotalOrgPdf (TotalOrgSummary.jsx) already
// uses for Save as PDF. Kept as separate copies here (instead of importing from that file)
// so Save as PDF's own code never has to change for this feature.
export const JPEG_EXPORT_MAX_CAPTURE_SCALE = 2;
export const JPEG_EXPORT_MAX_CANVAS_PIXELS = 16000000; // Safari's canvas area limit.
export const JPEG_EXPORT_FULL_QUALITY = 0.95;
export const JPEG_EXPORT_BLOG_MAX_BYTES = 150 * 1024;
export const JPEG_EXPORT_MIN_QUALITY = 0.4;
export const JPEG_EXPORT_QUALITY_STEPS = [0.8, 0.7, 0.6, 0.5, JPEG_EXPORT_MIN_QUALITY];
export const JPEG_EXPORT_SCALE_STEPS = [1, 0.85, 0.7, 0.55, 0.4];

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

function scaleCanvas(sourceCanvas, scale) {
  const scaled = document.createElement('canvas');
  scaled.width = Math.max(1, Math.round(sourceCanvas.width * scale));
  scaled.height = Math.max(1, Math.round(sourceCanvas.height * scale));
  const ctx = scaled.getContext('2d');
  ctx.drawImage(sourceCanvas, 0, 0, scaled.width, scaled.height);
  return scaled;
}

// Tries full resolution first and only lowers quality, then resolution, as far as needed -
// shrinking resolution hurts text readability more than lowering JPEG quality does.
export async function compressJpegUnderLimit(
  sourceCanvas,
  maxBytes = JPEG_EXPORT_BLOG_MAX_BYTES,
  { qualities = JPEG_EXPORT_QUALITY_STEPS, scaleSteps = JPEG_EXPORT_SCALE_STEPS } = {},
) {
  let smallest = null;
  for (let i = 0; i < scaleSteps.length; i += 1) {
    const scale = scaleSteps[i];
    const canvas = scale === 1 ? sourceCanvas : scaleCanvas(sourceCanvas, scale);
    for (let j = 0; j < qualities.length; j += 1) {
      // eslint-disable-next-line no-await-in-loop
      const blob = await canvasToJpegBlob(canvas, qualities[j]);
      if (!blob) continue;
      if (!smallest || blob.size < smallest.size) smallest = blob;
      if (blob.size <= maxBytes) return blob;
    }
  }
  // Best effort: the limit couldn't be met even at the lowest quality/resolution tried.
  return smallest;
}

function removeCollapsedSectionsForExport(clonedContent) {
  clonedContent.querySelectorAll('.Collapsible').forEach(collapsible => {
    const trigger = collapsible.querySelector('.Collapsible__trigger');
    if (!trigger || !trigger.classList.contains('is-open')) {
      collapsible.remove();
    }
  });
}

function copyLiveCanvasesToClone(liveCanvases, clonedCanvases) {
  clonedCanvases.forEach(clonedCanvas => {
    try {
      const match = liveCanvases.find(
        liveCanvas =>
          liveCanvas.width === clonedCanvas.width &&
          liveCanvas.height === clonedCanvas.height &&
          liveCanvas.parentNode?.className === clonedCanvas.parentNode?.className,
      );
      if (match) {
        const ctx = clonedCanvas.getContext('2d');
        ctx.clearRect(0, 0, clonedCanvas.width, clonedCanvas.height);
        ctx.drawImage(match, 0, 0);
      }
      if (clonedCanvas.width > 0 && clonedCanvas.height > 0) {
        const img = document.createElement('img');
        img.src = clonedCanvas.toDataURL('image/png');
        img.width = clonedCanvas.width;
        img.height = clonedCanvas.height;
        img.style.cssText = clonedCanvas.style.cssText;
        clonedCanvas.parentNode.replaceChild(img, clonedCanvas);
      }
    } catch (err) {
      /* ignore */
    }
  });
}

function replaceCanvasesWithImages(canvasElements) {
  const originalCanvases = [];
  canvasElements.forEach(canvasElem => {
    try {
      const img = document.createElement('img');
      img.src = canvasElem.toDataURL('image/png');
      img.width = canvasElem.width;
      img.height = canvasElem.height;
      img.style.cssText = canvasElem.style.cssText;
      originalCanvases.push({ canvas: canvasElem, parent: canvasElem.parentNode });
      canvasElem.parentNode.replaceChild(img, canvasElem);
    } catch (err) {
      /* ignore */
    }
  });
  return originalCanvases;
}

function restoreCanvases(originalCanvases) {
  originalCanvases.forEach(({ canvas, parent }) => {
    const img = parent.querySelector('img');
    if (img) img.replaceWith(canvas);
  });
}

function removeExportHiddenElements(clonedContent) {
  clonedContent.querySelectorAll('[data-export-hide]').forEach(el => el.remove());
}

// Elements marked data-export-expand (e.g. the Anniversary Celebrated list) use a
// fixed max-height + scroll on the live page; for a static capture that just clips
// content mid-row, so let them render at their full natural height instead.
function expandScrollableExportSections(clonedContent) {
  clonedContent.querySelectorAll('[data-export-expand]').forEach(el => {
    el.style.maxHeight = 'none';
    el.style.overflow = 'visible';
  });
}

// Elements marked data-export-plain (e.g. the Team Stats minimum-members dropdown
// button) should keep their text content but lose the interactive-control chrome
// (border/background/padding/shadow/cursor) that makes them look clickable in a still image.
function plainifyExportElements(clonedContent) {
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
function replaceSelectsWithPlainText(clonedContent) {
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

function getExportBackgroundColor(darkMode) {
  if (!darkMode) return '#ffffff';
  const bodyBg = window.getComputedStyle(document.body).backgroundColor;
  const isTransparent = !bodyBg || bodyBg === 'transparent' || bodyBg === 'rgba(0, 0, 0, 0)';
  return isTransparent ? '#1B2A41' : bodyBg;
}

function buildExportContainer(darkMode) {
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

function downloadBlob(blob, filename) {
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
  const chartCanvases = document.querySelectorAll(
    '[data-chart="volunteer-status"] canvas, [data-chart="mentor-status"] canvas',
  );
  const originalCanvases = replaceCanvasesWithImages(chartCanvases);

  const container = buildExportContainer(darkMode);
  const clonedContent = rootRef.current.cloneNode(true);
  clonedContent
    .querySelectorAll('[data-pdf-hide], .controls, .no-print')
    .forEach(el => el.remove());
  removeCollapsedSectionsForExport(clonedContent);
  removeExportHiddenElements(clonedContent);
  expandScrollableExportSections(clonedContent);
  plainifyExportElements(clonedContent);
  replaceSelectsWithPlainText(clonedContent);
  copyLiveCanvasesToClone(
    Array.from(document.querySelectorAll('canvas')),
    Array.from(clonedContent.querySelectorAll('canvas')),
  );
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
    document.body.removeChild(container);
  }
}
