import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import { markRentalReturned, extendRental, sendRentalReminder } from '../rentalActions';

vi.mock('axios');

describe('rentalActions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('marks a rental returned', async () => {
    axios.put.mockResolvedValue({ status: 200, data: { message: 'Returned' } });

    const result = await markRentalReturned('tool-1');

    expect(axios.put).toHaveBeenCalledWith(ENDPOINTS.BM_RENTAL_RETURN('tool-1'));
    expect(result).toEqual({ ok: true, status: 200, data: { message: 'Returned' } });
  });

  it('extends a rental with the new due date', async () => {
    axios.put.mockResolvedValue({ status: 200, data: { rentalDueDate: '2026-12-31' } });

    const result = await extendRental('tool-1', '2026-12-31');

    expect(axios.put).toHaveBeenCalledWith(ENDPOINTS.BM_RENTAL_EXTEND('tool-1'), {
      rentalDueDate: '2026-12-31',
    });
    expect(result.ok).toBe(true);
  });

  it('sends a reminder', async () => {
    axios.post.mockResolvedValue({ status: 200, data: { message: 'Sent' } });

    const result = await sendRentalReminder('tool-1');

    expect(axios.post).toHaveBeenCalledWith(ENDPOINTS.BM_RENTAL_REMINDER('tool-1'));
    expect(result).toEqual({ ok: true, status: 200, data: { message: 'Sent' } });
  });

  it('returns the server message instead of throwing when a request fails', async () => {
    axios.post.mockRejectedValue({ response: { status: 409, data: { message: 'Too soon' } } });

    const result = await sendRentalReminder('tool-1');

    expect(result).toEqual({ ok: false, status: 409, data: { message: 'Too soon' } });
  });

  it('falls back to the error message when there is no response', async () => {
    axios.put.mockRejectedValue(new Error('Network Error'));

    const result = await markRentalReturned('tool-1');

    expect(result).toEqual({ ok: false, status: 0, data: { message: 'Network Error' } });
  });
});
