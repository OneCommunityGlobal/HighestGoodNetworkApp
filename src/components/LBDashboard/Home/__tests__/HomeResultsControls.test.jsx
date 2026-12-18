import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import HomeResultsControls from '../HomeResultsControls';
import styles from '../Home.module.css';

it('forwards clicks for both tabs and both view modes', () => {
  const onTabChange = vi.fn();
  const onViewModeChange = vi.fn();
  render(
    <HomeResultsControls
      activeTab="listings"
      viewMode="Grid"
      onTabChange={onTabChange}
      onViewModeChange={onViewModeChange}
    />,
  );

  fireEvent.click(screen.getByRole('button', { name: 'Bidding' }));
  fireEvent.click(screen.getByRole('button', { name: 'Listings' }));
  fireEvent.click(screen.getByRole('button', { name: 'List View' }));
  fireEvent.click(screen.getByRole('button', { name: 'Grid View' }));

  expect(onTabChange.mock.calls).toEqual([['bidding'], ['listings']]);
  expect(onViewModeChange.mock.calls).toEqual([['List'], ['Grid']]);
});

it('highlights the active tab and view mode when the selection changes', () => {
  const onTabChange = vi.fn();
  const onViewModeChange = vi.fn();
  const { rerender } = render(
    <HomeResultsControls
      activeTab="listings"
      viewMode="Grid"
      onTabChange={onTabChange}
      onViewModeChange={onViewModeChange}
    />,
  );

  expect(screen.getByRole('button', { name: 'Listings' })).toHaveClass(styles.lbActiveTab);
  expect(screen.getByRole('button', { name: 'Bidding' })).toHaveClass(styles.lbInactiveTab);
  expect(screen.getByRole('button', { name: 'Grid View' })).toHaveClass(styles.active);
  expect(screen.getByRole('button', { name: 'List View' })).not.toHaveClass(styles.active);

  rerender(
    <HomeResultsControls
      activeTab="bidding"
      viewMode="List"
      onTabChange={onTabChange}
      onViewModeChange={onViewModeChange}
    />,
  );

  expect(screen.getByRole('button', { name: 'Listings' })).toHaveClass(styles.lbInactiveTab);
  expect(screen.getByRole('button', { name: 'Bidding' })).toHaveClass(styles.lbActiveTab);
  expect(screen.getByRole('button', { name: 'Grid View' })).not.toHaveClass(styles.active);
  expect(screen.getByRole('button', { name: 'List View' })).toHaveClass(styles.active);
});
