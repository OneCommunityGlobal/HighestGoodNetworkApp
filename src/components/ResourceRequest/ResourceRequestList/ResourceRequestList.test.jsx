import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ResourceRequestList from './ResourceRequestList';
import styles from './ResourceRequestList.module.css';
import { getEducatorResourceRequests } from '../../../services/resourceRequestService';

vi.mock('../../../services/resourceRequestService', () => ({
  getEducatorResourceRequests: vi.fn(),
}));
vi.mock('react-redux', () => ({
  useSelector: selector => selector({ theme: { darkMode: false } }),
}));

// Desktop table and mobile cards both render in jsdom (no media query hides either), so
// title/status text is duplicated - query the status badge specifically, not by plain text.
const getStatusBadgeTexts = container =>
  // eslint-disable-next-line testing-library/no-node-access
  Array.from(container.querySelectorAll(`.${styles.statusBadge}`)).map(el => el.textContent);

describe('ResourceRequestList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads and shows the real submitted request as Pending', async () => {
    getEducatorResourceRequests.mockResolvedValue([
      {
        _id: 'req-1',
        request_title: 'Need projectors for outdoor lessons',
        request_details: 'High-brightness projectors',
        status: 'pending',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
    ]);

    const { container } = render(<ResourceRequestList />);

    expect(
      (await screen.findAllByText('Need projectors for outdoor lessons')).length,
    ).toBeGreaterThan(0);
    expect(getStatusBadgeTexts(container)).toEqual(['Pending', 'Pending']);
    expect(getEducatorResourceRequests).toHaveBeenCalledWith();
  });

  it('shows Approved once a PM has approved the request', async () => {
    getEducatorResourceRequests.mockResolvedValue([
      {
        _id: 'req-1',
        request_title: 'Need projectors for outdoor lessons',
        request_details: 'High-brightness projectors',
        status: 'approved',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-02T00:00:00.000Z',
      },
    ]);

    const { container } = render(<ResourceRequestList />);
    await screen.findAllByText('Need projectors for outdoor lessons');

    expect(getStatusBadgeTexts(container)).toEqual(['Approved', 'Approved']);
  });

  it('shows the empty state when the educator has no requests yet', async () => {
    getEducatorResourceRequests.mockResolvedValue([]);

    render(<ResourceRequestList />);

    expect(
      await screen.findByText("You haven't submitted any resource requests yet."),
    ).toBeInTheDocument();
  });

  it('refetches silently on window focus without showing the full-page loading spinner', async () => {
    getEducatorResourceRequests.mockResolvedValue([
      {
        _id: 'req-1',
        request_title: 'Need projectors for outdoor lessons',
        request_details: 'High-brightness projectors',
        status: 'pending',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
    ]);

    render(<ResourceRequestList />);
    await screen.findAllByText('Need projectors for outdoor lessons');
    expect(getEducatorResourceRequests).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new Event('focus'));

    expect(getEducatorResourceRequests).toHaveBeenCalledTimes(2);
    // The full-page loading screen must never reappear for a background refetch.
    expect(screen.queryByText('Loading your requests...')).not.toBeInTheDocument();
    expect(
      (await screen.findAllByText('Need projectors for outdoor lessons')).length,
    ).toBeGreaterThan(0);
  });
});
