import axios from 'axios';
import { toast } from 'react-toastify';
import { postConsumableUpdate } from '../consumableActions';
import {
  POST_UPDATE_CONSUMABLE_START,
  POST_UPDATE_CONSUMABLE_END,
  POST_UPDATE_CONSUMABLE_ERROR,
} from '~/constants/bmdashboard/consumableConstants';
import { ENDPOINTS } from '~/utils/URL';

const payload = { consumable: { _id: 'a' }, quantityUsed: 1 };

describe('postConsumableUpdate', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    ['no response', new Error('Network Error'), /connection|reach the server/i],
    ['server message', { response: { data: { message: 'Out of stock' } } }, /^Out of stock$/],
    ['missing response body', { response: { status: 500 } }, /try again/i],
    ['empty message', { response: { data: { message: '  ' } } }, /try again/i],
    ['non-text message', { response: { data: { message: {} } } }, /try again/i],
  ])('returns one usable failure for %s', async (_, error, expected) => {
    axios.post.mockRejectedValueOnce(error);
    const dispatch = vi.fn();
    const result = await postConsumableUpdate(payload)(dispatch);

    expect(result).toEqual({ success: false, message: expect.stringMatching(expected) });
    expect(axios.post).toHaveBeenCalledWith(ENDPOINTS.BM_UPDATE_CONSUMABLES, payload, {
      skipGlobalErrorToast: true,
    });
    expect(dispatch.mock.calls.map(([action]) => action.type)).toEqual([
      POST_UPDATE_CONSUMABLE_START,
      POST_UPDATE_CONSUMABLE_ERROR,
    ]);
    expect(dispatch.mock.calls[1][0].payload).toBe(result.message);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('returns success and dispatches a single refresh after the update', async () => {
    axios.post.mockResolvedValueOnce({ data: { modifiedCount: 1 } });
    const dispatch = vi.fn();
    await expect(postConsumableUpdate(payload)(dispatch)).resolves.toEqual({ success: true });
    expect(dispatch).toHaveBeenCalledTimes(3);
    expect(dispatch).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ type: POST_UPDATE_CONSUMABLE_START }),
    );
    expect(dispatch).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        type: POST_UPDATE_CONSUMABLE_END,
        payload: { modifiedCount: 1 },
      }),
    );
    expect(dispatch).toHaveBeenNthCalledWith(3, expect.any(Function));
  });
});
