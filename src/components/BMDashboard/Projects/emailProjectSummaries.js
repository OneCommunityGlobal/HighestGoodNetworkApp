import cardStyles from './ProjectKpiCard.module.css';
import { isReportingPeriod, KPI_METRIC_KEYS } from './projectKpiAdapter';

const MAX_MAILTO_LENGTH = 1800;
const SUBJECT = 'Building Management KPI Summary';
export const SNAPSHOT_CONTEXT = 'Current dashboard snapshot; source measurement times may vary.';
const AVAILABILITY_LABELS = {
  AVAILABLE: 'Available',
  PARTIAL: 'Partial',
  UNAVAILABLE: 'Unavailable',
};

export function reportContextForPeriod(reportingPeriod) {
  return reportingPeriod
    ? `KPI reporting period: ${reportingPeriod.startDate} to ${reportingPeriod.endDate} (UTC). Snapshot metrics may have different measurement dates.`
    : SNAPSHOT_CONTEXT;
}

function text(value) {
  return (value || '').replace(/\s+/g, ' ').trim();
}

function describeCard(card) {
  if (card.getAttribute('aria-busy') === 'true') {
    throw new Error('Wait for all KPI cards to finish loading before sharing.');
  }
  const title = text(card.querySelector('h3')?.textContent);
  const value = text(card.querySelector(`.${cardStyles.value}`)?.textContent);
  const availability = AVAILABILITY_LABELS[card.dataset.kpiAvailability];
  if (!title || !value || !availability) {
    throw new Error('A KPI card is incomplete and cannot be shared.');
  }
  const explanations = [
    text(card.dataset.kpiReason),
    ...Array.from(
      card.querySelectorAll(
        `.${cardStyles.comparison}, .${cardStyles.normal}, .${cardStyles.warning}, .${cardStyles.critical}`,
      ),
      element => text(element.textContent),
    ),
  ].filter(Boolean);
  const uniqueExplanations = [...new Set(explanations)];
  return [`${title}: ${value} [${availability}]`, ...uniqueExplanations.map(item => `  ${item}`)];
}

export function createEmailSummary({
  summaries,
  selectedProjectIds,
  generatedAt,
  reportingPeriod,
}) {
  if (!Array.isArray(selectedProjectIds) || !selectedProjectIds.length) {
    throw new Error('Select at least one project to email.');
  }
  if (!(generatedAt instanceof Date) || !Number.isFinite(generatedAt.getTime())) {
    throw new Error('The summary generation time is invalid.');
  }
  if (reportingPeriod && !isReportingPeriod(reportingPeriod)) {
    throw new Error('The KPI reporting period is invalid.');
  }

  const selectedIds = new Set(selectedProjectIds);
  const selected = (summaries || []).filter(summary => selectedIds.has(summary.dataset.projectId));
  if (
    selectedIds.size !== selectedProjectIds.length ||
    selected.length !== selectedIds.size ||
    new Set(selected.map(summary => summary.dataset.projectId)).size !== selectedIds.size
  ) {
    throw new Error('The selected project summaries are not available.');
  }

  const reportContext = reportContextForPeriod(reportingPeriod);
  const lines = [
    SUBJECT,
    reportContext,
    `Generated: ${generatedAt.toISOString()}`,
    `Selected project summaries: ${selected.length}`,
  ];
  selected.forEach(summary => {
    const name = text(summary.querySelector('h2')?.textContent);
    const cards = Array.from(summary.querySelectorAll('article'));
    if (!name || cards.length !== KPI_METRIC_KEYS.length) {
      throw new Error('A selected project summary is incomplete and cannot be shared.');
    }
    const descriptions = cards.map(describeCard);
    const keys = new Set(cards.map(card => card.dataset.kpiKey));
    const titles = new Set(cards.map(card => text(card.querySelector('h3')?.textContent)));
    if (
      keys.size !== KPI_METRIC_KEYS.length ||
      titles.size !== KPI_METRIC_KEYS.length ||
      !KPI_METRIC_KEYS.every(key => keys.has(key))
    ) {
      throw new Error('A selected project summary has invalid KPI cards.');
    }
    lines.push('', name);
    descriptions.forEach(description => lines.push(...description));
  });

  const body = lines.join('\r\n');
  const mailto = `mailto:?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(body)}`;
  return {
    subject: SUBJECT,
    body,
    mailto: mailto.length <= MAX_MAILTO_LENGTH ? mailto : null,
    reportContext,
    summaries: selected,
    selectionContext: `Selected project summaries: ${selected.length}`,
  };
}

export function openMailto(mailto) {
  const link = document.createElement('a');
  link.href = mailto;
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
  }
}
