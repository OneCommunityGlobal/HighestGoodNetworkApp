import React from 'react';
import { act, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import { toast } from 'react-toastify';
import { ENDPOINTS } from '../../../../../utils/URL';
import LinkedInAutoPoster from '../index';

vi.mock('axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('react-toastify', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('../../../../../utils/URL', () => ({
  ENDPOINTS: {
    LINKEDIN_POST: '/api/linkedin/post',
    LINKEDIN_SCHEDULED_POSTS: '/api/linkedin/scheduled',
    LINKEDIN_SCHEDULED_POST_BY_ID: id => `/api/linkedin/scheduled/${id}`,
  },
}));

const MB = 1024 * 1024;

const SCHEDULED_POST = {
  jobId: 'job-1',
  content: 'Scheduled analytics report',
  scheduleTime: '2099-06-15T14:30:00.000Z',
};

const SECOND_POST = {
  jobId: 'job-2',
  content: 'Second scheduled report',
  scheduleTime: '2099-07-20T15:00:00.000Z',
};

const contentInput = () => screen.getByPlaceholderText('Enter your LinkedIn post content here...');

const uploadInput = () => screen.getByLabelText('Upload Media');

const getInputByType = type => {
  configure({ testIdAttribute: 'type' });

  try {
    return screen.getByTestId(type);
  } finally {
    configure({ testIdAttribute: 'data-testid' });
  }
};

const dateInput = () => getInputByType('date');
const timeInput = () => getInputByType('time');

const change = (element, value) => {
  fireEvent.change(element, {
    target: { value },
  });
};

const click = name => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const setContent = (content = 'LinkedIn analytics update') => {
  change(contentInput(), content);
};

const createFile = (name = 'image.png', type = 'image/png', size = 100) => {
  const file = new File(['test file content'], name, { type });

  Object.defineProperty(file, 'size', {
    value: size,
  });

  return file;
};

const createImage = (name = 'image.png', size = 100) => createFile(name, 'image/png', size);

const createVideo = (name = 'video.mp4', size = 100) => createFile(name, 'video/mp4', size);

const uploadFiles = files => {
  fireEvent.change(uploadInput(), {
    target: { files },
  });
};

const mount = async ({ darkMode = false, posts = [] } = {}) => {
  axios.get.mockResolvedValueOnce({
    data: {
      success: true,
      scheduledPosts: posts,
    },
  });

  const view = render(<LinkedInAutoPoster darkMode={darkMode} />);

  if (posts.length > 0) {
    await screen.findByText(posts[0].content);
  } else {
    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.LINKEDIN_SCHEDULED_POSTS);
    });
  }

  return view;
};

const getSubmittedForm = () => axios.post.mock.calls[0][1];

