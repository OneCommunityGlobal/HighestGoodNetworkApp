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
    github: 'alice-github',
    slack: 'alice-slack',
    role: 'Manager',
    teamRole: 'Volunteer',
    managementInterest: 'Yes',
    weeklyHours: '10-19',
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
    role: 'Volunteer',
    managementInterest: 'Maybe',
    weeklyHours: '30+',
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
  it('displays weekly hours and filters volunteers by Hrs', async () => {
    renderDashboard();

    await screen.findByText('Alice Manager');

    const hoursFilter = screen.getAllByLabelText('Filter by Hrs')[0];

    expect(hoursFilter).toHaveValue('');

    const options = within(hoursFilter).getAllByRole('option');
    expect(options.map(option => option.textContent)).toEqual(['All', '10-19', '20-29', '30+']);

    expect(screen.getByText('10-19', { selector: 'td *' })).toBeInTheDocument();
    expect(screen.getByText('30+', { selector: 'td *' })).toBeInTheDocument();

    fireEvent.change(hoursFilter, { target: { value: '10-19' } });

    expect(screen.getByText('Alice Manager')).toBeInTheDocument();
    expect(screen.queryByText('Bob Volunteer')).not.toBeInTheDocument();

    fireEvent.change(hoursFilter, { target: { value: '30+' } });

    expect(screen.getByText('Bob Volunteer')).toBeInTheDocument();
    expect(screen.queryByText('Alice Manager')).not.toBeInTheDocument();

    fireEvent.change(hoursFilter, { target: { value: '' } });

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
  it('displays GitHub and Slack information when available', async () => {
    renderDashboard();

    await screen.findByText('Alice Manager');

    const aliceRow = screen.getByRole('row', { name: /Alice Manager/ });
    const bobRow = screen.getByRole('row', { name: /Bob Volunteer/ });

    expect(within(aliceRow).getByText('alice-github')).toBeInTheDocument();
    expect(within(aliceRow).getByText('alice-slack')).toBeInTheDocument();

    expect(within(bobRow).queryByRole('button', { name: 'Copy GitHub' })).not.toBeInTheDocument();
    expect(within(bobRow).queryByRole('button', { name: 'Copy Slack' })).not.toBeInTheDocument();
  });
  it.each([
    ['GitHub', 'alice-github'],
    ['Slack', 'alice-slack'],
    ['Volunteer Name', 'Alice Manager'],
    ['Joining Date', 'Jan 10, 2025'],
    ['Team Role', 'Manager'],
    ['Management Training', 'Yes'],
    ['Team Code', 'TEAM-A'],
    ['Team Members', '12'],
    ['Team Notes', 'Experienced manager'],
    ['Call Availability', 'Mon: 5AM\nTue: 5AM-7AM, 8AM\nWed: N/A'],
    ['Call Time (PT)', 'Mon 5-6 AM PT'],
  ])('copies a volunteer %s value to the clipboard', async (label, value) => {
    const writeText = vi.fn().mockResolvedValue(undefined);

    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: { writeText },
    });

    try {
      renderDashboard();

      await screen.findByText('Alice Manager');

      const row = screen.getByRole('row', { name: /Alice Manager/ });

      fireEvent.click(within(row).getByRole('button', { name: `Copy ${label}` }));

      await waitFor(() => {
        expect(writeText).toHaveBeenCalledWith(value);
        expect(toast.success).toHaveBeenCalledWith(`${label} Copied!`);
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('copies a volunteer email to the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: { writeText },
    });

    try {
      renderDashboard();

      await screen.findByText('Alice Manager');

      const row = screen.getByRole('row', { name: /Alice Manager/ });

      fireEvent.click(within(row).getByRole('button', { name: 'Copy Email' }));

      await waitFor(() => {
        expect(writeText).toHaveBeenCalledWith('alice@example.com');
        expect(toast.success).toHaveBeenCalledWith('Email Copied!');
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it('reports an error when clipboard copying fails', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('Clipboard unavailable'));
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: { writeText },
    });

    try {
      renderDashboard();

      await screen.findByText('Alice Manager');

      const row = screen.getByRole('row', { name: /Alice Manager/ });

      fireEvent.click(within(row).getByRole('button', { name: 'Copy Email' }));

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith("Couldn't copy email.");
      });

      expect(toast.success).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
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
        role: 'Manager',
        managementInterest: 'Yes',
        joiningDate: '2024-01-01',
      },
      {
        userId: 'sort-2',
        name: 'Team A Volunteer',
        teamCode: 'TEAM-A',
        role: 'Volunteer',
        managementInterest: 'Yes',
        joiningDate: '2024-01-01',
      },
      {
        userId: 'sort-3',
        name: 'Team A Manager Maybe',
        teamCode: 'TEAM-A',
        role: 'Manager',
        managementInterest: 'Maybe',
        joiningDate: '2024-01-01',
      },
      {
        userId: 'sort-4',
        name: 'Team A Manager Newer',
        teamCode: 'TEAM-A',
        role: 'Manager',
        managementInterest: 'Yes',
        joiningDate: '2025-01-01',
      },
      {
        userId: 'sort-5',
        name: 'Team A Manager Older',
        teamCode: 'TEAM-A',
        role: 'Manager',
        managementInterest: 'Yes',
        joiningDate: '2024-01-01',
      },
      {
        userId: 'sort-6',
        name: 'Team A Assistant Manager',
        teamCode: 'TEAM-A',
        role: 'Assistant Manager',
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

    const teamCodeIndex = within(withCodes)
      .getAllByRole('columnheader')
      .findIndex(header => header.textContent === 'Team Code');

    expect(teamCodeIndex).toBeGreaterThanOrEqual(0);

    const codes = within(withCodes)
      .getAllByRole('row')
      .slice(2)
      .map(row => within(row).getAllByRole('cell')[teamCodeIndex].textContent);

    expect(codes).toHaveLength(4);
    expect(codes[0]).toBe(codes[1]);
    expect(codes[2]).toBe(codes[3]);
    expect(codes[0]).not.toBe(codes[2]);
  });

  it('displays the stored team role without an editable dropdown', async () => {
    renderDashboard();

    await screen.findByText('Alice Manager');
    const row = screen.getByRole('row', { name: /Alice Manager/ });

    expect(within(row).getByText('Manager', { exact: true })).toBeInTheDocument();

    expect(screen.queryByLabelText('Team role for Alice Manager')).not.toBeInTheDocument();

    expect(axios.patch).not.toHaveBeenCalled();
  });
  it('synchronizes saved notes across members of the same team', async () => {
    axios.get.mockResolvedValue({
      data: {
        members: [
          ...mockMembers,
          {
            ...mockMembers[0],
            userId: 'user-3',
            name: 'Charlie Volunteer',
            teamCode: 'TEAM-A',
          },
          {
            ...mockMembers[0],
            userId: 'user-4',
            name: 'David Volunteer',
            teamCode: 'TEAM-B',
            teamNotes: 'Other team notes',
          },
        ],
      },
    });

    axios.patch.mockResolvedValueOnce({
      data: {
        teamCode: 'TEAM-A',
        teamNotes: 'Shared notes',
      },
    });

    renderDashboard();

    await screen.findByText('Alice Manager');

    const notesField = screen.getByLabelText('Team notes for Alice Manager');

    fireEvent.change(notesField, {
      target: { value: 'Shared notes' },
    });

    fireEvent.blur(notesField);
    expect(axios.patch).toHaveBeenCalledWith(expect.any(String), {
      teamNotes: 'Shared notes',
      expectedTeamCode: 'TEAM-A',
    });

    await waitFor(() => {
      expect(screen.getByLabelText('Team notes for Alice Manager')).toHaveValue('Shared notes');
      expect(screen.getByLabelText('Team notes for Charlie Volunteer')).toHaveValue('Shared notes');
    });

    expect(screen.getByLabelText('Team notes for David Volunteer')).toHaveValue('Other team notes');
    expect(screen.queryByLabelText('Team notes for Bob Volunteer')).not.toBeInTheDocument();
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

  it('filters volunteers by team role and restores all users', async () => {
    renderDashboard();

    await screen.findByText('Alice Manager');

    const roleFilter = screen.getAllByLabelText('Filter by Team Role')[0];

    expect(roleFilter).toHaveValue('');
    expect(within(roleFilter).getByText('All users')).toBeInTheDocument();

    fireEvent.change(roleFilter, {
      target: { value: 'Manager' },
    });

    expect(screen.getByText('Alice Manager')).toBeInTheDocument();
    expect(screen.queryByText('Bob Volunteer')).not.toBeInTheDocument();

    fireEvent.change(roleFilter, {
      target: { value: '' },
    });

    expect(screen.getByText('Alice Manager')).toBeInTheDocument();
    expect(screen.getByText('Bob Volunteer')).toBeInTheDocument();
  });
  it('filters volunteers by management training interest', async () => {
    renderDashboard();

    await screen.findByText('Alice Manager');

    const trainingFilter = screen.getAllByLabelText('Filter by Management Training')[0];

    expect(trainingFilter).toHaveValue('');
    expect(within(trainingFilter).getByText('All')).toBeInTheDocument();

    fireEvent.change(trainingFilter, {
      target: { value: 'Yes' },
    });

    expect(screen.getByText('Alice Manager')).toBeInTheDocument();
    expect(screen.queryByText('Bob Volunteer')).not.toBeInTheDocument();

    fireEvent.change(trainingFilter, {
      target: { value: 'Maybe' },
    });

    expect(screen.queryByText('Alice Manager')).not.toBeInTheDocument();
    expect(screen.getByText('Bob Volunteer')).toBeInTheDocument();

    fireEvent.change(trainingFilter, {
      target: { value: '' },
    });

    expect(screen.getByText('Alice Manager')).toBeInTheDocument();
    expect(screen.getByText('Bob Volunteer')).toBeInTheDocument();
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

    expect(screen.getByText('Mon: 5AM')).toBeInTheDocument();
    expect(screen.getByText('Tue: 5AM-7AM, 8AM')).toBeInTheDocument();
    expect(screen.getByText('Wed: N/A')).toBeInTheDocument();
  });

  it('filters volunteers who match all selected availability slots', async () => {
    axios.get.mockResolvedValue({
      data: {
        members: [
          mockMembers[0],
          {
            ...mockMembers[1],
            availability: { Monday: '5AM-6AM' },
          },
        ],
      },
    });

    renderDashboard();

    await screen.findByText('Alice Manager');

    fireEvent.click(screen.getAllByRole('button', { name: 'Filter by Call Availability' })[0]);

    const dialog = await screen.findByRole('dialog');

    fireEvent.click(within(dialog).getByRole('checkbox', { name: /Monday 5AM-\s*6AM/ }));

    fireEvent.click(within(dialog).getByRole('checkbox', { name: /Tuesday 5AM-\s*6AM/ }));

    fireEvent.click(within(dialog).getByRole('button', { name: 'Apply filter' }));

    await waitFor(() => {
      expect(screen.getByText('Alice Manager')).toBeInTheDocument();
      expect(screen.queryByText('Bob Volunteer')).not.toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

    expect(screen.getByText('Bob Volunteer')).toBeInTheDocument();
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
