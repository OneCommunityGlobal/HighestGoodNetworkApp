import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getEventById,
  getAttendanceByEvent,
  getAttendanceSummary,
  updateAttendanceLog,
} from '~/actions/attendanceActions';
import LogAttendance from '../LogAttendance';

vi.mock('~/actions/attendanceActions', () => ({
  getEventById: vi.fn(),
  getAttendanceByEvent: vi.fn(),
  getAttendanceSummary: vi.fn(),
  getMockAttendanceForEvent: vi.fn(),
  updateAttendanceLog: vi.fn(),
}));

// LogAttendance checks the scan permission with dispatch(hasPermission(...)), which needs thunk.
const mockStore = configureMockStore([thunk]);

const renderAs = role =>
  render(
    <Provider
      store={mockStore({
        theme: { darkMode: false },
        auth: { user: { role } },
        role: { roles: [] },
      })}
    >
      <MemoryRouter initialEntries={['/communityportal/activity/event-1/attendance']}>
        <Route path="/communityportal/activity/:activityId/attendance">
          <LogAttendance />
        </Route>
      </MemoryRouter>
    </Provider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  getEventById.mockResolvedValue({
    data: {
      _id: 'event-1',
      title: 'Garden build',
      type: 'Workshop',
      location: 'In person',
      date: '2030-01-01',
      startTime: '2030-01-01T10:00:00Z',
      endTime: '2030-01-01T11:00:00Z',
      maxAttendees: 10,
      currentAttendees: 1,
      resources: [],
    },
  });
  getAttendanceByEvent.mockResolvedValue({
    data: [
      {
        _id: 'att-1',
        attendanceCode: 'code-1',
        participantName: 'Pat Doe',
        participantEmail: 'pat@example.com',
        status: 'pending',
      },
    ],
  });
  getAttendanceSummary.mockResolvedValue({ data: null });
  updateAttendanceLog.mockResolvedValue({ data: { status: 'checked_in' } });
});

describe('LogAttendance attendance correction controls', () => {
  it.each(['Owner', 'Administrator'])(
    '%s gets an editable Mark Attendance dropdown',
    async role => {
      renderAs(role);
      const select = await screen.findByRole('combobox', { name: 'Update attendance for Pat Doe' });
      expect(select).toBeEnabled();
      expect(screen.getByText('Mark Attendance')).toBeInTheDocument();

      fireEvent.change(select, { target: { value: 'checked_in' } });
      await waitFor(() =>
        expect(updateAttendanceLog).toHaveBeenCalledWith('att-1', { status: 'checked_in' }),
      );
    },
  );

  it.each(['Visitor', 'Activity Organizer', 'Resource Manager', 'Volunteer'])(
    '%s sees read-only attendance with no correction control',
    async role => {
      renderAs(role);
      expect(await screen.findByTestId('attendance-readonly-att-1')).toHaveTextContent('Pending');
      expect(
        screen.queryByRole('combobox', { name: 'Update attendance for Pat Doe' }),
      ).not.toBeInTheDocument();
      expect(screen.queryByText('Mark Attendance')).not.toBeInTheDocument();
      expect(screen.getByText(/View only/)).toBeInTheDocument();
      expect(updateAttendanceLog).not.toHaveBeenCalled();
    },
  );
});
