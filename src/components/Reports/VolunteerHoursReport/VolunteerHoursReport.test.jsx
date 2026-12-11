import { fireEvent, render, screen, within } from '@testing-library/react';
import axios from 'axios';
import { describe, expect, it, vi } from 'vitest';
import { VolunteerHoursReport } from './VolunteerHoursReport';

const userProfiles = [
  { _id: 'ada', firstName: 'Ada', lastName: 'One', isActive: true },
  { _id: 'bea', firstName: 'Bea', lastName: 'Two', isActive: true },
  { _id: 'cy', firstName: 'Cy', lastName: 'Three', isActive: true },
];

function renderReport() {
  render(
    <VolunteerHoursReport
      userProfiles={userProfiles}
      getUsersTotalHoursForSpecifiedPeriod={vi.fn().mockResolvedValue([
        { userId: 'ada', totalHours: 3 },
        { userId: 'bea', totalHours: 7 },
      ])}
      getAllUserTeams={vi.fn()}
      fetchAllProjects={vi.fn()}
      getUserProfileBasicInfo={vi.fn()}
    />,
  );
}

function chooseEntry(label, option) {
  fireEvent.keyDown(screen.getByRole('combobox', { name: label }), { key: 'ArrowDown' });
  fireEvent.click(screen.getByRole('option', { name: option }));
}

describe('Volunteer Hours Report selection', () => {
  it('reports on one person or a group, including selected people with zero hours', async () => {
    renderReport();
    const table = await screen.findByRole('table');
    expect(within(table).getByText('10.0')).toBeInTheDocument();

    chooseEntry('People', 'Ada One');
    expect(within(table).getByText('3.0')).toBeInTheDocument();
    expect(within(table).queryByText('Bea Two')).not.toBeInTheDocument();

    chooseEntry('People', 'Cy Three');
    expect(within(table).getByRole('row', { name: 'Cy Three 0' })).toBeInTheDocument();
    expect(within(table).getByText('3.0')).toBeInTheDocument();
  });

  it.each([
    ['team', 'Teams', 'teamId', 'teamName'],
    ['project', 'Projects', 'projectId', 'projectName'],
  ])('selects a subset in the %s report', async (type, label, idKey, nameKey) => {
    const post = vi.spyOn(axios, 'post').mockResolvedValue({
      data: [
        { [idKey]: 'alpha', [nameKey]: 'Alpha', loggedHours: 2 },
        { [idKey]: 'beta', [nameKey]: 'Beta', loggedHours: 4 },
      ],
    });
    try {
      renderReport();
      await screen.findByRole('row', { name: 'Ada One 3' });
      chooseEntry('People', 'Ada One');
      fireEvent.change(screen.getByLabelText('Report Type'), { target: { value: type } });
      await screen.findByRole('row', { name: 'Beta 4' });

      chooseEntry(label, 'Alpha');
      const table = screen.getByRole('table');
      expect(within(table).getByRole('row', { name: 'Alpha 2' })).toBeInTheDocument();
      expect(within(table).queryByRole('row', { name: 'Beta 4' })).not.toBeInTheDocument();
    } finally {
      post.mockRestore();
    }
  });
});
