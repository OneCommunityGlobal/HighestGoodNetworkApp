import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ResourceUsageTracking from '../ResourceUsageTracking';

describe('ResourceUsageTracking', () => {
  it('filters by resource and status, and clears the resource status when changing category', () => {
    render(<ResourceUsageTracking />);

    const resourceStatus = screen.getByRole('combobox', { name: 'Filter by resource status' });
    fireEvent.change(resourceStatus, { target: { value: 'Lending' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by event status' }), {
      target: { value: 'Ongoing' },
    });
    expect(screen.getAllByRole('rowheader').length).toBeGreaterThan(0);
    expect(screen.queryByRole('cell', { name: 'Finished' })).not.toBeInTheDocument();
    expect(screen.queryByRole('cell', { name: 'Returned' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Venue' }));
    expect(screen.getByRole('columnheader', { name: 'Venue' })).toBeInTheDocument();
    expect(resourceStatus).toHaveValue('');
    expect(within(resourceStatus).getByRole('option', { name: 'Booked' })).toBeInTheDocument();

    const search = screen.getByRole('searchbox');
    fireEvent.change(search, { target: { value: 'community hall' } });
    expect(screen.getByRole('rowheader', { name: 'Yoga Class' })).toBeInTheDocument();
    expect(screen.queryByRole('cell', { name: 'Activity Studio' })).not.toBeInTheDocument();
    fireEvent.change(search, { target: { value: 'no matching resource' } });
    expect(screen.getByText('No resource usage records match your filters.')).toBeInTheDocument();
  });

  it('sorts dates and resets pagination when the date range changes', () => {
    render(<ResourceUsageTracking />);

    const firstEvent = () => screen.getAllByRole('rowheader')[0].textContent;
    const initialEvent = firstEvent();
    fireEvent.click(screen.getByRole('button', { name: 'Date' }));
    expect(screen.getByRole('columnheader', { name: 'Date' })).toHaveAttribute(
      'aria-sort',
      'descending',
    );
    expect(firstEvent()).not.toBe(initialEvent);

    const pageOne = screen.getByRole('button', { name: 'Page 1' });
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(screen.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
    fireEvent.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(pageOne).toHaveAttribute('aria-current', 'page');

    fireEvent.click(screen.getByRole('button', { name: 'Page 2' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Resource usage date range' }), {
      target: { value: 'All Time' },
    });
    expect(pageOne).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Page 3' })).toBeInTheDocument();
  });
});
