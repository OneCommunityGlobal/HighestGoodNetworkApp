import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import SkillsSummaryAdminDashboard from '../SkillsSummaryAdminDashboard';

vi.mock('axios');

vi.mock('react-redux', () => ({
  useSelector: vi.fn(() => ({ userid: 'admin-1' })),
}));

const mockMembers = [
  {
    userId: 'user-1',
    name: 'Alice Manager',
    email: 'alice@example.com',
    teamRole: 'Manager',
    managementInterest: 'Yes',
    joiningDate: '2025-01-10',
    teamCode: 'TEAM-A',
    teams: [{ teamId: 'team-1', teamName: 'Team A', memberCount: 3 }],
    teamNotes: 'Experienced manager',
    availability: 'Weekdays',
    callAvailabilityNotes: 'Available in mornings',
    callTime: {
      day: 'Monday',
      startTime: '10:00',
      endTime: '11:00',
      timezone: 'PT',
    },
  },
  {
    userId: 'user-2',
    name: 'Bob Volunteer',
    email: 'bob@example.com',
    teamRole: 'Volunteer',
    managementInterest: 'Maybe',
    joiningDate: '2025-02-10',
    teamCode: '',
    teams: [],
    teamNotes: '',
    availability: 'Weekends',
    callAvailabilityNotes: '',
    callTime: null,
  },
];

const renderDashboard = () => render(<SkillsSummaryAdminDashboard />);

describe('SkillsSummaryAdminDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockResolvedValue({
      data: { members: mockMembers },
    });
    axios.patch.mockResolvedValue({ data: { success: true } });
  });

  it('renders the dashboard and volunteer information', async () => {
    renderDashboard();

    expect(await screen.findByRole('heading', { name: 'HGN Skills Summary' })).toBeInTheDocument();

    expect(screen.getByText('Alice Manager')).toBeInTheDocument();
    expect(screen.getByText('Bob Volunteer')).toBeInTheDocument();
  });
  it('displays correct dashboard summary counts', async () => {
    renderDashboard();

    await screen.findByText('Alice Manager');

    const summaryCards = screen.getAllByRole('article');

    expect(within(summaryCards[0]).getByText('2')).toBeInTheDocument();
    expect(within(summaryCards[1]).getByText('1')).toBeInTheDocument();
    expect(within(summaryCards[2]).getByText('1')).toBeInTheDocument();
    expect(within(summaryCards[3]).getByText('2')).toBeInTheDocument();
  });

  it('filters volunteers using global search', async () => {
    renderDashboard();

    await screen.findByText('Alice Manager');

    fireEvent.change(screen.getByLabelText('Search all columns'), {
      target: { value: 'Alice' },
    });

    expect(screen.getByText('Alice Manager')).toBeInTheDocument();
    expect(screen.queryByText('Bob Volunteer')).not.toBeInTheDocument();
  });

  it('displays volunteers with and without team codes separately', async () => {
    renderDashboard();

    await screen.findByText('Alice Manager');

    expect(screen.getByRole('heading', { name: 'Volunteers with Team Codes' })).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: 'People Without Team Codes' })).toBeInTheDocument();

    expect(screen.getByText('TEAM-A')).toBeInTheDocument();
    expect(screen.getByText('Bob Volunteer')).toBeInTheDocument();
  });

  it('updates a volunteer team role through the API', async () => {
    renderDashboard();

    await screen.findByText('Alice Manager');

    fireEvent.change(screen.getByLabelText('Team role for Alice Manager'), {
      target: { value: 'Assistant Manager' },
    });

    await waitFor(() => {
      expect(axios.patch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          requestor: { requestorId: 'admin-1' },
          teamRole: 'Assistant Manager',
        }),
      );
    });

    expect(await screen.findByText('Changes saved successfully.')).toBeInTheDocument();
  });

  it('saves updated team notes through the API', async () => {
    renderDashboard();

    await screen.findByText('Alice Manager');

    const notesField = screen.getByLabelText('Team notes for Alice Manager');

    fireEvent.change(notesField, {
      target: { value: 'Updated team notes' },
    });

    fireEvent.blur(notesField);

    await waitFor(() => {
      expect(axios.patch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          requestor: { requestorId: 'admin-1' },
          teamNotes: 'Updated team notes',
        }),
      );
    });
  });

  it('displays an error when dashboard data cannot be loaded', async () => {
    axios.get.mockRejectedValueOnce(new Error('Network error'));

    renderDashboard();

    expect(
      await screen.findByText('Unable to load the HGN Skills Summary. Please try again.'),
    ).toBeInTheDocument();
  });
});
