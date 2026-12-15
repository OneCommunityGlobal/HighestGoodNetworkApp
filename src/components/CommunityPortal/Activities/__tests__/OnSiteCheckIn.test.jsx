import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import OnSiteCheckIn from '../OnSiteCheckIn';

const mockCheckInAttendee = vi.fn();
const mockGetCheckInCodes = vi.fn();

vi.mock('~/actions/attendanceActions', () => ({
  checkInAttendee: (...args) => mockCheckInAttendee(...args),
  getCheckInCodes: (...args) => mockGetCheckInCodes(...args),
}));

const EVENT_ID = '507f1f77bcf86cd799439011';
const CODE = 'HGNATT1.sample-code';

const renderPanel = (props = {}) => {
  const onCheckedIn = vi.fn().mockResolvedValue(undefined);
  render(<OnSiteCheckIn eventId={EVENT_ID} isInPerson onCheckedIn={onCheckedIn} {...props} />);
  return { onCheckedIn };
};

const scan = value => {
  fireEvent.change(screen.getByLabelText('Attendee QR code'), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Check in' }));
};

describe('OnSiteCheckIn', () => {
  beforeEach(() => {
    mockCheckInAttendee.mockReset();
    mockGetCheckInCodes.mockReset();
  });

  it('checks an attendee in, clears the field and refreshes the saved records', async () => {
    mockCheckInAttendee.mockResolvedValue({
      status: 200,
      data: {
        result: 'checked_in',
        record: { participantName: 'Test Attendee', checkInTime: '2026-12-20T18:05:00Z' },
      },
    });
    const { onCheckedIn } = renderPanel();

    scan(`  ${CODE}  `);

    expect(await screen.findByText(/Test Attendee checked in at/)).toBeInTheDocument();
    expect(mockCheckInAttendee).toHaveBeenCalledWith(EVENT_ID, CODE, 'qr');
    expect(onCheckedIn).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Attendee QR code')).toHaveValue('');
  });

  it('shows already checked in for a repeated scan', async () => {
    mockCheckInAttendee.mockResolvedValue({
      status: 200,
      data: {
        result: 'already_checked_in',
        record: { participantName: 'Test Attendee', checkInTime: '2026-12-20T18:05:00Z' },
      },
    });
    renderPanel();

    scan(CODE);

    expect(await screen.findByText(/was already checked in at/)).toBeInTheDocument();
  });

  it.each([
    ['wrong_event', 409, 'This code belongs to a different event.'],
    ['expired', 410, 'Check-in for this event has closed.'],
    ['invalid', 400, 'This is not a valid check-in code.'],
  ])('shows the %s rejection without refreshing', async (result, status, message) => {
    mockCheckInAttendee.mockResolvedValue({ status, data: { result } });
    const { onCheckedIn } = renderPanel();

    scan(CODE);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(onCheckedIn).not.toHaveBeenCalled();
  });

  it('keeps the code after a failed save so staff can retry', async () => {
    mockCheckInAttendee
      .mockResolvedValueOnce({ status: 500, data: { result: 'error' } })
      .mockResolvedValueOnce({
        status: 200,
        data: { result: 'checked_in', record: { participantName: 'Test Attendee' } },
      });
    const { onCheckedIn } = renderPanel();

    scan(CODE);
    expect(await screen.findByText(/could not be saved/)).toBeInTheDocument();
    expect(screen.getByLabelText('Attendee QR code')).toHaveValue(CODE);

    fireEvent.click(screen.getByRole('button', { name: 'Check in' }));
    expect(await screen.findByText(/Test Attendee checked in/)).toBeInTheDocument();
    expect(mockCheckInAttendee).toHaveBeenCalledTimes(2);
    expect(onCheckedIn).toHaveBeenCalledTimes(1);
  });

  it('sends the bracelet method when bracelet mode is selected', async () => {
    mockCheckInAttendee.mockResolvedValue({ status: 200, data: { result: 'checked_in' } });
    renderPanel();

    fireEvent.click(screen.getByLabelText('Bracelet'));
    fireEvent.change(screen.getByLabelText('Attendee bracelet code'), { target: { value: CODE } });
    fireEvent.click(screen.getByRole('button', { name: 'Check in' }));

    await waitFor(() =>
      expect(mockCheckInAttendee).toHaveBeenCalledWith(EVENT_ID, CODE, 'bracelet'),
    );
  });

  it('explains that virtual events have no on-site check-in', () => {
    renderPanel({ isInPerson: false });

    expect(screen.getByText(/only available for in-person events/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Check in' })).not.toBeInTheDocument();
  });

  it('refreshes an open codes list after a successful check-in', async () => {
    mockGetCheckInCodes
      .mockResolvedValueOnce({
        data: [{ participantName: 'Test Attendee', status: 'pending', code: CODE }],
      })
      .mockResolvedValueOnce({
        data: [{ participantName: 'Test Attendee', status: 'checked_in', code: CODE }],
      });
    mockCheckInAttendee.mockResolvedValue({
      status: 200,
      data: { result: 'checked_in', record: { participantName: 'Test Attendee' } },
    });
    render(<OnSiteCheckIn eventId={EVENT_ID} isInPerson />);

    fireEvent.click(screen.getByText(/Check-in codes for printing/));
    expect(await screen.findByText('pending')).toBeInTheDocument();

    scan(CODE);

    expect(await screen.findByText('checked_in')).toBeInTheDocument();
    expect(mockGetCheckInCodes).toHaveBeenCalledTimes(2);
  });
});
