import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { Provider } from 'react-redux';
import KitchenReports from '../KitchenReports';

vi.mock('../useReportExport', () => ({
  default: () => ({ exportReport: vi.fn(), loadingFormat: null }),
}));

const renderReports = (darkMode = false) =>
  render(
    <Provider
      store={{
        getState: () => ({ theme: { darkMode } }),
        subscribe: () => () => {},
        dispatch: vi.fn(),
      }}
    >
      <KitchenReports />
    </Provider>,
  );

describe('KitchenReports header and tabs', () => {
  it('shows the Reports & Analytics title and sub-text', () => {
    renderReports();

    expect(screen.getByRole('heading', { name: 'Reports & Analytics' })).toBeInTheDocument();
    expect(
      screen.getByText('Comprehensive insights on usage, spending, waste, and sustainability'),
    ).toBeInTheDocument();
  });

  it('shows the four report tabs with Overview selected', () => {
    renderReports();

    const tabs = screen.getAllByRole('tab');
    expect(tabs.map(tab => tab.textContent)).toEqual([
      'Overview',
      'Sustainability Dashboard',
      'Preservation Efficiency',
      'Forecast Accuracy',
    ]);
    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
  });

  it('selects a tab when clicked and links the panel to it', () => {
    renderReports();

    const forecastTab = screen.getByRole('tab', { name: 'Forecast Accuracy' });
    fireEvent.click(forecastTab);

    expect(forecastTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'false');

    const panel = screen.getByRole('tabpanel');
    expect(panel).toHaveAttribute('aria-labelledby', forecastTab.id);
    expect(forecastTab).toHaveAttribute('aria-controls', panel.id);
    expect(panel).toHaveTextContent('Forecast Accuracy content coming soon.');
  });

  it('renders the same tabs in dark mode', () => {
    renderReports(true);

    expect(screen.getAllByRole('tab')).toHaveLength(4);
    expect(screen.getByRole('tablist', { name: 'Report sections' })).toBeInTheDocument();
  });
});
