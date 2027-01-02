import { fireEvent, render, screen } from '@testing-library/react';
import AutoPosterTabs from '../AutoPosterTabs';

describe('AutoPosterTabs', () => {
  it('marks the active tab and switches tabs', () => {
    const setActiveTab = vi.fn();
    const styles = { subtabs: 'subtabs', subtab: 'subtab', active: 'active' };

    render(
      <AutoPosterTabs
        activeTab="make"
        setActiveTab={setActiveTab}
        styles={styles}
        tabs={[
          { id: 'make', label: 'Make Entry' },
          { id: 'schedule', label: 'Schedule' },
        ]}
      />,
    );

    expect(screen.getByRole('button', { name: 'Make Entry' })).toHaveClass('active');
    fireEvent.click(screen.getByRole('button', { name: 'Schedule' }));
    expect(setActiveTab).toHaveBeenCalledWith('schedule');
  });
});
