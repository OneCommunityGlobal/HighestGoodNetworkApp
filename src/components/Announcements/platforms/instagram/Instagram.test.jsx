import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Instagram from './index';

vi.mock('react-redux', () => ({ useSelector: () => false }));
vi.mock('~/utils/URL', () => ({ ENDPOINTS: { APIEndpoint: () => 'https://test.example/api' } }));

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.removeItem('token');
});

it.each([['Scheduled Posts', 'schedule'], ['Post History', 'history?limit=20']])(
  'loads %s through the dashboard API with the signed-in token',
  async (label, path) => {
    localStorage.setItem('token', 'test-token');
    const request = vi.fn().mockResolvedValue({ ok: true, json: async () => [] });
    vi.stubGlobal('fetch', request);
    render(<Instagram />);
    fireEvent.click(screen.getByText(label));
    await waitFor(() => expect(request).toHaveBeenCalledWith(
      'https://test.example/api/instagram/' + path,
      { headers: { Authorization: 'test-token' } },
    ));
  },
);
