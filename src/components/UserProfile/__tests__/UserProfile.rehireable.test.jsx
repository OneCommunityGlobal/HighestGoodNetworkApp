import React from 'react';
import axios from 'axios';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { ENDPOINTS } from '~/utils/URL';
import { renderWithRouterMatch } from '../../../__tests__/utils';
import UserProfile from '..';

vi.mock('axios');

const mockStore = configureMockStore([thunk]);

const buildStore = () =>
  mockStore({
    auth: {
      user: {
        userid: 'requestor-user',
        role: 'Owner',
        email: 'owner@example.com',
        permissions: {
          frontPermissions: ['changeUserRehireableStatus'],
          backPermissions: [],
        },
      },
    },
    role: {
      roles: [
        {
          roleName: 'Owner',
          permissions: ['changeUserRehireableStatus'],
        },
      ],
    },
    theme: { darkMode: false },
    timeOffRequests: { requests: {} },
    allProjects: { projects: [] },
    allTeams: { allTeamsData: [] },
    tasks: { taskItems: [] },
    userProfile: {},
    userProjects: [],
  });

const buildTargetProfile = (overrides = {}) => ({
  _id: 'target-user',
  firstName: 'Sam',
  lastName: 'Volunteer',
  email: 'sam@example.com',
  role: 'Volunteer',
  jobTitle: ['Developer'],
  phoneNumber: ['555-0100'],
  isActive: true,
  isRehireable: false,
  notRehireableReason: 'Policy violation',
  notRehireableReasonHistory: [
    {
      action: 'submitted',
      reason: 'Policy violation',
      changedAt: '2026-01-02T03:04:00.000Z',
      changedBy: {
        firstName: 'Jae',
        lastName: 'Owner',
        username: 'owner@example.com',
      },
    },
  ],
  totalIntangibleHrs: 0,
  weeklycommittedHours: 10,
  tangibleHoursReportedThisWeek: 0,
  hoursByCategory: {},
  timeEntryEditHistory: [],
  weeklySummaries: [],
  teams: [],
  projects: [],
  badgeCollection: [],
  infringements: [],
  personalLinks: [],
  adminLinks: [],
  startDate: '2025-01-01T00:00:00.000Z',
  createdDate: '2025-01-01T00:00:00.000Z',
  ...overrides,
});

const mockProfileFetch = targetProfile => {
  axios.get.mockImplementation(url => {
    if (url === ENDPOINTS.USER_PROFILE('target-user')) {
      return Promise.resolve({ data: targetProfile });
    }
    if (url === ENDPOINTS.USER_PROFILE('requestor-user')) {
      return Promise.resolve({
        data: { _id: 'requestor-user', email: 'owner@example.com', permissions: {} },
      });
    }
    if (url === ENDPOINTS.GET_SPECIAL_WARNINGS('target-user')) {
      return Promise.resolve({ data: { warnings: [] } });
    }
    return Promise.resolve({ data: [] });
  });
};

describe('UserProfile rehireable reason persistence across reload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('hydrates orange outline and hover reason with author from fetched userProfile on load', async () => {
    mockProfileFetch(buildTargetProfile());

    renderWithRouterMatch(
      <UserProfile match={{ params: { userId: 'target-user' } }} hasPermission={() => true} />,
      { store: buildStore(), route: '/userprofile/target-user' },
    );

    const control = await screen.findByRole('button', { name: 'Not rehireable' });
    await waitFor(() => {
      expect(control.style.border).toBe('2px solid rgb(240, 140, 0)');
    });
    expect(control.title).toContain('Policy violation');
    expect(control.title).toContain('Status change and reason added by: Jae Owner');
  });

  it('renders plain unchecked box without orange border when not rehireable has no saved reason', async () => {
    mockProfileFetch(
      buildTargetProfile({
        isRehireable: false,
        notRehireableReason: '',
        notRehireableReasonHistory: [],
      }),
    );

    renderWithRouterMatch(
      <UserProfile match={{ params: { userId: 'target-user' } }} hasPermission={() => true} />,
      { store: buildStore(), route: '/userprofile/target-user' },
    );

    const control = await screen.findByRole('button', { name: 'Not rehireable' });
    expect(control.style.border).not.toBe('2px solid rgb(240, 140, 0)');
    expect(control).toHaveAttribute('title', 'Change rehireable status');
  });

  it('clears orange outline and hover reason after switching back to Rehireable', async () => {
    mockProfileFetch(buildTargetProfile());
    axios.patch.mockResolvedValueOnce({
      data: {
        isRehireable: true,
        notRehireableReason: '',
        notRehireableReasonHistory: buildTargetProfile().notRehireableReasonHistory,
      },
    });

    renderWithRouterMatch(
      <UserProfile match={{ params: { userId: 'target-user' } }} hasPermission={() => true} />,
      { store: buildStore(), route: '/userprofile/target-user' },
    );

    const control = await screen.findByRole('button', { name: 'Not rehireable' });
    await waitFor(() => {
      expect(control.style.border).toBe('2px solid rgb(240, 140, 0)');
    });

    fireEvent.click(control);
    fireEvent.click(screen.getByRole('button', { name: 'Mark Rehireable' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    const restoredControl = await screen.findByRole('button', { name: 'Rehireable' });
    expect(restoredControl.style.border).not.toBe('2px solid rgb(240, 140, 0)');
    expect(restoredControl).toHaveAttribute('title', 'Change rehireable status');
  });
});
