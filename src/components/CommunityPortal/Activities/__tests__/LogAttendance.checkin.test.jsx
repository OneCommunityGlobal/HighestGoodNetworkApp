import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import { describe, expect, it, vi } from 'vitest';
import LogAttendance from '../LogAttendance';

const EVENT_ID = '507f1f77bcf86cd799439011';

vi.mock('~/actions/attendanceActions', () => ({
  getEventById: vi.fn().mockResolvedValue({
    data: {
      _id: '507f1f77bcf86cd799439011',
      title: 'On-site Workshop',
      type: 'Workshop',
      location: 'In person',
      date: '2026-12-20T00:00:00Z',
      startTime: '2026-12-20T10:00:00-08:00',
      endTime: '2026-12-20T12:00:00-08:00',
      maxAttendees: 10,
      currentAttendees: 1,
      resources: [],
    },
  }),
  getAttendanceByEvent: vi.fn().mockResolvedValue({ data: [] }),
  getAttendanceSummary: vi.fn().mockResolvedValue({ data: null }),
  getMockAttendanceForEvent: vi.fn(),
  updateAttendanceLog: vi.fn(),
  checkInAttendee: vi.fn(),
  getCheckInCodes: vi.fn(),
}));

const mockStore = configureMockStore([thunk]);

const renderAs = (role, rolePermissions = []) => {
  const store = mockStore({
    theme: { darkMode: false },
    auth: { user: { role, permissions: { frontPermissions: [], removedDefaultPermissions: [] } } },
    role: { roles: [{ roleName: role, permissions: rolePermissions }] },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[`/communityportal/activity/${EVENT_ID}/attendance`]}>
        <Route path="/communityportal/activity/:activityId/attendance">
          <LogAttendance />
        </Route>
      </MemoryRouter>
    </Provider>,
  );
};

describe('LogAttendance on-site check-in access', () => {
  it('shows the scanner to an Owner', async () => {
    renderAs('Owner');
    expect(await screen.findByText('On-site Check-in')).toBeInTheDocument();
  });

  it('shows the scanner to a role granted checkInEventAttendees', async () => {
    renderAs('Activity Organizer', ['checkInEventAttendees']);
    expect(await screen.findByText('On-site Check-in')).toBeInTheDocument();
  });

  it('hides the scanner from a Visitor', async () => {
    renderAs('Visitor');
    expect(await screen.findByText('On-site Workshop')).toBeInTheDocument();
    expect(screen.queryByText('On-site Check-in')).not.toBeInTheDocument();
  });
});
