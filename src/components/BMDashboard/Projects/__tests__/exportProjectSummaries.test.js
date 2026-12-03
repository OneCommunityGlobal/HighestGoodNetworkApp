import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import cardStyles from '../ProjectKpiCard.module.css';
import { createProjectSummariesPdf, exportProjectSummaries } from '../exportProjectSummaries';

const pdf = {
  internal: { pageSize: { getWidth: () => 297, getHeight: () => 210 } },
  addPage: vi.fn(),
  addImage: vi.fn(),
  save: vi.fn(),
  output: vi.fn(() => new Blob(['pdf'], { type: 'application/pdf' })),
};

const titles = [
  'Hours',
  'Materials Cost',
  'Equipment Cost',
  'Waste %',
  'Members',
  'Rentals',
  'Most-Bought Material',
  'Stock Health',
];

function summary(name, darkMode = false) {
  const section = document.createElement('section');
  section.setAttribute('aria-label', `${name} Summary`);
  titles.forEach((title, index) => {
    const card = document.createElement('article');
    card.className = `${cardStyles.card} ${darkMode ? cardStyles.darkCard : ''}`;
    card.setAttribute('aria-label', title);
    card.dataset.kpiAvailability = index === 4 ? 'AVAILABLE' : 'UNAVAILABLE';
    if (index !== 4) card.dataset.kpiReason = 'No verified data.';
    const heading = document.createElement('h3');
    heading.textContent = title;
    heading.style.setProperty('color', darkMode ? '#fff' : '#333', 'important');
    const value = document.createElement('div');
    value.textContent = index === 4 ? '2 members' : 'N/A';
    value.style.setProperty('color', darkMode ? '#fff' : '#333', 'important');
    const button = document.createElement('button');
    button.textContent = 'Info';
    const hidden = document.createElement('span');
    hidden.className = cardStyles.srOnly;
    hidden.textContent = 'Hidden explanation';
    const tooltip = document.createElement('span');
    tooltip.setAttribute('role', 'tooltip');
    tooltip.textContent = 'Hidden tooltip';
    const hiddenNode = document.createElement('span');
    hiddenNode.hidden = true;
    hiddenNode.textContent = 'Hidden node';
    const link = document.createElement('a');
    link.textContent = 'View Details';
    const input = document.createElement('input');
    input.value = 'Interactive control';
    const roleButton = document.createElement('div');
    roleButton.setAttribute('role', 'button');
    roleButton.textContent = 'Interactive control';
    card.append(heading, value, button, hidden, tooltip, hiddenNode, link, input, roleButton);
    if (index === 1) {
      const explanation = document.createElement('div');
      explanation.textContent = 'Partial request indicator, not verified spending.';
      card.append(explanation);
    }
    if (index === 7) {
      const explanation = document.createElement('div');
      explanation.textContent = 'Alerts unavailable: Reorder thresholds are not available.';
      card.append(explanation);
    }
    if (index === 4) {
      const alert = document.createElement('span');
      alert.className = cardStyles.warning;
      alert.textContent = 'Warning: maintenance required';
      const comparison = document.createElement('div');
      comparison.textContent = '+12% WoW';
      const trend = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      trend.setAttribute('role', 'img');
      trend.setAttribute('aria-label', 'Members trend');
      card.append(alert, comparison, trend);
    }
    section.appendChild(card);
  });
  return section;
}

function mockPngDownload() {
  const context = { fillRect: vi.fn(), drawImage: vi.fn() };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,test');
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  return { context, click };
}

