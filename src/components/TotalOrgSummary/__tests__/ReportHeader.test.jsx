import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ReportHeader } from '../TotalOrgSummary';

function renderHeader(overrides = {}) {
  const props = {
    darkMode: false,
    selectedDateRange: 'Previous Week',
    selectedComparison: 'No Comparison',
    dateRangeDropdownOpen: false,
    comparisonDropdownOpen: false,
    isGeneratingPDF: false,
    isGeneratingJpeg: false,
    onDateRangeToggle: vi.fn(),
    onComparisonToggle: vi.fn(),
    onDateRangeSelect: vi.fn(),
    onComparisonSelect: vi.fn(),
    onSavePDF: vi.fn(),
    onExportJpeg: vi.fn(),
    ...overrides,
  };
  render(<ReportHeader {...props} />);
  return props;
}

describe('ReportHeader - Download Website Images button', () => {
  it('renders next to Save as PDF and calls onExportJpeg when clicked', () => {
    const view = renderHeader();
    const button = screen.getByRole('button', { name: 'Download Website Images' });
    expect(screen.getByRole('button', { name: 'Save as PDF' })).toBeInTheDocument();
    fireEvent.click(button);
    expect(view.onExportJpeg).toHaveBeenCalledTimes(1);
  });

  it('shows progress text and disables both export buttons while exporting', () => {
    renderHeader({ isGeneratingJpeg: true });
    expect(screen.getByRole('button', { name: 'Exporting Images...' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save as PDF' })).toBeDisabled();
  });

  it('disables Download Website Images while a PDF is being generated', () => {
    renderHeader({ isGeneratingPDF: true });
    expect(screen.getByRole('button', { name: 'Download Website Images' })).toBeDisabled();
  });

  it('marks both export buttons to be excluded from their own captures', () => {
    renderHeader();
    expect(screen.getByRole('button', { name: 'Save as PDF' })).toHaveAttribute('data-pdf-hide');
    expect(screen.getByRole('button', { name: 'Download Website Images' })).toHaveAttribute(
      'data-pdf-hide',
    );
  });
});
