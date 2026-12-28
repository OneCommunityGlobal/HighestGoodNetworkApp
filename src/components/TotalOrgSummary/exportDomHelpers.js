// Shared by the Save as PDF and Export as JPEG flows: both clone the live report into an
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

export function copyLiveCanvasesToClone(liveCanvases, clonedCanvases) {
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

export function getExportBackgroundColor(darkMode) {
  if (!darkMode) return '#ffffff';
  const bodyBg = window.getComputedStyle(document.body).backgroundColor;
  const isTransparent = !bodyBg || bodyBg === 'transparent' || bodyBg === 'rgba(0, 0, 0, 0)';
  return isTransparent ? '#1B2A41' : bodyBg;
}