describe('project summary exports', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    jsPDF.mockImplementation(() => pdf);
    html2canvas.mockImplementation(async () => ({
      width: 1120,
      height: 480,
      toDataURL: () => 'data:image/png;base64,test',
    }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([false, true])(
    'exports one complete project on one landscape PDF page (dark mode: %s)',
    async darkMode => {
      const source = summary('Alpha', darkMode);
      const before = source.outerHTML;
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
      await exportProjectSummaries({
        summaries: [source],
        selectionContext: 'Selected project summaries: 1',
        format: 'pdf',
      });

      expect(jsPDF).toHaveBeenCalledWith({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      expect(html2canvas).toHaveBeenCalledTimes(1);
      const [block, options] = html2canvas.mock.calls[0];
      expect(block.textContent).toContain('Building Management KPI Summary');
      expect(block.textContent).toContain('Selected project summaries: 1');
      expect(block.textContent).toContain('Alpha Summary');
      expect(block.textContent).toContain('N/A');
      expect(block.textContent).toContain('2 members');
      expect(block.textContent).toContain('Warning: maintenance required');
      expect(block.textContent).toContain('+12% WoW');
      expect(block.textContent).toContain('Partial request indicator, not verified spending.');
      expect(block.textContent).toContain(
        'Alerts unavailable: Reorder thresholds are not available.',
      );
      expect(block.textContent).not.toContain('Hidden explanation');
      expect(block.textContent).not.toContain('Hidden tooltip');
      expect(block.textContent).not.toContain('Hidden node');
      expect(block.textContent).not.toContain('View Details');
      expect(block.textContent).not.toContain('Interactive control');
      expect(block.querySelectorAll('article')).toHaveLength(8);
      expect(block.querySelectorAll('svg[aria-label="Members trend"]')).toHaveLength(1);
      expect(block.querySelector('article[aria-label="Hours"] svg')).toBeNull();
      expect(block.querySelector('button, a, input, [role="button"], [role="tooltip"]')).toBeNull();
      expect(block.querySelector('article').classList.contains(cardStyles.darkCard)).toBe(false);
      expect(block.querySelector(`.${cardStyles.warning}`).style.maxWidth).toBe('100%');
      expect(block.querySelector(`.${cardStyles.warning}`).style.overflowWrap).toBe('anywhere');
      const cells = Array.from(block.querySelectorAll('article'), card => card.parentElement);
      expect(cells.every(cell => cell.style.flex === '0 0 25%')).toBe(true);
      [block.querySelector('h1'), block.querySelector('h2'), block.querySelector('h3')].forEach(
        element => {
          expect(element.style.color).toBe('rgb(23, 43, 58)');
          expect(element.style.getPropertyPriority('color')).toBe('important');
          expect(element.style.getPropertyValue('text-shadow')).toBe('none');
        },
      );
      expect(options.windowWidth).toBe(1120);
      expect(pdf.addPage).not.toHaveBeenCalled();
      expect(pdf.addImage).toHaveBeenCalledTimes(1);
      expect(pdf.save).toHaveBeenCalledWith(expect.stringMatching(/building-kpi-summary-.*\.pdf$/));
      expect(source.outerHTML).toBe(before);
      expect(scrollTo).not.toHaveBeenCalled();
      expect(document.querySelector('[id^="kpi-export-"]')).toBeNull();
    },
  );

  it('starts each selected project on its own PDF page', async () => {
    await exportProjectSummaries({
      summaries: [summary('Alpha'), summary('Beta')],
      selectionContext: 'Selected project summaries: 2',
      format: 'pdf',
    });

    expect(html2canvas).toHaveBeenCalledTimes(2);
    expect(html2canvas.mock.calls[0][0]).toHaveTextContent('Alpha Summary');
    expect(html2canvas.mock.calls[1][0]).toHaveTextContent('Beta Summary');
    expect(pdf.addImage).toHaveBeenCalledTimes(2);
    expect(pdf.addPage).toHaveBeenCalledTimes(1);
    pdf.addImage.mock.calls.forEach(([, , x, y, width, height]) => {
      expect(x).toBeGreaterThanOrEqual(10);
      expect(y).toBe(10);
      expect(x + width).toBeLessThanOrEqual(287);
      expect(y + height).toBeLessThanOrEqual(200);
    });
  });

  it('creates a shareable PDF blob with availability and reasons without downloading', async () => {
    const generatedAt = new Date('2024-04-01T12:00:00Z');
    const result = await createProjectSummariesPdf({
      summaries: [summary('Alpha')],
      selectionContext: 'Selected project summaries: 1',
      reportContext: 'Current dashboard snapshot; source measurement times may vary.',
      generatedAt,
    });
    expect(result.filename).toBe('building-kpi-summary-2024-04-01.pdf');
    expect(result.blob.type).toBe('application/pdf');
    expect(pdf.output).toHaveBeenCalledWith('blob');
    expect(pdf.save).not.toHaveBeenCalled();
    const block = html2canvas.mock.calls[0][0];
    expect(block).toHaveTextContent('Current dashboard snapshot');
    expect(block).toHaveTextContent('Availability: UNAVAILABLE - No verified data.');
    expect(block).toHaveTextContent('Availability: AVAILABLE');
    expect(document.querySelector('[id^="kpi-export-"]')).toBeNull();
  });

  it('cleans temporary DOM after a share PDF capture failure', async () => {
    html2canvas.mockRejectedValueOnce(new Error('capture failed'));
    await expect(
      createProjectSummariesPdf({
        summaries: [summary('Alpha')],
        selectionContext: 'Selected',
        generatedAt: new Date('2024-04-01T12:00:00Z'),
      }),
    ).rejects.toThrow('capture failed');
    expect(document.querySelector('[id^="kpi-export-"]')).toBeNull();
  });

  it('scales a taller project to fit without splitting or clipping', async () => {
    html2canvas.mockResolvedValue({
      width: 1120,
      height: 900,
      toDataURL: () => 'data:image/png;base64,test',
    });
    await exportProjectSummaries({
      summaries: [summary('Alpha')],
      selectionContext: 'Selected',
      format: 'pdf',
    });
    const [, , , y, width, height] = pdf.addImage.mock.calls[0];
    expect(width).toBeLessThan(277);
    expect(y + height).toBeCloseTo(200);
    expect(pdf.addPage).not.toHaveBeenCalled();
  });

  it.each([1, 2])('composes a compact PNG with %i projects', async count => {
    const { context, click } = mockPngDownload();
    const summaries = [summary('Alpha'), summary('Beta')].slice(0, count);
    await exportProjectSummaries({ summaries, selectionContext: 'Selected', format: 'png' });
    expect(html2canvas).toHaveBeenCalledTimes(count);
    expect(context.fillRect).toHaveBeenCalledWith(0, 0, 1120, count * 480);
    expect(context.drawImage).toHaveBeenCalledTimes(count);
    context.drawImage.mock.calls.forEach(([, x, y], index) => {
      expect(x).toBe(0);
      expect(y).toBe(index * 480);
    });
    expect(click).toHaveBeenCalledOnce();
    expect(document.querySelector('[id^="kpi-export-"]')).toBeNull();
  });

  it('cleans up after capture or save failures without modifying the source', async () => {
    const source = summary('Alpha', true);
    const before = source.outerHTML;
    html2canvas.mockRejectedValueOnce(new Error('capture failed'));
    await expect(
      exportProjectSummaries({ summaries: [source], selectionContext: 'Selected', format: 'pdf' }),
    ).rejects.toThrow('capture failed');
    pdf.save.mockImplementationOnce(() => {
      throw new Error('save failed');
    });
    await expect(
      exportProjectSummaries({ summaries: [source], selectionContext: 'Selected', format: 'pdf' }),
    ).rejects.toThrow('save failed');
    expect(source.outerHTML).toBe(before);
    expect(document.querySelector('[id^="kpi-export-"]')).toBeNull();
  });

  it('rejects empty or oversized PNG reports without downloading', async () => {
    await expect(
      exportProjectSummaries({ summaries: [], selectionContext: '', format: 'pdf' }),
    ).rejects.toThrow('No project summaries');
    html2canvas.mockResolvedValue({
      width: 1120,
      height: 15000,
      toDataURL: () => 'data:image/png;base64,test',
    });
    await expect(
      exportProjectSummaries({
        summaries: [summary('Alpha')],
        selectionContext: 'Selected',
        format: 'png',
      }),
    ).rejects.toThrow('PNG is too large');
    expect(document.querySelector('[id^="kpi-export-"]')).toBeNull();
  });

  it('cleans up the temporary download link and stage when PNG download fails', async () => {
    mockPngDownload();
    HTMLAnchorElement.prototype.click.mockImplementationOnce(() => {
      throw new Error('download failed');
    });
    await expect(
      exportProjectSummaries({
        summaries: [summary('Alpha')],
        selectionContext: 'Selected',
        format: 'png',
      }),
    ).rejects.toThrow('download failed');
    expect(document.querySelector('[id^="kpi-export-"]')).toBeNull();
    expect(document.querySelector('a[download]')).toBeNull();
  });

  it('rejects an illegibly tall project rather than clipping or splitting it', async () => {
    html2canvas.mockResolvedValue({
      width: 1120,
      height: 2000,
      toDataURL: () => 'data:image/png;base64,test',
    });
    await expect(
      exportProjectSummaries({
        summaries: [summary('Alpha')],
        selectionContext: 'Selected',
        format: 'pdf',
      }),
    ).rejects.toThrow('too tall to fit legibly');
    expect(pdf.save).not.toHaveBeenCalled();
    expect(document.querySelector('[id^="kpi-export-"]')).toBeNull();
  });
});
