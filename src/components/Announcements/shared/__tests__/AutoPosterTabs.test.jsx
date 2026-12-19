import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import AutoPosterTabs from '../AutoPosterTabs';

const styles = { subtabs: 'subtabs', subtab: 'subtab', active: 'active' };
const tabs = [
  { id: 'make', label: 'Make' },
  { id: 'schedule', label: 'Schedule' },
];

describe('AutoPosterTabs', () => {
  it('marks only the active tab and reports clicks', () => {
    const setActiveTab = vi.fn();
    render(
      <AutoPosterTabs activeTab="make" setActiveTab={setActiveTab} tabs={tabs} styles={styles} />,
    );

    expect(screen.getByRole('button', { name: 'Make' })).toHaveClass('subtab', 'active');
    expect(screen.getByRole('button', { name: 'Schedule' })).not.toHaveClass('active');

    fireEvent.click(screen.getByRole('button', { name: 'Schedule' }));
    expect(setActiveTab).toHaveBeenCalledWith('schedule');
  });
});
