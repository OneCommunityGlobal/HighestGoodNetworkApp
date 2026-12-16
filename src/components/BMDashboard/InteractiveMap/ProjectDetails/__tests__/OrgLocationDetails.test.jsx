import React from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

import axios from 'axios';
import { useSelector } from 'react-redux';
import { useHistory, useParams } from 'react-router-dom';

import OrgLocationDetails from '../OrgLocationDetails';
import { ENDPOINTS } from '~/utils/URL';

vi.mock('axios', () => ({
  default: {
    get: vi.fn(),
  },
}));

vi.mock('react-redux', () => ({
  useSelector: vi.fn(),
}));

vi.mock('react-router-dom', async importOriginal => {
  const actual = await importOriginal();

  return {
    ...actual,
    useParams: vi.fn(),
    useHistory: vi.fn(),
  };
});

describe('OrgLocationDetails', () => {
  const mockGoBack = vi.fn();

  const mockProject = {
    name: 'Community Garden',
    orgId: '123',
    status: 'Active',
    description: 'A community gardening project.',
    country: 'USA',
    latitude: 32.7767,
    longitude: -96.797,
    startDate: '2025-01-15T00:00:00.000Z',
    endDate: '2026-12-31T00:00:00.000Z',
  };

  beforeEach(() => {
    vi.clearAllMocks();

    useParams.mockReturnValue({ orgId: '123' });
    useHistory.mockReturnValue({ goBack: mockGoBack });
    useSelector.mockReturnValue(false);
  });

  test('displays loading state while fetching project details', () => {
    axios.get.mockReturnValue(new Promise(() => {}));

    render(<OrgLocationDetails />);

    expect(screen.getByText('Loading project details...')).toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.ORG_DETAILS('123'));
  });

  test('renders project details after successful API response', async () => {
    axios.get.mockResolvedValue({
      data: {
        data: mockProject,
      },
    });

    render(<OrgLocationDetails />);

    expect(await screen.findByRole('heading', { name: 'Community Garden' })).toBeInTheDocument();

    expect(screen.getByText('Project ID: 123')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('Project Overview')).toBeInTheDocument();
    expect(screen.getByText('A community gardening project.')).toBeInTheDocument();

    expect(screen.getByText('Project Information')).toBeInTheDocument();
    expect(screen.getByText('USA')).toBeInTheDocument();
    expect(screen.getByText('32.7767')).toBeInTheDocument();
    expect(screen.getByText('-96.797')).toBeInTheDocument();
  });

  test('formats project start and end dates correctly', async () => {
    axios.get.mockResolvedValue({
      data: {
        data: mockProject,
      },
    });

    render(<OrgLocationDetails />);

    await screen.findByRole('heading', { name: 'Community Garden' });

    const expectedStartDate = new Date(mockProject.startDate).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

    const expectedEndDate = new Date(mockProject.endDate).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

    expect(screen.getByText(expectedStartDate)).toBeInTheDocument();
    expect(screen.getByText(expectedEndDate)).toBeInTheDocument();
  });

  test('displays fallback values when optional project fields are missing', async () => {
    axios.get.mockResolvedValue({
      data: {
        data: {
          name: 'Test Project',
          orgId: '456',
          status: 'Pending',
          description: '',
          country: '',
          latitude: null,
          longitude: null,
          startDate: null,
          endDate: null,
        },
      },
    });

    render(<OrgLocationDetails />);

    expect(await screen.findByRole('heading', { name: 'Test Project' })).toBeInTheDocument();

    expect(screen.getByText('No description available.')).toBeInTheDocument();

    const naValues = screen.getAllByText('N/A');
    expect(naValues).toHaveLength(5);
  });

  test('displays API error message when request fails', async () => {
    axios.get.mockRejectedValue({
      response: {
        data: {
          error: 'Project details could not be found.',
        },
      },
    });

    render(<OrgLocationDetails />);

    expect(await screen.findByText('Project details could not be found.')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Go Back' })).toBeInTheDocument();
  });

  test('displays default error message when API error response is unavailable', async () => {
    axios.get.mockRejectedValue(new Error('Network error'));

    render(<OrgLocationDetails />);

    expect(await screen.findByText('Unable to load project details.')).toBeInTheDocument();
  });

  test('displays project not found when API returns no project data', async () => {
    axios.get.mockResolvedValue({
      data: {
        data: null,
      },
    });

    render(<OrgLocationDetails />);

    expect(await screen.findByText('Project not found.')).toBeInTheDocument();
  });

  test('navigates back when Go Back button is clicked', async () => {
    axios.get.mockRejectedValue(new Error('Network error'));

    render(<OrgLocationDetails />);

    fireEvent.click(await screen.findByRole('button', { name: 'Go Back' }));

    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });

  test('renders using dark mode when darkMode is enabled', async () => {
    useSelector.mockReturnValue(true);

    axios.get.mockResolvedValue({
      data: {
        data: mockProject,
      },
    });

    render(<OrgLocationDetails />);

    expect(await screen.findByRole('heading', { name: 'Community Garden' })).toBeInTheDocument();

    expect(useSelector).toHaveBeenCalled();
  });

  test('fetches updated project details when orgId changes', async () => {
    axios.get.mockResolvedValue({
      data: {
        data: mockProject,
      },
    });

    const { rerender } = render(<OrgLocationDetails />);

    await screen.findByRole('heading', { name: 'Community Garden' });

    useParams.mockReturnValue({ orgId: '456' });

    axios.get.mockResolvedValue({
      data: {
        data: {
          ...mockProject,
          orgId: '456',
          name: 'Updated Garden',
        },
      },
    });

    rerender(<OrgLocationDetails />);

    expect(await screen.findByRole('heading', { name: 'Updated Garden' })).toBeInTheDocument();

    expect(axios.get).toHaveBeenLastCalledWith(ENDPOINTS.ORG_DETAILS('456'));
  });
});
