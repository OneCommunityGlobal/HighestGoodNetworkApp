import { render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter } from 'react-router-dom';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import ProjectSummary from '../ProjectSummary';
import { createEmailSummary } from '../emailProjectSummaries';
import { createProjectSummariesPdf } from '../exportProjectSummaries';
import { projectKpiReport, reportingPeriod } from './projectKpiFixtures';

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }) => <div>{children}</div>,
  LineChart: ({ children }) => <div>{children}</div>,
  Line: () => null,
}));

const alphaId = '507f1f77bcf86cd799439011';
const betaId = '507f1f77bcf86cd799439012';
const generatedAt = new Date('2024-04-01T12:34:56.000Z');

function setupSummaries(configureReports) {
  const alphaReport = projectKpiReport(alphaId);
  const betaReport = projectKpiReport(betaId);
  betaReport.metrics.members.value = 0;
  configureReports?.(alphaReport, betaReport);
  const store = createStore(() => ({ theme: { darkMode: true } }));
  render(
    <Provider store={store}>
      <MemoryRouter>
        <ProjectSummary
          project={{ _id: alphaId, name: 'Alpha & Garden', members: [] }}
          kpiReport={alphaReport}
          reportingPeriod={reportingPeriod}
        />
        <ProjectSummary
          project={{ _id: betaId, name: 'Beta', members: [] }}
          kpiReport={betaReport}
          reportingPeriod={reportingPeriod}
        />
      </MemoryRouter>
    </Provider>,
  );
  return screen.getAllByRole('region');
}

