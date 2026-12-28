import axios from 'axios';
import {
  submitLessonPlanDraft,
  getLessonPlanDrafts,
  updateLessonPlanDraft,
} from '../lessonPlanDraftService';

vi.mock('axios', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

const backendError = message => ({ response: { data: { message } } });

describe('lessonPlanDraftService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns the data from each call', async () => {
    axios.post.mockResolvedValue({ data: { _id: 'd1' } });
    axios.get.mockResolvedValue({ data: [{ _id: 'd1' }] });
    axios.put.mockResolvedValue({ data: { status: 'approved' } });

    await expect(submitLessonPlanDraft({ topics: ['Math'] })).resolves.toEqual({ _id: 'd1' });
    await expect(getLessonPlanDrafts()).resolves.toEqual([{ _id: 'd1' }]);
    await expect(updateLessonPlanDraft('d1', { topics: ['Math'] })).resolves.toEqual({
      status: 'approved',
    });
  });

  it("passes on the backend's message when a call fails", async () => {
    axios.post.mockRejectedValue(backendError('Authentication required'));
    axios.get.mockRejectedValue(backendError('Only educators can view lesson plan drafts'));
    axios.put.mockRejectedValue(backendError('Draft not found'));

    await expect(submitLessonPlanDraft({})).rejects.toThrow('Authentication required');
    await expect(getLessonPlanDrafts()).rejects.toThrow(
      'Only educators can view lesson plan drafts',
    );
    await expect(updateLessonPlanDraft('d1', {})).rejects.toThrow('Draft not found');
  });

  it('falls back to a generic message when the backend sends none', async () => {
    axios.post.mockRejectedValue(new Error('Network Error'));

    await expect(submitLessonPlanDraft({})).rejects.toThrow('Failed to submit lesson plan draft');
  });
});
