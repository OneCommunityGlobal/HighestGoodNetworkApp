import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import cardStyles from './ProjectKpiCard.module.css';

const WIDTH = 1120;
const MAX_PNG_PIXELS = 16000000;
const MAX_PNG_HEIGHT = 16000;
const MIN_PDF_SCALE = 0.7;
const TEXT_COLOR = '#172b3a';

function setExportTextColor(element) {
  element.style.setProperty('color', TEXT_COLOR, 'important');
  element.style.setProperty('-webkit-text-fill-color', TEXT_COLOR, 'important');
  element.style.setProperty('text-shadow', 'none', 'important');
}

function makeText(tag, text, size) {
  const element = document.createElement(tag);
  element.textContent = text;
  element.style.cssText = `margin:0;padding:4px 0;font-size:${size}px;line-height:1.3;overflow-wrap:anywhere;`;
  setExportTextColor(element);
  return element;
}

function createReport(
  summaries,
  selectionContext,
  generatedAt,
  { reportContext, includeAvailability },
) {
  const stage = document.createElement('div');
  stage.setAttribute('aria-hidden', 'true');
  stage.style.cssText = `position:fixed;left:-10000px;top:0;width:${WIDTH}px;background:#fff;color:${TEXT_COLOR};font-family:Arial,sans-serif;`;
  const blocks = [];

  summaries.forEach(summary => {
    const cards = Array.from(summary.querySelectorAll('article'));
    if (!cards.length) throw new Error('A project summary contains no KPI cards.');
    const block = document.createElement('div');
    block.style.cssText = `box-sizing:border-box;width:${WIDTH}px;padding:20px;background:#fff;`;
    block.append(
      makeText('h1', 'Building Management KPI Summary', 28),
      makeText('p', `Generated: ${generatedAt.toISOString()}`, 16),
      makeText('p', selectionContext, 16),
    );
    if (reportContext) block.appendChild(makeText('p', reportContext, 16));
    block.appendChild(makeText('h2', summary.getAttribute('aria-label') || 'Project Summary', 22));
    const grid = document.createElement('div');
    grid.style.cssText = 'display:flex;flex-wrap:wrap;align-items:stretch;';
    cards.forEach(card => {
      const cell = document.createElement('div');
      cell.style.cssText = 'box-sizing:border-box;flex:0 0 25%;width:25%;padding:6px;';
      const copy = card.cloneNode(true);
      copy.classList.remove(cardStyles.darkCard);
      copy
        .querySelectorAll(
          `button, a, input, select, textarea, [role="button"], [role="tooltip"], [hidden], .${cardStyles.srOnly}`,
        )
        .forEach(control => control.remove());
      if (includeAvailability) {
        const availability = card.dataset.kpiAvailability;
        if (!['AVAILABLE', 'PARTIAL', 'UNAVAILABLE'].includes(availability)) {
          throw new Error('A KPI card has no shareable availability state.');
        }
        const reason = card.dataset.kpiReason;
        copy.appendChild(
          makeText('p', `Availability: ${availability}${reason ? ` - ${reason}` : ''}`, 12),
        );
      }
      copy.style.setProperty('background-color', '#ffffff', 'important');
      copy.style.setProperty('border-color', '#c9d8e1', 'important');
      copy.style.boxSizing = 'border-box';
      copy.style.height = '100%';
      copy.style.overflowWrap = 'anywhere';
      copy.querySelectorAll(`.${cardStyles.warning}, .${cardStyles.critical}`).forEach(alert => {
        alert.style.boxSizing = 'border-box';
        alert.style.maxWidth = '100%';
        alert.style.overflowWrap = 'anywhere';
      });
      [copy, ...copy.querySelectorAll('*')].forEach(setExportTextColor);
      cell.appendChild(copy);
      grid.appendChild(cell);
    });
    block.appendChild(grid);
    stage.appendChild(block);
    blocks.push(block);
  });
  return { stage, blocks };
}