describe('createEmailSummary', () => {
  it('includes only the selected project, its eight values and their availability', () => {
    const summaries = setupSummaries();
    const result = createEmailSummary({ summaries, selectedProjectIds: [alphaId], generatedAt });
    expect(result.body).toContain('Alpha & Garden Summary');
    expect(result.body).not.toContain('Beta Summary');
    expect(result.body).toContain('Hours: 0 hours [Available]');
    expect(result.body).toContain('Materials Cost: 12 [Partial]');
    expect(result.body).toContain('not verified spending');
    expect(result.body).toContain('Equipment Cost: N/A [Unavailable]');
    expect(result.body).toContain('Equipment prices are unavailable.');
    expect(result.body).toContain('Wood (3 approved requests) [Partial]');
    expect(result.body).toContain('Alerts unavailable: Project-specific reorder thresholds');
    expect(result.body).not.toContain('View Details');
    expect(result.body).not.toContain('About Hours');
    expect(result.body).not.toContain('USD');
    expect(result.body).toContain('Current dashboard snapshot; source measurement times may vary.');
    expect(result.body).toContain('Generated: 2024-04-01T12:34:56.000Z');
    expect(result.body).not.toContain('statusStartDate');
    expect(result.mailto).toBeNull();
    expect(result.summaries).toHaveLength(1);
  });

  it('includes verified alert severity and explanations in email and PDF output', async () => {
    const summaries = setupSummaries(alpha => {
      alpha.metrics.hours.alerts = {
        availability: 'AVAILABLE',
        severity: 'normal',
        explanation: 'Verified hours check passed.',
        unavailableReason: null,
      };
      alpha.metrics.rentals.alerts = {
        availability: 'AVAILABLE',
        severity: 'critical',
        explanation: 'A verified active rental is overdue.',
        unavailableReason: null,
      };
      alpha.metrics.stockHealth.alerts = {
        availability: 'AVAILABLE',
        severity: 'warning',
        explanation: 'Stock is at the verified reorder level.',
        unavailableReason: null,
      };
    });
    const email = createEmailSummary({ summaries, selectedProjectIds: [alphaId], generatedAt });
    expect(email.body).toContain('Verified: Normal: Verified hours check passed.');
    expect(email.body).toContain('Critical: A verified active rental is overdue.');
    expect(email.body).toContain('Warning: Stock is at the verified reorder level.');

    const pdf = {
      internal: { pageSize: { getWidth: () => 297, getHeight: () => 210 } },
      addImage: vi.fn(),
      addPage: vi.fn(),
      output: vi.fn(() => new Blob(['pdf'], { type: 'application/pdf' })),
    };
    jsPDF.mockImplementation(() => pdf);
    html2canvas.mockResolvedValue({
      width: 1120,
      height: 480,
      toDataURL: () => 'data:image/png;base64,test',
    });
    await createProjectSummariesPdf({
      summaries: email.summaries,
      selectionContext: email.selectionContext,
      reportContext: email.reportContext,
      generatedAt,
    });
    const block = html2canvas.mock.calls[html2canvas.mock.calls.length - 1][0];
    expect(block).toHaveTextContent('Verified: Normal: Verified hours check passed.');
    expect(block).toHaveTextContent('Critical: A verified active rental is overdue.');
    expect(block).toHaveTextContent('Warning: Stock is at the verified reorder level.');
  });

  it('includes multiple selected projects and preserves zero members', () => {
    const summaries = setupSummaries();
    const result = createEmailSummary({
      summaries,
      selectedProjectIds: [alphaId, betaId],
      generatedAt,
    });

    expect(result.body).toContain('Selected project summaries: 2');
    expect(result.body).toContain('Alpha & Garden Summary');
    expect(result.body).toContain('Beta Summary');
    expect(result.body).toContain('Members: 0 members [Available]');
    expect(result.mailto).toBeNull();
  });

  it('uses the real selected cards for a PDF with partial and unavailable explanations', async () => {
    const summaries = setupSummaries();
    const email = createEmailSummary({ summaries, selectedProjectIds: [alphaId], generatedAt });
    const pdf = {
      internal: { pageSize: { getWidth: () => 297, getHeight: () => 210 } },
      addImage: vi.fn(),
      addPage: vi.fn(),
      output: vi.fn(() => new Blob(['pdf'], { type: 'application/pdf' })),
    };
    jsPDF.mockImplementation(() => pdf);
    html2canvas.mockResolvedValue({
      width: 1120,
      height: 480,
      toDataURL: () => 'data:image/png;base64,test',
    });
    const result = await createProjectSummariesPdf({
      summaries: email.summaries,
      selectionContext: email.selectionContext,
      reportContext: email.reportContext,
      generatedAt,
    });
    expect(result.blob.type).toBe('application/pdf');
    const block = html2canvas.mock.calls[html2canvas.mock.calls.length - 1][0];
    expect(block).toHaveTextContent('Alpha & Garden Summary');
    expect(block).not.toHaveTextContent('Beta Summary');
    expect(block).toHaveTextContent('Availability: PARTIAL');
    expect(block).toHaveTextContent('not verified spending');
    expect(block).toHaveTextContent(
      'Availability: UNAVAILABLE - Equipment prices are unavailable.',
    );
    expect(block).toHaveTextContent('Project-specific reorder thresholds are not available.');
  });

  it('uses only an explicitly supplied verified KPI period', () => {
    const summaries = setupSummaries();
    const result = createEmailSummary({
      summaries,
      selectedProjectIds: [alphaId],
      generatedAt,
      reportingPeriod,
    });
    expect(result.reportContext).toContain('2024-03-31 to 2024-03-31 (UTC)');
    expect(result.reportContext).toContain(
      'Snapshot metrics may have different measurement dates.',
    );
    expect(() =>
      createEmailSummary({
        summaries,
        selectedProjectIds: [alphaId],
        generatedAt,
        reportingPeriod: { ...reportingPeriod, timezone: 'local' },
      }),
    ).toThrow('KPI reporting period is invalid');
  });

  it('rejects empty, missing, duplicate and incomplete selections', () => {
    const summaries = setupSummaries();
    expect(() => createEmailSummary({ summaries, selectedProjectIds: [], generatedAt })).toThrow(
      'Select at least one project',
    );
    expect(() =>
      createEmailSummary({ summaries, selectedProjectIds: ['missing'], generatedAt }),
    ).toThrow('selected project summaries are not available');
    expect(() =>
      createEmailSummary({ summaries, selectedProjectIds: [alphaId, alphaId], generatedAt }),
    ).toThrow('selected project summaries are not available');
    within(summaries[0])
      .getByRole('article', { name: 'Hours' })
      .remove();
    expect(() =>
      createEmailSummary({ summaries, selectedProjectIds: [alphaId], generatedAt }),
    ).toThrow('summary is incomplete');
  });

  it('refuses to share a still-loading card', () => {
    const summaries = setupSummaries();
    within(summaries[0])
      .getByRole('article', { name: 'Hours' })
      .setAttribute('aria-busy', 'true');
    expect(() =>
      createEmailSummary({ summaries, selectedProjectIds: [alphaId], generatedAt }),
    ).toThrow('finish loading');
  });

  it('rejects a summary with an incorrect or duplicated KPI key', () => {
    const summaries = setupSummaries();
    within(summaries[0])
      .getByRole('article', { name: 'Hours' })
      .setAttribute('data-kpi-key', 'members');
    expect(() =>
      createEmailSummary({ summaries, selectedProjectIds: [alphaId], generatedAt }),
    ).toThrow('invalid KPI cards');
  });
});
