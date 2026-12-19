import axios from 'axios';
import {
  IMGUR_ENDPOINTS,
  buildScheduleTimeIso,
  deleteScheduledPost,
  extractApiErrorMessage,
  fetchScheduledPosts,
  formatDisplayDateTime,
  getAuthConfig,
  getAuthToken,
  postToImgur,
  updateScheduledPost,
} from '../Imgurhelpers';

vi.mock('axios');

describe('Imgurhelpers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  describe('getAuthToken and getAuthConfig', () => {
    it('reads token from localStorage under "token" instead of "auth_token"', () => {
      window.localStorage.setItem('auth_token', 'wrong-key-token');
      expect(getAuthToken()).toBeNull();

      window.localStorage.setItem('token', 'real-jwt-token');
      expect(getAuthToken()).toBe('real-jwt-token');
      expect(getAuthConfig()).toEqual({
        headers: {
          Authorization: 'Bearer real-jwt-token',
          'Content-Type': 'application/json',
        },
      });
    });

    it('falls back to sessionStorage "token" and omits Authorization header when missing', () => {
      expect(getAuthConfig()).toEqual({
        headers: {
          'Content-Type': 'application/json',
        },
      });

      window.sessionStorage.setItem('token', 'session-jwt');
      expect(getAuthToken()).toBe('session-jwt');
    });
  });

  describe('extractApiErrorMessage', () => {
    it('extracts string, message, error, and fallback messages cleanly', () => {
      expect(
        extractApiErrorMessage({ response: { data: 'Unauthorized request: Token expired' } }, 'fb'),
      ).toBe('Unauthorized request: Token expired');
      expect(extractApiErrorMessage({ response: { data: { message: 'Bad request' } } }, 'fb')).toBe(
        'Bad request',
      );
      expect(
        extractApiErrorMessage(
          { response: { data: { error: 'You do not have permission to post to Imgur' } } },
          'fb',
        ),
      ).toBe('You do not have permission to post to Imgur');
      expect(extractApiErrorMessage({}, 'Fallback error')).toBe('Fallback error');
    });
  });

  describe('postToImgur', () => {
    it('sends Bearer token from localStorage "token" and ISO scheduleTime with timezone info', async () => {
      window.localStorage.setItem('token', 'jwt-123');
      axios.post.mockResolvedValue({
        data: { success: true, message: 'Post scheduled successfully' },
      });

      const imageFile = new File(['img-bytes'], 'photo.png', { type: 'image/png' });
      const result = await postToImgur({
        title: 'Launch Day',
        description: 'Details',
        topic: 'Technology',
        tags: 'hgn,launch',
        image: imageFile,
        scheduledDate: '2026-12-25',
        scheduledTime: '14:30',
      });

      expect(result.success).toBe(true);
      expect(axios.post).toHaveBeenCalledTimes(1);

      const [url, formData, config] = axios.post.mock.calls[0];
      expect(url).toBe(IMGUR_ENDPOINTS.POST_IMAGE);
      expect(config).toEqual({ headers: { Authorization: 'Bearer jwt-123' } });
      expect(formData.get('title')).toBe('Launch Day');
      expect(formData.get('image')).toBe(imageFile);

      const sentScheduleTime = formData.get('scheduleTime');
      expect(sentScheduleTime).toBe(new Date('2026-12-25T14:30:00').toISOString());
      expect(sentScheduleTime).toMatch(/(?:Z|[+-]\d{2}:?\d{2})$/i);
      expect(formData.get('scheduledDate')).toBeNull();
      expect(formData.get('scheduledTime')).toBeNull();
    });

    it('returns real failure on 401/400/500 without mock mode or writing mock_scheduled_posts', async () => {
      axios.post.mockRejectedValue({
        response: { status: 401, data: { error: 'Unauthorized request' } },
      });

      const result = await postToImgur({
        title: 'Failing Post',
        image: new File(['img'], 'fail.png', { type: 'image/png' }),
        scheduledDate: '2026-12-25',
        scheduledTime: '14:30',
      });

      expect(result).toEqual({
        success: false,
        error: 'Unauthorized request',
      });
      expect(window.localStorage.getItem('mock_scheduled_posts')).toBeNull();
    });
  });

  describe('fetchScheduledPosts', () => {
    it('supports both response.data.scheduledPosts and response.data.posts', async () => {
      const samplePost = {
        _id: 'post-1',
        title: 'Scheduled One',
        scheduledDate: '2026-12-25',
        scheduledTime: '2026-12-25T19:30:00.000Z',
      };

      axios.get.mockResolvedValueOnce({ data: { success: true, scheduledPosts: [samplePost] } });
      const firstResult = await fetchScheduledPosts();
      expect(firstResult.success).toBe(true);
      expect(firstResult.data).toEqual([samplePost]);

      axios.get.mockResolvedValueOnce({ data: { success: true, posts: [samplePost] } });
      const secondResult = await fetchScheduledPosts();
      expect(secondResult.success).toBe(true);
      expect(secondResult.data).toEqual([samplePost]);
    });

    it('returns failure on error instead of reading mock_scheduled_posts', async () => {
      window.localStorage.setItem(
        'mock_scheduled_posts',
        JSON.stringify([{ _id: 'mock_1', title: 'Fake Post' }]),
      );
      axios.get.mockRejectedValue({
        response: { status: 500, data: { message: 'Internal server error' } },
      });

      const result = await fetchScheduledPosts();
      expect(result).toEqual({
        success: false,
        data: [],
        error: 'Internal server error',
      });
    });
  });

  describe('deleteScheduledPost and updateScheduledPost', () => {
    it('returns failure on delete error without mock mode', async () => {
      axios.delete.mockRejectedValue({
        response: { status: 400, data: { message: 'Post not found' } },
      });

      const result = await deleteScheduledPost('post-99');
      expect(result).toEqual({
        success: false,
        error: 'Post not found',
      });
    });

    it('sends ISO scheduleTime on update and returns failure on error without mock mode', async () => {
      axios.put.mockResolvedValueOnce({ data: { success: true, message: 'Updated' } });

      const okResult = await updateScheduledPost('post-1', {
        title: 'Updated Title',
        scheduledDate: '2026-12-26',
        scheduledTime: '09:15',
      });
      expect(okResult.success).toBe(true);
      expect(axios.put.mock.calls[0][1]).toEqual({
        title: 'Updated Title',
        scheduleTime: buildScheduleTimeIso('2026-12-26', '09:15'),
      });

      axios.put.mockRejectedValueOnce({
        response: { status: 400, data: { message: 'Scheduled time must be in the future' } },
      });
      const failResult = await updateScheduledPost('post-1', { title: 'Updated Title' });
      expect(failResult).toEqual({
        success: false,
        error: 'Scheduled time must be in the future',
      });
    });
  });

  describe('formatDisplayDateTime', () => {
    it('formats ISO scheduledTime returned by backend #2408 in the user local timezone', () => {
      const isoString = '2026-12-20T19:30:00.000Z';
      const expectedLocal = new Date(isoString).toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });

      expect(formatDisplayDateTime('2026-12-20', isoString)).toBe(expectedLocal);
      expect(formatDisplayDateTime(isoString)).toBe(expectedLocal);
    });

    it('still formats legacy local date and HH:mm pairs', () => {
      const expectedLocal = new Date('2026-12-20T14:30:00').toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });

      expect(formatDisplayDateTime('2026-12-20', '14:30')).toBe(expectedLocal);
    });
  });
});