const getAdjustedTime = () => {
  const date = new Date(Date.now() + 2 * 60 * 1000);

  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(
    2,
    '0',
  )}`;
};

const setFutureSchedule = () => {
  change(dateInput(), '2099-06-15');
  change(timeInput(), '14:30');
};

const deferred = () => {
  let resolve;
  let reject;

  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
};

beforeEach(() => {
  vi.resetAllMocks();

  axios.get.mockResolvedValue({
    data: {
      success: true,
      scheduledPosts: [],
    },
  });

  axios.post.mockResolvedValue({
    data: {
      success: true,
    },
  });

  axios.delete.mockResolvedValue({
    data: {
      success: true,
    },
  });

  vi.spyOn(window, 'confirm').mockReturnValue(true);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();

  configure({ testIdAttribute: 'data-testid' });
});

describe('LinkedInAutoPoster', () => {
  describe('Initial rendering', () => {
    it('renders the editor and scheduled posts section', async () => {
      await mount();

      expect(
        screen.getByRole('heading', {
          name: 'LinkedIn Post Editor',
        }),
      ).toBeInTheDocument();

      expect(
        screen.getByRole('heading', {
          name: 'Scheduled Posts',
        }),
      ).toBeInTheDocument();

      expect(contentInput()).toHaveValue('');
      expect(dateInput()).toHaveValue('');
      expect(timeInput()).toHaveValue('');

      expect(screen.getByRole('button', { name: 'Post Now' })).toBeDisabled();

      expect(screen.getByText('No posts scheduled yet.')).toBeInTheDocument();
    });

    it('retrieves scheduled posts on mount', async () => {
      await mount();

      expect(axios.get).toHaveBeenCalledTimes(1);

      expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.LINKEDIN_SCHEDULED_POSTS);
    });

    it('displays media upload restrictions', async () => {
      await mount();

      expect(screen.getByText('Up to 9 images or 1 video')).toBeInTheDocument();

      expect(uploadInput()).toHaveAttribute('accept', 'image/*,video/*');

      expect(uploadInput()).toHaveAttribute('multiple');
    });

    it('sets the minimum date and time input step', async () => {
      await mount();

      expect(dateInput()).toHaveAttribute('min', new Date().toLocaleDateString('en-CA'));

      expect(timeInput()).toHaveAttribute('step', '60');
    });

    it('keeps the submit button disabled for whitespace-only content', async () => {
      await mount();

      setContent('   ');

      expect(screen.getByRole('button', { name: 'Post Now' })).toBeDisabled();

      expect(axios.post).not.toHaveBeenCalled();
    });

    it('enables posting when valid content is entered', async () => {
      await mount();

      setContent();

      expect(screen.getByRole('button', { name: 'Post Now' })).toBeEnabled();
    });
  });

  describe('Scheduled post retrieval', () => {
    it('renders a scheduled post with its content and timestamp', async () => {
      await mount({ posts: [SCHEDULED_POST] });

      expect(screen.getByText(SCHEDULED_POST.content)).toBeInTheDocument();

      expect(
        screen.getByText(new Date(SCHEDULED_POST.scheduleTime).toLocaleString()),
      ).toBeInTheDocument();

      expect(screen.getByTitle('Edit scheduled post')).toBeInTheDocument();

      expect(screen.getByTitle('Delete scheduled post')).toBeInTheDocument();

      expect(screen.queryByText('No posts scheduled yet.')).not.toBeInTheDocument();
    });

    it('renders multiple scheduled posts', async () => {
      await mount({
        posts: [SCHEDULED_POST, SECOND_POST],
      });

      expect(screen.getByText(SECOND_POST.content)).toBeInTheDocument();

      expect(screen.getAllByTitle('Edit scheduled post')).toHaveLength(2);

      expect(screen.getAllByTitle('Delete scheduled post')).toHaveLength(2);
    });

    it.each([
      [
        {
          response: {
            data: { message: 'Scheduled posts unavailable' },
          },
        },
        'Scheduled posts unavailable',
      ],
      [new Error('Network error'), 'Failed to fetch scheduled posts'],
    ])('handles scheduled post retrieval errors %#', async (error, message) => {
      axios.get.mockRejectedValueOnce(error);

      render(<LinkedInAutoPoster darkMode={false} />);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(message);
      });

      expect(screen.getByText('No posts scheduled yet.')).toBeInTheDocument();
    });

    it.each([{ success: false, message: 'Request rejected' }, { success: false }])(
      'handles unsuccessful retrieval responses %#',
      async data => {
        axios.get.mockResolvedValueOnce({ data });

        render(<LinkedInAutoPoster darkMode={false} />);

        await waitFor(() => {
          expect(toast.error).toHaveBeenCalledWith('Failed to fetch scheduled posts');
        });

        expect(screen.getByText('No posts scheduled yet.')).toBeInTheDocument();
      },
    );
  });

  describe('Media uploads', () => {
    it('ignores an empty file selection', async () => {
      await mount();

      uploadFiles([]);

      expect(screen.queryByRole('img')).not.toBeInTheDocument();
      expect(toast.error).not.toHaveBeenCalled();
    });

    it('handles a missing file list', async () => {
      await mount();

      uploadFiles(null);

      expect(screen.queryByRole('img')).not.toBeInTheDocument();
      expect(toast.error).not.toHaveBeenCalled();
    });

    it('generates an image preview for a valid upload', async () => {
      await mount();

      uploadFiles([createImage()]);

      const preview = await screen.findByRole('img', {
        name: 'Preview 1',
      });

      expect(preview).toHaveAttribute('src', expect.stringContaining('data:image/png;base64,'));

      expect(toast.error).not.toHaveBeenCalled();
    });

    it('supports multiple image uploads', async () => {
      await mount();

      uploadFiles([createImage('first.png'), createImage('second.png'), createImage('third.png')]);

      await screen.findByRole('img', { name: 'Preview 3' });

      expect(screen.getAllByRole('img')).toHaveLength(3);
    });

    it('supports nine images in a single post', async () => {
      await mount();

      const files = Array.from({ length: 9 }, (_, index) => createImage(`image-${index}.png`));

      uploadFiles(files);

      await screen.findByRole('img', { name: 'Preview 9' });

      expect(screen.getAllByRole('img')).toHaveLength(9);
      expect(toast.error).not.toHaveBeenCalled();
    });

    it('rejects more than nine images', async () => {
      await mount();

      const files = Array.from({ length: 10 }, (_, index) => createImage(`image-${index}.png`));

      uploadFiles(files);

      expect(toast.error).toHaveBeenCalledWith('Maximum 9 images allowed per post');

      expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    it('enforces the cumulative image limit across uploads', async () => {
      await mount();

      uploadFiles(Array.from({ length: 8 }, (_, index) => createImage(`image-${index}.png`)));

      await screen.findByRole('img', { name: 'Preview 8' });

      uploadFiles([createImage('ninth.png'), createImage('tenth.png')]);

      expect(toast.error).toHaveBeenCalledWith('Maximum 9 images allowed per post');

      expect(screen.getAllByRole('img')).toHaveLength(8);
    });

    it('accepts an image at the five-megabyte boundary', async () => {
      await mount();

      uploadFiles([createImage('boundary.png', 5 * MB)]);

      expect(await screen.findByRole('img', { name: 'Preview 1' })).toBeInTheDocument();

      expect(toast.error).not.toHaveBeenCalled();
    });

    it('rejects an image larger than five megabytes', async () => {
      await mount();

      uploadFiles([createImage('oversized.png', 5 * MB + 1)]);

      expect(toast.error).toHaveBeenCalledWith(
        'File "oversized.png" exceeds the upload size limit',
      );

      expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    it('retains valid images when another file exceeds the size limit', async () => {
      await mount();

      uploadFiles([createImage('valid.png'), createImage('invalid.png', 5 * MB + 1)]);

      await screen.findByRole('img', { name: 'Preview 1' });

      expect(screen.getAllByRole('img')).toHaveLength(1);

      expect(toast.error).toHaveBeenCalledWith('File "invalid.png" exceeds the upload size limit');

      setContent();
      click('Post Now');

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith('Posted successfully to LinkedIn');
      });

      const media = getSubmittedForm().getAll('media');

      expect(media).toHaveLength(1);
      expect(media[0].name).toBe('valid.png');
    });

    it('accepts a single video upload', async () => {
      await mount();

      const video = createVideo();

      uploadFiles([video]);

      await screen.findByRole('button', { name: '' });

      setContent();
      click('Post Now');

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith('Posted successfully to LinkedIn');
      });

      expect(getSubmittedForm().getAll('media')).toEqual([video]);
    });

    it('rejects multiple videos in a single upload', async () => {
      await mount();

      uploadFiles([createVideo('first.mp4'), createVideo('second.mp4')]);

      expect(toast.error).toHaveBeenCalledWith('Only one video file is allowed per post');
    });

    it('rejects an additional video when one is already uploaded', async () => {
      await mount();

      uploadFiles([createVideo('first.mp4')]);

      await screen.findByRole('button', { name: '' });

      uploadFiles([createVideo('second.mp4')]);

      expect(toast.error).toHaveBeenCalledWith('Only one video file is allowed per post');
    });

    it('accepts a video at the 200-megabyte boundary', async () => {
      await mount();

      uploadFiles([createVideo('boundary.mp4', 200 * MB)]);

      await screen.findByRole('button', { name: '' });

      expect(toast.error).not.toHaveBeenCalled();
    });

    it('rejects a video exceeding 200 megabytes', async () => {
      await mount();

      uploadFiles([createVideo('oversized.mp4', 200 * MB + 1)]);

      expect(toast.error).toHaveBeenCalledWith(
        'File "oversized.mp4" exceeds the upload size limit',
      );

      expect(screen.queryByRole('button', { name: '' })).not.toBeInTheDocument();
    });

    it('rejects mixed images and videos in a single upload', async () => {
      await mount();

      uploadFiles([createImage(), createVideo()]);

      expect(toast.error).toHaveBeenCalledWith('Cannot mix videos and images in the same post');

      expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    it('rejects video uploads when images already exist', async () => {
      await mount();

      uploadFiles([createImage()]);

      await screen.findByRole('img', { name: 'Preview 1' });

      uploadFiles([createVideo()]);

      expect(toast.error).toHaveBeenCalledWith('Cannot mix videos and images in the same post');

      expect(screen.getAllByRole('img')).toHaveLength(1);
    });

    it('rejects image uploads when a video already exists', async () => {
      await mount();

      uploadFiles([createVideo()]);

      await screen.findByRole('button', { name: '' });

      uploadFiles([createImage()]);

      expect(toast.error).toHaveBeenCalledWith('Cannot mix videos and images in the same post');

      expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    it('removes an image preview and its corresponding upload', async () => {
      await mount();

      uploadFiles([createImage('first.png')]);

      await screen.findByRole('img', { name: 'Preview 1' });

      uploadFiles([createImage('second.png')]);

      await screen.findByRole('img', { name: 'Preview 2' });

      const removeButtons = screen.getAllByRole('button', {
        name: '',
      });

      fireEvent.click(removeButtons[0]);

      expect(screen.getAllByRole('img')).toHaveLength(1);

      setContent();
      click('Post Now');

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith('Posted successfully to LinkedIn');
      });

      const media = getSubmittedForm().getAll('media');

      expect(media).toHaveLength(1);
      expect(media[0].name).toBe('second.png');
    });

    it('allows image uploads after removing an existing video', async () => {
      await mount();

      uploadFiles([createVideo()]);

      fireEvent.click(await screen.findByRole('button', { name: '' }));

      uploadFiles([createImage()]);

      expect(await screen.findByRole('img', { name: 'Preview 1' })).toBeInTheDocument();

      expect(toast.error).not.toHaveBeenCalled();
    });

    it('uses a generated fallback preview ID when randomUUID is unavailable', async () => {
      vi.stubGlobal('crypto', {});

      try {
        await mount();

        uploadFiles([createImage('fallback.png')]);

        expect(
          await screen.findByRole('img', {
            name: 'Preview 1',
          }),
        ).toBeInTheDocument();
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });

  describe('Scheduling', () => {
    it('automatically assigns a time when a date is selected', async () => {
      await mount();

      vi.spyOn(Date, 'now').mockReturnValue(new Date(2027, 0, 2, 9, 15).getTime());

      change(dateInput(), '2099-06-15');

      expect(dateInput()).toHaveValue('2099-06-15');
      expect(timeInput()).toHaveValue('09:17');
    });

    it('clears the time when the scheduling date is removed', async () => {
      await mount();

      setFutureSchedule();

      change(dateInput(), '');

      expect(dateInput()).toHaveValue('');
      expect(timeInput()).toHaveValue('');

      expect(screen.getByRole('button', { name: 'Post Now' })).toBeInTheDocument();
    });

    it('preserves a valid future scheduling time', async () => {
      await mount();

      setFutureSchedule();

      expect(timeInput()).toHaveValue('14:30');

      expect(screen.getByText(/Will post at:/)).toBeInTheDocument();

      expect(screen.getByRole('button', { name: 'Schedule Post' })).toBeInTheDocument();
    });

    it('automatically adjusts a scheduling time in the past', async () => {
      await mount();

      vi.spyOn(Date, 'now').mockReturnValue(new Date(2027, 0, 2, 12, 30).getTime());

      change(dateInput(), '2027-01-02');
      change(timeInput(), '10:00');

      expect(timeInput()).toHaveValue(getAdjustedTime());

      expect(toast.info).toHaveBeenCalledWith('Time automatically adjusted to 2 minutes from now');
    });

    it('adjusts a time less than two minutes in the future', async () => {
      await mount();

      vi.spyOn(Date, 'now').mockReturnValue(new Date(2027, 0, 2, 12, 30).getTime());

      change(dateInput(), '2027-01-02');
      change(timeInput(), '12:31');

      expect(timeInput()).toHaveValue('12:32');

      expect(toast.info).toHaveBeenCalledWith('Time automatically adjusted to 2 minutes from now');
    });

    it('handles automatic time adjustment across midnight', async () => {
      await mount();

      vi.spyOn(Date, 'now').mockReturnValue(new Date(2027, 0, 2, 23, 59).getTime());

      change(dateInput(), '2027-01-03');

      expect(timeInput()).toHaveValue('00:01');
    });

    it('clears both scheduling fields using the clear button', async () => {
      await mount();

      setFutureSchedule();

      click('');

      expect(dateInput()).toHaveValue('');
      expect(timeInput()).toHaveValue('');

      expect(screen.queryByText(/Will post at:/)).not.toBeInTheDocument();

      expect(screen.getByRole('button', { name: 'Post Now' })).toBeInTheDocument();
    });

    it('rejects a past scheduled date before submitting', async () => {
      await mount();

      setContent();

      change(dateInput(), '2000-01-01');
      change(timeInput(), '10:00');

      click('Schedule Post');

      expect(toast.error).toHaveBeenCalledWith('Schedule time must be in the future');

      expect(axios.post).not.toHaveBeenCalled();
    });

    it('submits a scheduled post using an ISO timestamp', async () => {
      await mount();

      setContent('  Scheduled analytics update  ');
      setFutureSchedule();

      click('Schedule Post');

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith(
          `Post scheduled for ${new Date('2099-06-15T14:30').toLocaleString()}`,
        );
      });

      const form = getSubmittedForm();

      expect(form.get('content')).toBe('Scheduled analytics update');

      expect(form.get('scheduleTime')).toBe(new Date('2099-06-15T14:30').toISOString());

      expect(contentInput()).toHaveValue('');
      expect(dateInput()).toHaveValue('');
      expect(timeInput()).toHaveValue('');

      expect(axios.get).toHaveBeenCalledTimes(2);
    });

    it('includes uploaded media in a scheduled post', async () => {
      await mount();

      const image = createImage();

      uploadFiles([image]);

      await screen.findByRole('img', { name: 'Preview 1' });

      setContent();
      setFutureSchedule();

      click('Schedule Post');

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalled();
      });

      const form = getSubmittedForm();

      expect(form.getAll('media')).toEqual([image]);

      expect(form.get('scheduleTime')).toBe(new Date('2099-06-15T14:30').toISOString());

      expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });
  });

  describe('Immediate posting', () => {
    it('submits trimmed content using multipart form data', async () => {
      await mount();

      setContent('  LinkedIn analytics report  ');

      click('Post Now');

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith('Posted successfully to LinkedIn');
      });

      expect(axios.post).toHaveBeenCalledWith(ENDPOINTS.LINKEDIN_POST, expect.any(FormData), {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
      });

      const form = getSubmittedForm();

      expect(form.get('content')).toBe('LinkedIn analytics report');

      expect(form.has('scheduleTime')).toBe(false);
      expect(form.getAll('media')).toHaveLength(0);
      expect(contentInput()).toHaveValue('');
      expect(axios.get).toHaveBeenCalledTimes(2);
    });

    it('submits multiple media files in the request', async () => {
      await mount();

      const first = createImage('first.png');
      const second = createImage('second.png');

      uploadFiles([first, second]);

      await screen.findByRole('img', { name: 'Preview 2' });

      setContent();
      click('Post Now');

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith('Posted successfully to LinkedIn');
      });

      expect(getSubmittedForm().getAll('media')).toEqual([first, second]);

      expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    it('disables submission while the request is pending', async () => {
      await mount();

      const request = deferred();

      axios.post.mockReturnValueOnce(request.promise);

      setContent();
      click('Post Now');

      expect(screen.getByRole('button', { name: 'Working...' })).toBeDisabled();

      await act(async () => {
        request.resolve({
          data: { success: true },
        });
      });

      expect(screen.getByRole('button', { name: 'Post Now' })).toBeDisabled();

      expect(toast.success).toHaveBeenCalledWith('Posted successfully to LinkedIn');
    });

    it.each([
      [
        {
          response: {
            data: { message: 'Invalid request' },
          },
        },
        'Invalid request',
      ],
      [new Error('Network error'), 'Failed to post to LinkedIn'],
    ])('handles posting failures %#', async (error, message) => {
      await mount();

      axios.post.mockRejectedValueOnce(error);

      setContent();
      click('Post Now');

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(message);
      });

      expect(contentInput()).toHaveValue('LinkedIn analytics update');

      expect(screen.getByRole('button', { name: 'Post Now' })).toBeEnabled();

      expect(toast.success).not.toHaveBeenCalled();
      expect(axios.get).toHaveBeenCalledTimes(1);
    });

    it.each([{ success: false, message: 'Publishing rejected' }, { success: false }])(
      'handles unsuccessful publishing responses %#',
      async data => {
        await mount();

        axios.post.mockResolvedValueOnce({ data });

        setContent();
        click('Post Now');

        await waitFor(() => {
          expect(toast.error).toHaveBeenCalledWith('Failed to post to LinkedIn');
        });

        expect(contentInput()).toHaveValue('LinkedIn analytics update');

        expect(toast.success).not.toHaveBeenCalled();
      },
    );

    it('preserves uploaded media when posting fails', async () => {
      await mount();

      axios.post.mockRejectedValueOnce(new Error('Posting failed'));

      uploadFiles([createImage()]);

      await screen.findByRole('img', { name: 'Preview 1' });

      setContent();
      click('Post Now');

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('Failed to post to LinkedIn');
      });

      expect(screen.getByRole('img', { name: 'Preview 1' })).toBeInTheDocument();
    });

    it('allows retrying a failed publishing request', async () => {
      await mount();

      axios.post.mockRejectedValueOnce(new Error('First request failed')).mockResolvedValueOnce({
        data: { success: true },
      });

      setContent();
      click('Post Now');

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalled();
      });

      click('Post Now');

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith('Posted successfully to LinkedIn');
      });

      expect(axios.post).toHaveBeenCalledTimes(2);
      expect(contentInput()).toHaveValue('');
    });
  });

  describe('Editing scheduled posts', () => {
    it('loads scheduled post content and date values for editing', async () => {
      await mount({ posts: [SCHEDULED_POST] });

      fireEvent.click(screen.getByTitle('Edit scheduled post'));

      const scheduledDate = new Date(SCHEDULED_POST.scheduleTime);

      expect(contentInput()).toHaveValue(SCHEDULED_POST.content);

      expect(dateInput()).toHaveValue(scheduledDate.toISOString().split('T')[0]);

      expect(timeInput()).toHaveValue(scheduledDate.toTimeString().slice(0, 5));

      expect(toast.info).toHaveBeenCalledWith('Post loaded for editing');

      expect(screen.getByRole('button', { name: 'Cancel Edit' })).toBeInTheDocument();
    });

    it('loads the selected record when multiple posts exist', async () => {
      await mount({
        posts: [SCHEDULED_POST, SECOND_POST],
      });

      fireEvent.click(screen.getAllByTitle('Edit scheduled post')[1]);

      expect(contentInput()).toHaveValue(SECOND_POST.content);
    });

    it('cancels editing and resets the form', async () => {
      await mount({ posts: [SCHEDULED_POST] });

      fireEvent.click(screen.getByTitle('Edit scheduled post'));

      setContent('Unsaved changes');

      click('Cancel Edit');

      expect(contentInput()).toHaveValue('');
      expect(dateInput()).toHaveValue('');
      expect(timeInput()).toHaveValue('');

      expect(screen.queryByRole('button', { name: 'Cancel Edit' })).not.toBeInTheDocument();

      expect(axios.post).not.toHaveBeenCalled();
      expect(axios.delete).not.toHaveBeenCalled();

      expect(screen.getByText(SCHEDULED_POST.content)).toBeInTheDocument();
    });

    it('replaces an edited scheduled post and deletes the original record', async () => {
      await mount({ posts: [SCHEDULED_POST] });

      axios.get.mockResolvedValueOnce({
        data: {
          success: true,
          scheduledPosts: [
            {
              ...SCHEDULED_POST,
              jobId: 'replacement-job',
              content: 'Updated analytics report',
            },
          ],
        },
      });

      fireEvent.click(screen.getByTitle('Edit scheduled post'));

      setContent('Updated analytics report');

      click('Schedule Post');

      await waitFor(() => {
        expect(axios.delete).toHaveBeenCalledWith(
          ENDPOINTS.LINKEDIN_SCHEDULED_POST_BY_ID(SCHEDULED_POST.jobId),
        );
      });

      expect(getSubmittedForm().get('content')).toBe('Updated analytics report');

      expect(await screen.findByText('Updated analytics report')).toBeInTheDocument();

      expect(screen.queryByRole('button', { name: 'Cancel Edit' })).not.toBeInTheDocument();

      expect(contentInput()).toHaveValue('');
      expect(axios.get).toHaveBeenCalledTimes(2);
    });

    it('does not delete the original post if replacement fails', async () => {
      await mount({ posts: [SCHEDULED_POST] });

      axios.post.mockRejectedValueOnce(new Error('Replacement failed'));

      fireEvent.click(screen.getByTitle('Edit scheduled post'));

      setContent('Updated report');

      click('Schedule Post');

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('Failed to post to LinkedIn');
      });

      expect(axios.delete).not.toHaveBeenCalled();

      expect(screen.getByRole('button', { name: 'Cancel Edit' })).toBeInTheDocument();

      expect(contentInput()).toHaveValue('Updated report');
    });

    it('handles failure when removing the original edited record', async () => {
      await mount({ posts: [SCHEDULED_POST] });

      axios.delete.mockRejectedValueOnce({
        response: {
          data: {
            message: 'Could not remove original post',
          },
        },
      });

      fireEvent.click(screen.getByTitle('Edit scheduled post'));

      click('Schedule Post');

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('Could not remove original post');
      });

      expect(axios.post).toHaveBeenCalledTimes(1);

      expect(screen.getByRole('button', { name: 'Cancel Edit' })).toBeInTheDocument();

      expect(toast.success).not.toHaveBeenCalled();
    });
  });

  describe('Deleting scheduled posts', () => {
    it('does not delete a post when confirmation is declined', async () => {
      await mount({ posts: [SCHEDULED_POST] });

      window.confirm.mockReturnValue(false);

      fireEvent.click(screen.getByTitle('Delete scheduled post'));

      expect(window.confirm).toHaveBeenCalledWith('Are you sure you want to delete this post?');

      expect(axios.delete).not.toHaveBeenCalled();

      expect(screen.getByText(SCHEDULED_POST.content)).toBeInTheDocument();
    });

    it('deletes the selected post and refreshes scheduled data', async () => {
      await mount({ posts: [SCHEDULED_POST] });

      fireEvent.click(screen.getByTitle('Delete scheduled post'));

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith('Post deleted successfully');
      });

      expect(axios.delete).toHaveBeenCalledWith(
        ENDPOINTS.LINKEDIN_SCHEDULED_POST_BY_ID(SCHEDULED_POST.jobId),
      );

      expect(await screen.findByText('No posts scheduled yet.')).toBeInTheDocument();

      expect(axios.get).toHaveBeenCalledTimes(2);
    });

    it('deletes the correct record when multiple posts exist', async () => {
      await mount({
        posts: [SCHEDULED_POST, SECOND_POST],
      });

      axios.get.mockResolvedValueOnce({
        data: {
          success: true,
          scheduledPosts: [SCHEDULED_POST],
        },
      });

      fireEvent.click(screen.getAllByTitle('Delete scheduled post')[1]);

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith('Post deleted successfully');
      });

      expect(axios.delete).toHaveBeenCalledWith(
        ENDPOINTS.LINKEDIN_SCHEDULED_POST_BY_ID(SECOND_POST.jobId),
      );

      expect(screen.getByText(SCHEDULED_POST.content)).toBeInTheDocument();

      expect(screen.queryByText(SECOND_POST.content)).not.toBeInTheDocument();
    });

    it('disables delete buttons while deletion is pending', async () => {
      await mount({
        posts: [SCHEDULED_POST, SECOND_POST],
      });

      const request = deferred();

      axios.delete.mockReturnValueOnce(request.promise);

      fireEvent.click(screen.getAllByTitle('Delete scheduled post')[0]);

      screen.getAllByTitle('Delete scheduled post').forEach(button => {
        expect(button).toBeDisabled();
      });

      await act(async () => {
        request.resolve({
          data: { success: true },
        });
      });

      expect(toast.success).toHaveBeenCalledWith('Post deleted successfully');
    });

    it.each([
      [
        {
          response: {
            data: { message: 'Deletion rejected' },
          },
        },
        'Deletion rejected',
      ],
      [new Error('Network error'), 'Failed to delete post'],
    ])('handles scheduled post deletion errors %#', async (error, message) => {
      await mount({ posts: [SCHEDULED_POST] });

      axios.delete.mockRejectedValueOnce(error);

      fireEvent.click(screen.getByTitle('Delete scheduled post'));

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(message);
      });

      expect(screen.getByTitle('Delete scheduled post')).toBeEnabled();

      expect(screen.getByText(SCHEDULED_POST.content)).toBeInTheDocument();

      expect(axios.get).toHaveBeenCalledTimes(1);
    });
  });

  describe('Dark mode', () => {
    it('applies light mode field styles', async () => {
      await mount({ darkMode: false });

      expect(contentInput()).toHaveStyle({
        backgroundColor: '#fff',
        color: '#111827',
        border: '1px solid #d1d5db',
      });
    });

    it('applies dark mode field styles', async () => {
      await mount({ darkMode: true });

      expect(contentInput()).toHaveStyle({
        backgroundColor: '#1f2937',
        color: '#fff',
        border: '1px solid #4b5563',
      });
    });

    it('updates field styles when dark mode changes', async () => {
      const view = await mount({ darkMode: false });

      view.rerender(<LinkedInAutoPoster darkMode />);

      expect(contentInput()).toHaveStyle({
        backgroundColor: '#1f2937',
        color: '#fff',
      });
    });

    it('supports media previews and scheduling in dark mode', async () => {
      await mount({ darkMode: true });

      uploadFiles([createImage()]);

      expect(await screen.findByRole('img', { name: 'Preview 1' })).toBeInTheDocument();

      setContent();
      setFutureSchedule();

      expect(screen.getByText(/Will post at:/)).toHaveStyle({
        color: '#d1d5db',
      });

      expect(screen.getByRole('button', { name: 'Schedule Post' })).toBeEnabled();
    });

    it('supports scheduled post editing in dark mode', async () => {
      await mount({
        darkMode: true,
        posts: [SCHEDULED_POST],
      });

      fireEvent.click(screen.getByTitle('Edit scheduled post'));

      expect(screen.getByRole('button', { name: 'Cancel Edit' })).toHaveStyle({
        backgroundColor: '#1f2937',
        color: '#fff',
      });

      click('Cancel Edit');

      expect(contentInput()).toHaveValue('');
    });
  });
});
