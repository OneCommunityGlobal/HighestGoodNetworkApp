import axios from 'axios';
import { toast } from 'react-toastify';
import { addEventFeedback, getEventFeedback } from '../communityPortal/eventFeedback';
import { ENDPOINTS } from '../../utils/URL';
import { ADD_EVENT_FEEDBACK } from '../../constants/communityPortal/eventFeedbackConstant';

vi.mock('axios');
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe('addEventFeedback', () => {
  const payload = {
    eventId: '507f1f77bcf86cd799439011',
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    rating: 5,
  };

  beforeEach(() => vi.clearAllMocks());

  it('dispatches and announces success only after the API confirms persistence', async () => {
    const savedFeedback = { ...payload, _id: 'feedback-1' };
    const dispatch = vi.fn();
    axios.post.mockResolvedValue({ status: 201, data: savedFeedback });

    await expect(addEventFeedback(payload)(dispatch)).resolves.toEqual(savedFeedback);

    expect(axios.post).toHaveBeenCalledWith(ENDPOINTS.CP_ADD_EVENT_FEEDBACK, payload);
    expect(dispatch).toHaveBeenCalledWith({ type: ADD_EVENT_FEEDBACK, payload: savedFeedback });
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it('does not dispatch or announce success after a failed request', async () => {
    const dispatch = vi.fn();
    axios.post.mockRejectedValue({ response: { status: 500 } });

    await expect(addEventFeedback(payload)(dispatch)).rejects.toEqual({
      response: { status: 500 },
    });

    expect(dispatch).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledTimes(1);
  });

  it('retrieves event-scoped feedback through the backend endpoint', async () => {
    const feedback = { eventId: payload.eventId, rating: 5, comments: '' };
    axios.get.mockResolvedValue({ data: { feedback } });

    await expect(getEventFeedback(payload.eventId)()).resolves.toEqual(feedback);
    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.CP_GET_EVENT_FEEDBACK(payload.eventId));
  });
});
