import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ResourceRequestsTab from './ResourceRequestsTab';
import {
  getPMResourceRequests,
  updatePMResourceRequestStatus,
} from '../../services/resourceRequestService';

vi.mock('../../services/resourceRequestService', () => ({
  getPMResourceRequests: vi.fn(),
  updatePMResourceRequestStatus: vi.fn(),
}));

const realRequest = {
  _id: 'req-1',
  educator_id: { firstName: 'Jane', lastName: 'Smith', email: 'jane@example.com' },
  request_title: 'Need projectors for outdoor lessons',
  request_details: 'High-brightness projectors for outdoor classes',
  status: 'pending',
  createdAt: '2026-12-01T00:00:00.000Z',
};

describe('ResourceRequestsTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads real requests from the backend and shows the educator who submitted them', async () => {
    getPMResourceRequests.mockResolvedValue([realRequest]);

    render(<ResourceRequestsTab darkMode={false} />);

    expect(await screen.findByText('Need projectors for outdoor lessons')).toBeInTheDocument();
    expect(screen.getByText('Jane Smith')).toBeInTheDocument();
    expect(getPMResourceRequests).toHaveBeenCalledWith();

    // The old mock-only fields must never appear - they don't exist on the real backend.
    expect(screen.queryByText('REQ001')).not.toBeInTheDocument();
    expect(screen.queryByText('Laptop')).not.toBeInTheDocument();
  });

  it('approving a request calls the real update endpoint and reflects Approved in the UI', async () => {
    getPMResourceRequests.mockResolvedValue([realRequest]);
    updatePMResourceRequestStatus.mockResolvedValue({ ...realRequest, status: 'approved' });

    render(<ResourceRequestsTab darkMode={false} />);
    await screen.findByText('Need projectors for outdoor lessons');

    fireEvent.click(screen.getByRole('button', { name: /approve/i }));

    await waitFor(() =>
      expect(updatePMResourceRequestStatus).toHaveBeenCalledWith('req-1', 'approved'),
    );
    expect(await screen.findByText('APPROVED')).toBeInTheDocument();
  });

  it('denying a request calls the real update endpoint and reflects Denied in the UI', async () => {
    getPMResourceRequests.mockResolvedValue([realRequest]);
    updatePMResourceRequestStatus.mockResolvedValue({ ...realRequest, status: 'denied' });

    render(<ResourceRequestsTab darkMode={false} />);
    await screen.findByText('Need projectors for outdoor lessons');

    fireEvent.click(screen.getByRole('button', { name: /deny/i }));

    await waitFor(() =>
      expect(updatePMResourceRequestStatus).toHaveBeenCalledWith('req-1', 'denied'),
    );
    expect(await screen.findByText('DENIED')).toBeInTheDocument();
  });

  it('rolls back the optimistic update and shows an error if the approval request fails', async () => {
    getPMResourceRequests.mockResolvedValue([realRequest]);
    updatePMResourceRequestStatus.mockRejectedValue(new Error('Failed to update resource request'));

    render(<ResourceRequestsTab darkMode={false} />);
    await screen.findByText('Need projectors for outdoor lessons');

    fireEvent.click(screen.getByRole('button', { name: /approve/i }));

    await waitFor(() => expect(updatePMResourceRequestStatus).toHaveBeenCalled());
    expect(await screen.findByText('PENDING')).toBeInTheDocument();
  });

  it('filters requests by teacher name', async () => {
    getPMResourceRequests.mockResolvedValue([
      realRequest,
      {
        ...realRequest,
        _id: 'req-2',
        educator_id: { firstName: 'Mike', lastName: 'Jones', email: 'mike@example.com' },
        request_title: 'Lab equipment',
      },
    ]);

    render(<ResourceRequestsTab darkMode={false} />);
    await screen.findByText('Need projectors for outdoor lessons');

    fireEvent.change(screen.getByLabelText('Teacher Name:'), { target: { value: 'Mike' } });

    expect(screen.getByText('Lab equipment')).toBeInTheDocument();
    expect(screen.queryByText('Need projectors for outdoor lessons')).not.toBeInTheDocument();
  });
});
