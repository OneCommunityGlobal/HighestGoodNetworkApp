import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import SkillsSummaryAdminDashboard from '../SkillsSummaryAdminDashboard';

vi.mock('axios');

vi.mock('react-redux', () => ({
  useSelector: vi.fn(),
}));

vi.mock('react-toastify', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const mockAuthUser = user => {
  useSelector.mockImplementation(selector => selector({ auth: { user } }));
};

const mockMembers = [
  {
    userId: 'user-1',
    name: 'Alice Manager',
    email: 'alice@example.com',
    teamRole: 'Manager',
    managementInterest: 'Yes',
    joiningDate: '2025-01-10',
    teamCode: 'TEAM-A',
    teamCodeMemberCount: 12,
    teamNotes: 'Experienced manager',
    availability: {
      Monday: '5AM-6AM',
      Tuesday: '8AM-9AM, 5AM-6AM, 6AM-7AM',
      Wednesday: 'N/A',
    },
    callTime: { day: 'Monday', slot: '5AM-6AM' },
  },
  {
    userId: 'user-2',
    name: 'Bob Volunteer',
    email: 'bob@example.com',
    teamRole: 'Volunteer',
    managementInterest: 'Maybe',
    joiningDate: '2025-02-10',
    teamCode: '',
    teamCodeMemberCount: null,
    teamNotes: '',
    availability: {},
    callTime: null,
  },
];

const renderDashboard = () => render(<SkillsSummaryAdminDashboard />);

describe('SkillsSummaryAdminDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthUser({ userid: 'admin-1', role: 'Administrator' });
    axios.get.mockResolvedValue({
      data: { members: mockMembers },
    });
    axios.patch.mockImplementation((_url, body) => Promise.resolve({ data: { ...body } }));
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

  it('sorts volunteers by team code, role, training interest and joining date', async () => {
    const members = [
      {
        userId: 'sort-1',
        name: 'Team B Manager',
        teamCode: 'TEAM-B',
        teamRole: 'Manager',
        managementInterest: 'Yes',
        joiningDate: '2024-01-01',
      },
      {
        userId: 'sort-2',
        name: 'Team A Volunteer',
        teamCode: 'TEAM-A',
        teamRole: 'Volunteer',
        managementInterest: 'Yes',
        joiningDate: '2024-01-01',
      },
      {
        userId: 'sort-3',
        name: 'Team A Manager Maybe',
        teamCode: 'TEAM-A',
        teamRole: 'Manager',
        managementInterest: 'Maybe',
        joiningDate: '2024-01-01',
      },
      {
        userId: 'sort-4',
        name: 'Team A Manager Newer',
        teamCode: 'TEAM-A',
        teamRole: 'Manager',
        managementInterest: 'Yes',
        joiningDate: '2025-01-01',
      },
      {
        userId: 'sort-5',
        name: 'Team A Manager Older',
        teamCode: 'TEAM-A',
        teamRole: 'Manager',
        managementInterest: 'Yes',
        joiningDate: '2024-01-01',
      },
      {
        userId: 'sort-6',
        name: 'Team A Assistant Manager',
        teamCode: 'TEAM-A',
        teamRole: 'Assistant Manager',
        managementInterest: 'Yes',
        joiningDate: '2024-01-01',
      },
    ].map(member => ({ ...mockMembers[0], ...member }));

    axios.get.mockResolvedValue({
      data: { members },
    });

    renderDashboard();

    await screen.findByText('Team A Manager Older');

    const [withCodes] = screen.getAllByRole('table');

    const names = within(withCodes)
      .getAllByRole('row')
      .slice(2)
      .map(row => within(row).getAllByRole('cell')[0].textContent);

    expect(names).toEqual([
      'Team A Manager Older',
      'Team A Manager Newer',
      'Team A Manager Maybe',
      'Team A Assistant Manager',
      'Team A Volunteer',
      'Team B Manager',
    ]);
  });

  it('keeps differently capitalized team codes grouped separately', async () => {
    const members = [
      { userId: 'case-1', name: 'Case One', teamCode: 'BACKD', managementInterest: 'Yes' },
      { userId: 'case-2', name: 'Case Two', teamCode: 'backd', managementInterest: 'Yes' },
      { userId: 'case-3', name: 'Case Three', teamCode: 'BACKD', managementInterest: 'No' },
      { userId: 'case-4', name: 'Case Four', teamCode: 'backd', managementInterest: 'No' },
    ].map(member => ({ ...mockMembers[0], ...member }));

    axios.get.mockResolvedValue({
      data: { members },
    });

    renderDashboard();

    await screen.findByText('Case One');

    const [withCodes] = screen.getAllByRole('table');

    const codes = within(withCodes)
      .getAllByRole('row')
      .slice(2)
      .map(row => within(row).getAllByRole('cell')[5].textContent);

    expect(codes).toHaveLength(4);
    expect(codes[0]).toBe(codes[1]);
    expect(codes[2]).toBe(codes[3]);
    expect(codes[0]).not.toBe(codes[2]);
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
        expect.objectContaining({ teamRole: 'Assistant Manager' }),
      );
    });

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('Saved team role for Alice Manager.');
    });
    expect(screen.queryByText('Changes saved successfully.')).not.toBeInTheDocument();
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
        expect.objectContaining({ teamNotes: 'Updated team notes' }),
      );
    });
  });

  it('clears the team role by sending null', async () => {
    renderDashboard();

    await screen.findByText('Alice Manager');

    fireEvent.change(screen.getByLabelText('Team role for Alice Manager'), {
      target: { value: '' },
    });

    await waitFor(() => {
      expect(axios.patch).toHaveBeenCalledWith(expect.any(String), { teamRole: null });
    });

    await waitFor(() => {
      expect(screen.getByLabelText('Team role for Alice Manager')).toHaveValue('');
    });
  });

  it('reports a failed save and flags the field', async () => {
    axios.patch.mockRejectedValueOnce({ response: { data: { error: 'Server down' } } });
    renderDashboard();

    await screen.findByText('Alice Manager');

    const notesField = screen.getByLabelText('Team notes for Alice Manager');
    fireEvent.change(notesField, { target: { value: 'Will fail' } });
    fireEvent.blur(notesField);

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        "Couldn't save team notes for Alice Manager: Server down",
      );
    });
    expect(screen.getByLabelText('Team notes for Alice Manager')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('shows the number of people per team code and hides empty team columns', async () => {
    renderDashboard();

    await screen.findByText('Alice Manager');

    const [withCodes, withoutCodes] = screen.getAllByRole('table');

    expect(
      within(withCodes).getByRole('columnheader', { name: 'Team Members' }),
    ).toBeInTheDocument();
    expect(within(withCodes).getByText('12')).toBeInTheDocument();
    expect(within(withoutCodes).queryByRole('columnheader', { name: 'Team Code' })).toBeNull();
    expect(within(withoutCodes).queryByRole('columnheader', { name: 'Team Members' })).toBeNull();
    expect(screen.queryByText('Call Availability Notes')).not.toBeInTheDocument();
  });

  it('shows call availability one day per line with merged, sorted slots', async () => {
    renderDashboard();

    await screen.findByText('Alice Manager');

    expect(screen.getByText('Mon 5-6 AM')).toBeInTheDocument();
    expect(screen.getByText('Tue 5-7 AM, 8-9 AM')).toBeInTheDocument();
    expect(screen.getByText('Wed N/A')).toBeInTheDocument();

    fireEvent.change(screen.getAllByLabelText('Filter by Call Availability')[0], {
      target: { value: 'Tue 5-7' },
    });

    expect(screen.getByText('Alice Manager')).toBeInTheDocument();
    expect(screen.queryByText('Bob Volunteer')).not.toBeInTheDocument();
  });

  it('edits the call time with Mon-Wed days and fixed PT slots', async () => {
    renderDashboard();

    await screen.findByText('Alice Manager');
    expect(screen.getByText('Mon 5-6 AM PT')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Edit call time for Bob Volunteer' }));

    const daySelect = screen.getByLabelText('Call day for Bob Volunteer');
    const slotSelect = screen.getByLabelText('Call time slot for Bob Volunteer');
    const saveButton = screen.getByRole('button', { name: 'Save' });

    expect(
      within(daySelect)
        .getAllByRole('option')
        .map(o => o.value),
    ).toEqual(['', 'Monday', 'Tuesday', 'Wednesday']);
    const slotOptions = within(slotSelect).getAllByRole('option');
    expect(slotOptions).toHaveLength(16);
    expect(slotOptions[1]).toHaveValue('5AM-6AM');
    expect(slotOptions[15]).toHaveValue('7PM-8PM');
    expect(screen.queryByText('N/A', { selector: 'option' })).toBeNull();
    expect(saveButton).toBeDisabled();

    fireEvent.change(daySelect, { target: { value: 'Tuesday' } });
    expect(saveButton).toBeDisabled();
    fireEvent.change(slotSelect, { target: { value: '7PM-8PM' } });
    expect(saveButton).toBeEnabled();

    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(axios.patch).toHaveBeenCalledWith(expect.any(String), {
        callTime: { day: 'Tuesday', slot: '7PM-8PM' },
      });
    });
    expect(await screen.findByText('Tue 7-8 PM PT')).toBeInTheDocument();
  });

  it('clears an assigned call time', async () => {
    renderDashboard();

    await screen.findByText('Alice Manager');

    fireEvent.click(screen.getByRole('button', { name: 'Edit call time for Alice Manager' }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear call time for Alice Manager' }));

    await waitFor(() => {
      expect(axios.patch).toHaveBeenCalledWith(expect.any(String), { callTime: null });
    });
    await waitFor(() => {
      expect(screen.queryByText('Mon 5-6 AM PT')).not.toBeInTheDocument();
    });
  });

  it('is read-only for Core Team members', async () => {
    mockAuthUser({ userid: 'core-1', role: 'Core Team' });
    renderDashboard();

    await screen.findByText('Alice Manager');

    expect(screen.queryByLabelText('Team role for Alice Manager')).toBeNull();
    expect(screen.queryByLabelText('Team notes for Alice Manager')).toBeNull();
    expect(screen.queryByRole('button', { name: /Edit call time/ })).toBeNull();
    expect(screen.getByText('Mon 5-6 AM PT')).toBeInTheDocument();
    expect(screen.getByText('Experienced manager')).toBeInTheDocument();
  });

  it('displays an error when dashboard data cannot be loaded', async () => {
    axios.get.mockRejectedValueOnce(new Error('Network error'));

    renderDashboard();

    expect(
      await screen.findByText('Unable to load the HGN Skills Summary. Please try again.'),
    ).toBeInTheDocument();
  });
});
