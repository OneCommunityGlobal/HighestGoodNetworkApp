import moment from 'moment';

export const WEB_JPEG_MAX_BYTES = 150000;

export function getExpandedSections(container) {
  return Array.from(container.querySelectorAll('[data-pdf-section]'))
    .map(section => ({
      title: section.dataset.pdfTitle,
      content: section.querySelector('[data-pdf-content]'),
    }))
    .filter(section => section.content);
}

export function buildJPEGFilenames(startDate, endDate) {
  const start = moment.utc(startDate, 'YYYY-MM-DD', true).locale('en');
  const end = moment.utc(endDate, 'YYYY-MM-DD', true).locale('en');

  if (!start.isValid() || !end.isValid() || end.isBefore(start)) {
    throw new Error('Invalid report date range.');
  }

  let range;

  if (start.isSame(end, 'month')) {
    range = `${start.format('MMM-D')}-${end.format('D-YYYY')}`;
  } else if (start.isSame(end, 'year')) {
    range = `${start.format('MMM-D')}-${end.format('MMM-D-YYYY')}`;
  } else {
    range = `${start.format('MMM-D-YYYY')}-${end.format('MMM-D-YYYY')}`;
  }

  const base = `Total-Construction-Summary_${range}`;

  return {
    full: `${base}_full.jpg`,
    web: `${base}_web.jpg`,
  };
}

export function canvasToJPEG(canvas, quality = 1) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => {
        if (blob && blob.size > 0 && blob.type === 'image/jpeg') {
          resolve(blob);
        } else {
          reject(new Error('Unable to generate JPEG image.'));
        }
      },
      'image/jpeg',
      quality,
    );
  });
}

export function downloadJPEG(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = filename;

  try {
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function compressJPEG(sourceCanvas, maxBytes = WEB_JPEG_MAX_BYTES) {
  const canvas = document.createElement('canvas');
  const maxPixels = 2000000;
  const maxWidth = 1600;
  const quality = 0.8;

  let scale = Math.min(
    1,
    maxWidth / sourceCanvas.width,
    Math.sqrt(maxPixels / (sourceCanvas.width * sourceCanvas.height)),
  );

  try {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      canvas.width = Math.max(1, Math.floor(sourceCanvas.width * scale));
      canvas.height = Math.max(1, Math.floor(sourceCanvas.height * scale));

      const context = canvas.getContext('2d');

      if (!context) {
        throw new Error('Unable to create compression canvas.');
      }

      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';

      context.drawImage(sourceCanvas, 0, 0, canvas.width, canvas.height);

      // eslint-disable-next-line no-await-in-loop
      const blob = await canvasToJPEG(canvas, quality);

      if (blob.size < maxBytes) {
        return blob;
      }

      scale *= Math.max(0.25, Math.min(0.85, Math.sqrt(maxBytes / blob.size) * 0.95));
    }

    throw new Error('Unable to compress JPEG below the required file size.');
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

const LOADING_SELECTOR = [
  '.spinner-border',
  '.spinner-grow',
  '[role="progressbar"]',
  '[aria-busy="true"]',
  '[data-testid="loading"]',
  '[class*="spinner" i]',
].join(', ');

function isVisible(element) {
  return (
    element.getClientRects().length > 0 && window.getComputedStyle(element).visibility !== 'hidden'
  );
}

export function isSectionLoading(element) {
  const indicators = Array.from(element.querySelectorAll(LOADING_SELECTOR));

  if (indicators.some(isVisible)) {
    return true;
  }

  const text = element.innerText || '';

  return /\bloading\b/i.test(text);
}

const delay = ms =>
  new Promise(resolve => {
    setTimeout(resolve, ms);
  });

export async function waitForSectionsToLoad(
  sections,
  { timeout = 60000, pollInterval = 400, stableChecks = 3 } = {},
) {
  const start = Date.now();
  let readyChecks = 0;

  while (Date.now() - start < timeout) {
    const allReady = sections.every(
      section => section.content.isConnected && !isSectionLoading(section.content),
    );

    readyChecks = allReady ? readyChecks + 1 : 0;

    if (readyChecks >= stableChecks) {
      await delay(800);

      if (
        sections.every(section => section.content.isConnected && !isSectionLoading(section.content))
      ) {
        return;
      }

      readyChecks = 0;
    }

    // eslint-disable-next-line no-await-in-loop
    await delay(pollInterval);
  }

  throw new Error('Some report sections are still loading. Please wait and try exporting again.');
}

export async function stitchSections(sections, captureElement, reportLines = []) {
  if (!sections.length) {
    throw new Error('Expand at least one report section before exporting.');
  }

  const padding = 24;
  const titleHeight = 44;
  const gap = 20;
  const headerHeight = reportLines.length ? 40 + reportLines.length * 28 : 0;
  const captures = [];

  try {
    for (const section of sections) {
      if (!section.content.isConnected || isSectionLoading(section.content)) {
        throw new Error('Report content changed during export. Please try again.');
      }

      // eslint-disable-next-line no-await-in-loop
      const canvas = await captureElement(section.content, 1);

      captures.push({ title: section.title, canvas });

      if (!canvas.width || !canvas.height) {
        throw new Error('Unable to capture report section.');
      }
    }

    const width = Math.max(...captures.map(item => item.canvas.width)) + padding * 2;

    const height =
      padding * 2 +
      headerHeight +
      captures.reduce((total, item) => total + titleHeight + item.canvas.height + gap, 0);

    if (width > 32767 || height > 32767 || width * height > 100000000) {
      throw new Error('Report is too large to export as a single JPEG.');
    }

    const result = document.createElement('canvas');
    result.width = width;
    result.height = height;

    const context = result.getContext('2d');

    if (!context) {
      throw new Error('Unable to create report canvas.');
    }

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);

    let y = padding;

    if (reportLines.length) {
      context.fillStyle = '#212529';
      context.font = 'bold 24px Arial';
      context.fillText('Total Construction Summary', padding, y + 24);
      y += 40;

      context.font = '16px Arial';

      reportLines.forEach(line => {
        context.fillText(line, padding, y + 18);
        y += 28;
      });
    }

    captures.forEach(({ title, canvas }) => {
      context.fillStyle = '#212529';
      context.font = 'bold 20px Arial';
      context.fillText(title || '', padding, y + 28);

      y += titleHeight;

      context.drawImage(canvas, padding, y);

      y += canvas.height + gap;

      // Release section canvas immediately after stitching.
      canvas.width = 0;
      canvas.height = 0;
    });

    return result;
  } finally {
    captures.forEach(({ canvas }) => {
      canvas.width = 0;
      canvas.height = 0;
    });
  }
}