async function captureBlocks(stage, blocks) {
  document.body.appendChild(stage);
  const images = [];
  for (const block of blocks) {
    // The clone is moved into the viewport; the real page and scroll position stay untouched.
    const image = await html2canvas(block, {
      scale: 1,
      backgroundColor: '#ffffff',
      windowWidth: WIDTH,
      logging: false,
      onclone: clonedDocument => {
        const clone = clonedDocument.getElementById(stage.id);
        if (!clone) throw new Error('Unable to prepare the report for capture.');
        clone.style.position = 'absolute';
        clone.style.left = '0';
        clone.style.top = '0';
      },
    });
    if (!image?.width || !image?.height) throw new Error('Unable to capture report content.');
    images.push(image);
  }
  return images;
}

function savePng(images, filename) {
  const width = Math.max(...images.map(image => image.width));
  const height = images.reduce((total, image) => total + image.height, 0);
  if (height > MAX_PNG_HEIGHT || width * height > MAX_PNG_PIXELS) {
    throw new Error('The PNG is too large. Select fewer projects or export a PDF.');
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create the PNG image.');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  let y = 0;
  images.forEach(image => {
    context.drawImage(image, 0, y);
    y += image.height;
  });
  const data = canvas.toDataURL('image/png');
  if (!data || data === 'data:,') throw new Error('Unable to generate the PNG image.');
  const link = document.createElement('a');
  link.href = data;
  link.download = filename;
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
  }
}

function buildPdf(images) {
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const margin = 10;
  const pageWidth = pdf.internal.pageSize.getWidth();
  const width = pageWidth - margin * 2;
  const height = pdf.internal.pageSize.getHeight() - margin * 2;
  images.forEach((image, index) => {
    const imageWidth = Math.min(width, (height * image.width) / image.height);
    if (imageWidth < width * MIN_PDF_SCALE) {
      throw new Error('A project summary is too tall to fit legibly on a PDF page.');
    }
    if (index) pdf.addPage();
    const data = image.toDataURL('image/png');
    if (!data || data === 'data:,') throw new Error('Unable to generate PDF image data.');
    pdf.addImage(
      data,
      'PNG',
      (pageWidth - imageWidth) / 2,
      margin,
      imageWidth,
      (image.height * imageWidth) / image.width,
    );
  });
  return pdf;
}

async function captureReport({
  summaries,
  selectionContext,
  generatedAt,
  reportContext,
  includeAvailability,
}) {
  if (!summaries.length) throw new Error('No project summaries are available to export.');
  const { stage, blocks } = createReport(summaries, selectionContext, generatedAt, {
    reportContext,
    includeAvailability,
  });
  stage.id = `kpi-export-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}`;
  try {
    return await captureBlocks(stage, blocks);
  } finally {
    stage.remove();
  }
}

export async function exportProjectSummaries({
  summaries,
  selectionContext,
  format,
  generatedAt = new Date(),
  reportContext,
  includeAvailability = false,
}) {
  if (!['pdf', 'png'].includes(format)) throw new Error('Unsupported export format.');
  const images = await captureReport({
    summaries,
    selectionContext,
    generatedAt,
    reportContext,
    includeAvailability,
  });
  const filename = `building-kpi-summary-${generatedAt.toISOString().slice(0, 10)}.${format}`;
  if (format === 'pdf') buildPdf(images).save(filename);
  else savePng(images, filename);
}

export async function createProjectSummariesPdf({
  summaries,
  selectionContext,
  generatedAt,
  reportContext,
}) {
  const images = await captureReport({
    summaries,
    selectionContext,
    generatedAt,
    reportContext,
    includeAvailability: true,
  });
  const blob = buildPdf(images).output('blob');
  if (!(blob instanceof Blob) || !blob.size) throw new Error('Unable to generate the PDF.');
  return {
    blob,
    filename: `building-kpi-summary-${generatedAt.toISOString().slice(0, 10)}.pdf`,
  };
}
