import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import ResourceRequestForm from './ResourceRequestForm';
import { createResourceRequest } from '../../../services/resourceRequestService';

vi.mock('../../../services/resourceRequestService', () => ({
  createResourceRequest: vi.fn(),
}));
vi.mock('react-redux', () => ({
  useSelector: selector => selector({ theme: { darkMode: false } }),
}));

describe('ResourceRequestForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('submits the real request (no priority field) via the backend service', async () => {
    createResourceRequest.mockResolvedValue({ _id: 'req-1', status: 'pending' });
    const onClose = vi.fn();

    render(
      <MemoryRouter>
        <ResourceRequestForm onClose={onClose} />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Request Title/), {
      target: { value: 'Need projectors for outdoor lessons' },
    });
    fireEvent.change(screen.getByLabelText(/Request Details/), {
      target: { value: 'High-brightness projectors for outdoor classes' },
    });

    expect(screen.queryByText(/priority level/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /submit request/i }));

    await waitFor(() =>
      expect(createResourceRequest).toHaveBeenCalledWith(
        'Need projectors for outdoor lessons',
        'High-brightness projectors for outdoor classes',
      ),
    );
    expect(
      await screen.findByText('Your resource request has been submitted successfully!'),
    ).toBeInTheDocument();
  });
});
