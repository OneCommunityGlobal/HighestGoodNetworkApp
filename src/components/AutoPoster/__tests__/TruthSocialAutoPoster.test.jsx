import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import { toast } from 'react-toastify';
import TruthSocialAutoPoster from '../TruthSocialAutoPoster';

vi.mock('axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('react-toastify', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
  },
}));

const API_BASE = process.env.REACT_APP_APIENDPOINT || 'http://localhost:4500/api';

const API = `${API_BASE}/truthsocial`;
const TOKEN_KEY = 'truthSocialAccessToken';
const TOKEN = 'test-access-token';

const SCHEDULED_POST = {
  _id: 'scheduled-1',
  subject: 'Analytics Update',
  content: 'Project performance report',
  visibility: 'public',
  tags: 'analytics, reporting',
  scheduledTime: '2099-06-15T14:30:00.000Z',
};

const HISTORY_POST = {
  _id: 'history-1',
  subject: 'Weekly Report',
  content: 'Weekly analytics results',
  postedAt: '2026-12-20T15:30:00.000Z',
};

const click = name => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const change = (element, value) => {
  fireEvent.change(element, { target: { value } });
};

const subjectInput = () => screen.getByLabelText(/^Subject/);
const contentInput = () => screen.getByLabelText('Content');
const visibilityInput = () => screen.getByLabelText('Security');
const tagsInput = () => screen.getByLabelText('Tags');
const dateInput = () => screen.getByLabelText('Schedule (optional)');
const timeInput = () => screen.getByLabelText('Schedule Time');

const fillCompose = ({
  subject = '',
  content = 'Test post content',
  visibility = 'public',
  tags = '',
} = {}) => {
  change(subjectInput(), subject);
  change(contentInput(), content);
  change(visibilityInput(), visibility);
  change(tagsInput(), tags);
};

const mount = (connected = false) => {
  if (connected) {
    localStorage.setItem(TOKEN_KEY, TOKEN);
  }

  return render(<TruthSocialAutoPoster />);
};

const confirmAction = name => {
  const dialog = screen.getByRole('dialog');

  fireEvent.click(within(dialog).getByRole('button', { name }));
};

const cancelAction = () => {
  confirmAction('Cancel');
};

const openScheduled = async (...args) => {
  const posts = args.length > 0 ? args[0] : [SCHEDULED_POST];
  const connected = args.length > 1 ? args[1] : true;

  axios.get.mockResolvedValueOnce({ data: posts });

  const view = mount(connected);

  click('Scheduled');

  if (Array.isArray(posts) && posts.length > 0) {
    await screen.findByText(posts[0].content);
  } else {
    await screen.findByText('No scheduled posts');
  }

  return view;
};

const openHistory = async (...args) => {
  const posts = args.length > 0 ? args[0] : [HISTORY_POST];

  axios.get.mockResolvedValueOnce({ data: posts });

  mount();

  click('History');

  if (Array.isArray(posts) && posts.length > 0) {
    await screen.findByText(posts[0].content);
  } else {
    await screen.findByText('No posts yet');
  }
};

const formatExpectedDate = value =>
  new Date(value).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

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

  localStorage.clear();

  document.body.classList.remove('dark-mode');
  document.documentElement.removeAttribute('data-theme');

  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation(query => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );

  axios.get.mockResolvedValue({ data: [] });
  axios.post.mockResolvedValue({ data: { id: 'posted-1' } });
  axios.put.mockResolvedValue({ data: {} });
  axios.delete.mockResolvedValue({ data: {} });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();

  localStorage.clear();
});

describe('TruthSocialAutoPoster', () => {
  describe('Initial rendering', () => {
    it('renders the compose tab and disconnected status by default', () => {
      mount();

      expect(screen.getByRole('heading', { name: 'Truth Social' })).toBeInTheDocument();

      expect(screen.getByText('Not Connected')).toBeInTheDocument();

      ['Compose', 'Scheduled', 'History', 'Settings'].forEach(tab => {
        expect(screen.getByRole('button', { name: tab })).toBeInTheDocument();
      });

      expect(subjectInput()).toHaveValue('');
      expect(contentInput()).toHaveValue('');
      expect(visibilityInput()).toHaveValue('public');
      expect(tagsInput()).toHaveValue('');
      expect(dateInput()).toHaveValue('');
      expect(timeInput()).toHaveValue('');

      expect(screen.getByRole('button', { name: 'Post Now' })).toBeDisabled();

      expect(screen.getByRole('button', { name: 'Schedule' })).toBeDisabled();

      expect(axios.get).not.toHaveBeenCalled();
    });

    it('loads a saved token and displays the connected status', () => {
      mount(true);

      expect(screen.getByText('Connected')).toBeInTheDocument();

      click('Settings');

      expect(screen.getByRole('button', { name: 'Logout' })).toBeInTheDocument();
    });

    it('renders the current minimum scheduling date', () => {
      mount();

      expect(dateInput()).toHaveAttribute('min', new Date().toISOString().split('T')[0]);
    });

    it('displays the scheduling and image upload limitations', () => {
      mount();

      expect(screen.getByText(/Auto-posting is not supported/)).toBeInTheDocument();

      expect(screen.getByText(/Image uploads are not supported/)).toBeInTheDocument();
    });
  });

  describe('Settings and authentication', () => {
    it('renders the token settings form', () => {
      mount();

      click('Settings');

      expect(
        screen.getByRole('heading', {
          name: 'Truth Social API Token',
        }),
      ).toBeInTheDocument();

      expect(screen.getByLabelText('Access Token')).toHaveValue('');

      expect(screen.getByRole('button', { name: 'Save Token' })).toBeDisabled();
    });

    it('keeps the save button disabled for whitespace-only tokens', () => {
      mount();

      click('Settings');

      change(screen.getByLabelText('Access Token'), '   ');

      expect(screen.getByRole('button', { name: 'Save Token' })).toBeDisabled();

      expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    });

    it('shows and hides the access token', () => {
      mount();

      click('Settings');

      const tokenInput = screen.getByLabelText('Access Token');

      change(tokenInput, TOKEN);

      expect(tokenInput).toHaveAttribute('type', 'password');

      click('Show token');

      expect(tokenInput).toHaveAttribute('type', 'text');
      expect(tokenInput).toHaveValue(TOKEN);

      click('Hide token');

      expect(tokenInput).toHaveAttribute('type', 'password');
    });

    it('trims and saves the access token in local storage', () => {
      mount();

      click('Settings');

      change(screen.getByLabelText('Access Token'), `  ${TOKEN}  `);

      click('Save Token');

      expect(localStorage.getItem(TOKEN_KEY)).toBe(TOKEN);
      expect(toast.success).toHaveBeenCalledWith('Token saved!');

      expect(screen.getByRole('button', { name: 'Logout' })).toBeInTheDocument();

      expect(axios.post).not.toHaveBeenCalled();
    });

    it('logs out and removes the saved token', () => {
      mount(true);

      click('Settings');
      click('Logout');

      expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
      expect(toast.success).toHaveBeenCalledWith('Logged out');

      expect(screen.getByText('Not Connected')).toBeInTheDocument();
      expect(screen.getByLabelText('Access Token')).toHaveValue('');
    });

    it('redirects unauthenticated posting attempts to settings', () => {
      mount();

      fillCompose();

      click('Post Now');

      expect(toast.error).toHaveBeenCalledWith('Please add your token in Settings first');

      expect(
        screen.getByRole('heading', {
          name: 'Truth Social API Token',
        }),
      ).toBeInTheDocument();

      expect(axios.post).not.toHaveBeenCalled();
    });
  });

  describe('Compose form', () => {
    it('updates subject and content character counters', () => {
      mount();

      change(subjectInput(), 'Analytics');
      change(contentInput(), 'Data report');

      expect(screen.getByLabelText('Subject (9/255)')).toBeInTheDocument();

      expect(screen.getByText('11 / 60000')).toBeInTheDocument();

      expect(subjectInput()).toHaveAttribute('maxlength', '255');
    });

    it('disables posting and scheduling for whitespace-only content', () => {
      mount(true);

      change(contentInput(), '   ');

      expect(screen.getByRole('button', { name: 'Post Now' })).toBeDisabled();

      expect(screen.getByRole('button', { name: 'Schedule' })).toBeDisabled();
    });

    it('enables posting and scheduling when content is entered', () => {
      mount();

      change(contentInput(), 'Valid content');

      expect(screen.getByRole('button', { name: 'Post Now' })).toBeEnabled();

      expect(screen.getByRole('button', { name: 'Schedule' })).toBeEnabled();
    });

    it.each(['public', 'private', 'unlisted'])('supports %s visibility', visibility => {
      mount();

      change(visibilityInput(), visibility);

      expect(visibilityInput()).toHaveValue(visibility);
    });

    it('preserves compose values when switching tabs', () => {
      mount();

      fillCompose({
        subject: 'Report',
        content: 'Analytics data',
        visibility: 'private',
        tags: 'data',
      });

      click('Settings');
      click('Compose');

      expect(subjectInput()).toHaveValue('Report');
      expect(contentInput()).toHaveValue('Analytics data');
      expect(visibilityInput()).toHaveValue('private');
      expect(tagsInput()).toHaveValue('data');
    });

    it('opens and closes the cross-post dropdown', () => {
      mount();

      click(/Also post to/);

      ['Instagram', 'X', 'Facebook'].forEach(platform => {
        expect(screen.getByRole('checkbox', { name: platform })).toBeInTheDocument();
      });

      click(/Also post to/);

      expect(screen.queryByRole('checkbox', { name: 'Instagram' })).not.toBeInTheDocument();
    });

    it('selects and deselects multiple cross-post platforms', () => {
      mount();

      click(/Also post to/);

      const instagram = screen.getByRole('checkbox', {
        name: 'Instagram',
      });

      const facebook = screen.getByRole('checkbox', {
        name: 'Facebook',
      });

      fireEvent.click(instagram);
      fireEvent.click(facebook);

      expect(instagram).toBeChecked();
      expect(facebook).toBeChecked();

      fireEvent.click(instagram);

      expect(instagram).not.toBeChecked();
      expect(facebook).toBeChecked();

      click(/Also post to/);
      click(/Also post to/);

      expect(screen.getByRole('checkbox', { name: 'Facebook' })).toBeChecked();
    });
  });

  describe('Immediate posting', () => {
    it('opens the confirmation modal before publishing', () => {
      mount(true);

      fillCompose();

      click('Post Now');

      const dialog = screen.getByRole('dialog');

      expect(
        within(dialog).getByRole('heading', {
          name: 'Post to Truth Social',
        }),
      ).toBeInTheDocument();

      expect(
        within(dialog).getByText('Are you sure you want to post this now?'),
      ).toBeInTheDocument();

      expect(axios.post).not.toHaveBeenCalled();
    });

    it('cancels immediate posting without making an API request', () => {
      mount(true);

      fillCompose();

      click('Post Now');
      cancelAction();

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(axios.post).not.toHaveBeenCalled();
      expect(contentInput()).toHaveValue('Test post content');
    });

    it('formats subject, content and hashtags and saves post history', async () => {
      mount(true);

      fillCompose({
        subject: 'Analytics Report',
        content: 'Monthly performance results',
        visibility: 'private',
        tags: ' analytics, #data, , reporting ',
      });

      change(dateInput(), '2099-06-15');
      change(timeInput(), '14:30');

      click(/Also post to/);

      fireEvent.click(screen.getByRole('checkbox', { name: 'Instagram' }));

      click('Post Now');
      confirmAction('Post Now');

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith('Posted to Truth Social!');
      });

      expect(axios.post).toHaveBeenNthCalledWith(1, `${API}/post`, {
        content: 'Analytics Report\n\nMonthly performance results\n\n#analytics #data #reporting',
        visibility: 'private',
        accessToken: TOKEN,
      });

      expect(axios.post).toHaveBeenNthCalledWith(2, `${API}/history`, {
        subject: 'Analytics Report',
        content: 'Monthly performance results',
        truthSocialPostId: 'posted-1',
      });

      expect(subjectInput()).toHaveValue('');
      expect(contentInput()).toHaveValue('');
      expect(visibilityInput()).toHaveValue('public');
      expect(tagsInput()).toHaveValue('');
      expect(dateInput()).toHaveValue('');
      expect(timeInput()).toHaveValue('');

      expect(screen.getByRole('checkbox', { name: 'Instagram' })).not.toBeChecked();
    });

    it('publishes content without an optional subject or tags', async () => {
      mount(true);

      fillCompose({ content: 'Content only' });

      click('Post Now');
      confirmAction('Post Now');

      await waitFor(() => {
        expect(axios.post).toHaveBeenCalledWith(`${API}/post`, {
          content: 'Content only',
          visibility: 'public',
          accessToken: TOKEN,
        });
      });

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith('Posted to Truth Social!');
      });
    });

    it('disables action buttons while publishing is pending', async () => {
      const request = deferred();

      axios.post.mockReturnValueOnce(request.promise);

      mount(true);

      fillCompose();

      click('Post Now');
      confirmAction('Post Now');

      expect(screen.getByRole('button', { name: 'Posting...' })).toBeDisabled();

      expect(screen.getByRole('button', { name: 'Schedule' })).toBeDisabled();

      await act(async () => {
        request.resolve({ data: { id: 'posted-1' } });
      });

      expect(screen.getByRole('button', { name: 'Post Now' })).toBeDisabled();

      expect(toast.success).toHaveBeenCalledWith('Posted to Truth Social!');
    });

    it.each([
      [{ response: { data: { error: 'Invalid token' } } }, 'Invalid token'],
      [new Error('Network failure'), 'Network failure'],
      [{}, 'Failed to post'],
    ])('handles publishing errors %#', async (error, message) => {
      axios.post.mockRejectedValueOnce(error);

      mount(true);

      fillCompose();

      click('Post Now');
      confirmAction('Post Now');

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(message);
      });

      expect(contentInput()).toHaveValue('Test post content');

      expect(screen.getByRole('button', { name: 'Post Now' })).toBeEnabled();

      expect(axios.post).toHaveBeenCalledTimes(1);
    });

    it('handles a token removed after authentication', async () => {
      mount(true);

      fillCompose();

      localStorage.removeItem(TOKEN_KEY);

      click('Post Now');
      confirmAction('Post Now');

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('No access token');
      });

      expect(axios.post).not.toHaveBeenCalled();
    });

    it('continues publishing successfully when saving history fails', async () => {
      axios.post
        .mockResolvedValueOnce({ data: { id: 'posted-1' } })
        .mockRejectedValueOnce(new Error('History unavailable'));

      mount(true);

      fillCompose();

      click('Post Now');
      confirmAction('Post Now');

      await waitFor(() => {
        expect(toast.warn).toHaveBeenCalledWith('Could not save to history');

        expect(toast.success).toHaveBeenCalledWith('Posted to Truth Social!');
      });

      expect(contentInput()).toHaveValue('');
    });
  });

  describe('Post scheduling', () => {
    it.each([
      ['', ''],
      ['2099-06-15', ''],
      ['', '14:30'],
    ])('requires both scheduling date and time %#', (date, time) => {
      mount();

      fillCompose();

      change(dateInput(), date);
      change(timeInput(), time);

      click('Schedule');

      expect(toast.error).toHaveBeenCalledWith('Please select date and time');

      expect(axios.post).not.toHaveBeenCalled();
    });

    it('rejects a scheduling time in the past', () => {
      mount();

      fillCompose();

      change(dateInput(), '2000-01-01');
      change(timeInput(), '10:00');

      click('Schedule');

      expect(toast.error).toHaveBeenCalledWith('Scheduled time must be in the future');

      expect(axios.post).not.toHaveBeenCalled();
    });

    it('rejects a scheduling time equal to the current time', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 11, 20, 12, 30));

      mount();

      fillCompose();

      change(dateInput(), '2026-12-20');
      change(timeInput(), '12:30');

      click('Schedule');

      expect(toast.error).toHaveBeenCalledWith('Scheduled time must be in the future');

      expect(axios.post).not.toHaveBeenCalled();
    });

    it('schedules a future post using trimmed data and an ISO timestamp', async () => {
      mount();

      fillCompose({
        subject: '  Monthly Report  ',
        content: '  Financial analysis  ',
        visibility: 'unlisted',
        tags: '  finance, analytics  ',
      });

      change(dateInput(), '2099-06-15');
      change(timeInput(), '14:30');

      click('Schedule');

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith('Post scheduled!');
      });

      expect(axios.post).toHaveBeenCalledWith(`${API}/schedule`, {
        subject: 'Monthly Report',
        content: 'Financial analysis',
        visibility: 'unlisted',
        tags: 'finance, analytics',
        scheduledTime: new Date(2099, 5, 15, 14, 30, 0, 0).toISOString(),
      });

      expect(axios.get).toHaveBeenCalledWith(`${API}/schedule`);

      expect(subjectInput()).toHaveValue('');
      expect(contentInput()).toHaveValue('');
      expect(dateInput()).toHaveValue('');
      expect(timeInput()).toHaveValue('');
      expect(visibilityInput()).toHaveValue('public');
    });

    it('displays a pending state while scheduling a post', async () => {
      const request = deferred();

      axios.post.mockReturnValueOnce(request.promise);

      mount();

      fillCompose();

      change(dateInput(), '2099-06-15');
      change(timeInput(), '14:30');

      click('Schedule');

      expect(screen.getByRole('button', { name: 'Schedule' })).toBeDisabled();

      expect(screen.getByRole('button', { name: 'Posting...' })).toBeDisabled();

      await act(async () => {
        request.resolve({ data: {} });
      });

      expect(toast.success).toHaveBeenCalledWith('Post scheduled!');
    });

    it.each([
      [{ response: { data: { error: 'Scheduling unavailable' } } }, 'Scheduling unavailable'],
      [new Error('Network failure'), 'Failed to schedule'],
    ])('handles scheduling errors %#', async (error, message) => {
      axios.post.mockRejectedValueOnce(error);

      mount();

      fillCompose();

      change(dateInput(), '2099-06-15');
      change(timeInput(), '14:30');

      click('Schedule');

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(message);
      });

      expect(contentInput()).toHaveValue('Test post content');

      expect(screen.getByRole('button', { name: 'Schedule' })).toBeEnabled();
    });
  });

  describe('Scheduled post retrieval', () => {
    it('displays a loading indicator while retrieving scheduled posts', async () => {
      const request = deferred();

      axios.get.mockReturnValueOnce(request.promise);

      mount();

      click('Scheduled');

      expect(screen.getByText('Loading...')).toBeInTheDocument();

      await act(async () => {
        request.resolve({ data: [SCHEDULED_POST] });
      });

      expect(screen.getByText(SCHEDULED_POST.content)).toBeInTheDocument();

      expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
    });

    it.each([[], null, undefined, {}])(
      'handles empty or non-array scheduled post responses %#',
      async posts => {
        await openScheduled(posts, false);

        expect(screen.getByText('No scheduled posts')).toBeInTheDocument();

        expect(axios.get).toHaveBeenCalledWith(`${API}/schedule`);
      },
    );

    it('renders scheduled post details and available actions', async () => {
      await openScheduled();

      expect(screen.getByText(SCHEDULED_POST.subject)).toBeInTheDocument();

      expect(screen.getByText(SCHEDULED_POST.content)).toBeInTheDocument();

      expect(screen.getByText('public')).toBeInTheDocument();

      expect(
        screen.getByText(`📅 ${formatExpectedDate(SCHEDULED_POST.scheduledTime)}`),
      ).toBeInTheDocument();

      ['Post Now', 'Edit', 'Delete'].forEach(name => {
        expect(screen.getByRole('button', { name })).toBeInTheDocument();
      });
    });

    it('handles scheduled posts with missing optional fields', async () => {
      await openScheduled([
        {
          _id: 'minimal-1',
          content: 'Minimal scheduled post',
          scheduledTime: SCHEDULED_POST.scheduledTime,
        },
      ]);

      expect(screen.getByText('Minimal scheduled post')).toBeInTheDocument();

      expect(screen.queryByText('public')).not.toBeInTheDocument();
    });

    it('handles multiple scheduled posts', async () => {
      await openScheduled([
        SCHEDULED_POST,
        {
          ...SCHEDULED_POST,
          _id: 'scheduled-2',
          subject: 'Second report',
          content: 'Second scheduled content',
          visibility: 'private',
        },
      ]);

      expect(screen.getByText('Second scheduled content')).toBeInTheDocument();

      expect(screen.getAllByRole('button', { name: 'Edit' })).toHaveLength(2);
    });

    it('handles scheduled post retrieval failures', async () => {
      axios.get.mockRejectedValueOnce(new Error('Network failure'));

      mount();

      click('Scheduled');

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('Failed to load scheduled posts');
      });

      expect(screen.getByText('No scheduled posts')).toBeInTheDocument();

      expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
    });
  });

  describe('Editing scheduled posts', () => {
    it('initializes the edit modal with the selected post values', async () => {
      await openScheduled();

      click('Edit');

      const dialog = screen.getByRole('dialog');

      expect(
        within(dialog).getByRole('heading', {
          name: 'Edit Scheduled Post',
        }),
      ).toBeInTheDocument();

      expect(within(dialog).getByLabelText('Subject')).toHaveValue(SCHEDULED_POST.subject);

      expect(within(dialog).getByLabelText('Content')).toHaveValue(SCHEDULED_POST.content);

      expect(within(dialog).getByLabelText('Security')).toHaveValue(SCHEDULED_POST.visibility);

      expect(within(dialog).getByLabelText('Tags')).toHaveValue(SCHEDULED_POST.tags);
    });

    it('uses default edit values when optional fields are missing', async () => {
      await openScheduled([
        {
          _id: 'minimal-1',
          content: 'Minimal content',
          scheduledTime: SCHEDULED_POST.scheduledTime,
        },
      ]);

      click('Edit');

      const dialog = screen.getByRole('dialog');

      expect(within(dialog).getByLabelText('Subject')).toHaveValue('');

      expect(within(dialog).getByLabelText('Security')).toHaveValue('public');

      expect(within(dialog).getByLabelText('Tags')).toHaveValue('');
    });

    it('defaults missing content to an empty edit value', async () => {
      axios.get.mockResolvedValueOnce({
        data: [
          {
            _id: 'missing-content',
            subject: 'Subject only',
            scheduledTime: SCHEDULED_POST.scheduledTime,
          },
        ],
      });

      mount();

      click('Scheduled');

      await screen.findByText('Subject only');

      click('Edit');

      expect(within(screen.getByRole('dialog')).getByLabelText('Content')).toHaveValue('');
    });

    it('cancels editing without updating the scheduled post', async () => {
      await openScheduled();

      click('Edit');

      const dialog = screen.getByRole('dialog');

      change(within(dialog).getByLabelText('Subject'), 'Unsaved changes');

      cancelAction();

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(axios.put).not.toHaveBeenCalled();

      click('Edit');

      expect(within(screen.getByRole('dialog')).getByLabelText('Subject')).toHaveValue(
        SCHEDULED_POST.subject,
      );
    });

    it('updates the selected post and reloads scheduled data', async () => {
      await openScheduled();

      axios.get.mockResolvedValueOnce({
        data: [
          {
            ...SCHEDULED_POST,
            subject: 'Updated report',
            content: 'Updated content',
            visibility: 'private',
            tags: 'updated, analytics',
          },
        ],
      });

      click('Edit');

      const dialog = screen.getByRole('dialog');

      change(within(dialog).getByLabelText('Subject'), 'Updated report');

      change(within(dialog).getByLabelText('Content'), 'Updated content');

      change(within(dialog).getByLabelText('Security'), 'private');

      change(within(dialog).getByLabelText('Tags'), 'updated, analytics');

      confirmAction('Save Changes');

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith('Updated!');
      });

      expect(axios.put).toHaveBeenCalledWith(`${API}/schedule/${SCHEDULED_POST._id}`, {
        subject: 'Updated report',
        content: 'Updated content',
        visibility: 'private',
        tags: 'updated, analytics',
        scheduledTime: SCHEDULED_POST.scheduledTime,
      });

      expect(await screen.findByText('Updated content')).toBeInTheDocument();

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(axios.get).toHaveBeenCalledTimes(2);
    });

    it.each([
      [{ response: { data: { error: 'Update rejected' } } }, 'Update rejected'],
      [new Error('Network failure'), 'Failed to update'],
    ])('handles scheduled post update failures %#', async (error, message) => {
      await openScheduled();

      axios.put.mockRejectedValueOnce(error);

      click('Edit');
      confirmAction('Save Changes');

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(message);
      });

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(axios.get).toHaveBeenCalledTimes(1);
    });

    it('closes the edit modal when a dialog close event occurs', async () => {
      await openScheduled();

      click('Edit');

      fireEvent(screen.getByRole('dialog'), new Event('close', { bubbles: true }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  describe('Deleting scheduled posts', () => {
    it('requires confirmation before deleting a post', async () => {
      await openScheduled();

      click('Delete');

      const dialog = screen.getByRole('dialog');

      expect(
        within(dialog).getByRole('heading', {
          name: 'Delete Scheduled Post',
        }),
      ).toBeInTheDocument();

      expect(
        within(dialog).getByText('Are you sure you want to delete this post?'),
      ).toBeInTheDocument();

      expect(axios.delete).not.toHaveBeenCalled();
    });

    it('cancels deletion without making an API request', async () => {
      await openScheduled();

      click('Delete');
      cancelAction();

      expect(axios.delete).not.toHaveBeenCalled();

      expect(screen.getByText(SCHEDULED_POST.content)).toBeInTheDocument();
    });

    it('deletes the selected post and refreshes scheduled data', async () => {
      await openScheduled();

      axios.get.mockResolvedValueOnce({ data: [] });

      click('Delete');
      confirmAction('Delete');

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith('Deleted');
      });

      expect(axios.delete).toHaveBeenCalledWith(`${API}/schedule/${SCHEDULED_POST._id}`);

      expect(await screen.findByText('No scheduled posts')).toBeInTheDocument();

      expect(axios.get).toHaveBeenCalledTimes(2);
    });

    it.each([
      [{ response: { data: { error: 'Deletion rejected' } } }, 'Deletion rejected'],
      [new Error('Network failure'), 'Failed to delete'],
    ])('handles scheduled post deletion failures %#', async (error, message) => {
      await openScheduled();

      axios.delete.mockRejectedValueOnce(error);

      click('Delete');
      confirmAction('Delete');

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(message);
      });

      expect(screen.getByText(SCHEDULED_POST.content)).toBeInTheDocument();

      expect(axios.get).toHaveBeenCalledTimes(1);
    });

    it('closes the confirmation modal on a dialog close event', async () => {
      await openScheduled();

      click('Delete');

      fireEvent(screen.getByRole('dialog'), new Event('close', { bubbles: true }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(axios.delete).not.toHaveBeenCalled();
    });
  });

  describe('Publishing scheduled posts', () => {
    it('requires confirmation before publishing a scheduled post', async () => {
      await openScheduled();

      click('Post Now');

      expect(
        within(screen.getByRole('dialog')).getByText('Post this to Truth Social immediately?'),
      ).toBeInTheDocument();

      expect(axios.post).not.toHaveBeenCalled();
    });

    it('cancels scheduled publishing', async () => {
      await openScheduled();

      click('Post Now');
      cancelAction();

      expect(axios.post).not.toHaveBeenCalled();
      expect(axios.delete).not.toHaveBeenCalled();
    });

    it('requires authentication to publish a scheduled post', async () => {
      await openScheduled([SCHEDULED_POST], false);

      click('Post Now');
      confirmAction('Post Now');

      expect(toast.error).toHaveBeenCalledWith('Please add your token in Settings');

      expect(axios.post).not.toHaveBeenCalled();
      expect(axios.delete).not.toHaveBeenCalled();
    });

    it('publishes a scheduled post, saves history and removes it from the schedule', async () => {
      await openScheduled();

      axios.get.mockResolvedValueOnce({ data: [] });

      click('Post Now');
      confirmAction('Post Now');

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith('Posted!');
      });

      expect(axios.post).toHaveBeenNthCalledWith(1, `${API}/post`, {
        content: 'Analytics Update\n\nProject performance report\n\n#analytics #reporting',
        visibility: 'public',
        accessToken: TOKEN,
      });

      expect(axios.post).toHaveBeenNthCalledWith(2, `${API}/history`, {
        subject: SCHEDULED_POST.subject,
        content: SCHEDULED_POST.content,
        truthSocialPostId: 'posted-1',
      });

      expect(axios.delete).toHaveBeenCalledWith(`${API}/schedule/${SCHEDULED_POST._id}`);

      expect(await screen.findByText('No scheduled posts')).toBeInTheDocument();
    });

    it('uses public visibility when scheduled post visibility is missing', async () => {
      await openScheduled([
        {
          _id: 'minimal-1',
          content: 'Minimal scheduled content',
          scheduledTime: SCHEDULED_POST.scheduledTime,
        },
      ]);

      click('Post Now');
      confirmAction('Post Now');

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith('Posted!');
      });

      expect(axios.post).toHaveBeenCalledWith(`${API}/post`, {
        content: 'Minimal scheduled content',
        visibility: 'public',
        accessToken: TOKEN,
      });
    });

    it('disables scheduled publishing buttons while a request is pending', async () => {
      await openScheduled();

      const request = deferred();

      axios.post.mockReturnValueOnce(request.promise);

      click('Post Now');
      confirmAction('Post Now');

      expect(screen.getByRole('button', { name: 'Post Now' })).toBeDisabled();

      await act(async () => {
        request.resolve({ data: { id: 'posted-1' } });
      });

      expect(toast.success).toHaveBeenCalledWith('Posted!');
    });

    it.each([
      [{ response: { data: { error: 'Publishing rejected' } } }, 'Publishing rejected'],
      [new Error('Network failure'), 'Failed to post'],
    ])('handles scheduled publishing failures %#', async (error, message) => {
      await openScheduled();

      axios.post.mockRejectedValueOnce(error);

      click('Post Now');
      confirmAction('Post Now');

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith(message);
      });

      expect(axios.delete).not.toHaveBeenCalled();

      expect(screen.getByRole('button', { name: 'Post Now' })).toBeEnabled();

      expect(screen.getByText(SCHEDULED_POST.content)).toBeInTheDocument();
    });

    it('continues scheduled publishing when history persistence fails', async () => {
      await openScheduled();

      axios.post
        .mockResolvedValueOnce({ data: { id: 'posted-1' } })
        .mockRejectedValueOnce(new Error('History failure'));

      click('Post Now');
      confirmAction('Post Now');

      await waitFor(() => {
        expect(toast.warn).toHaveBeenCalledWith('Could not save to history');

        expect(toast.success).toHaveBeenCalledWith('Posted!');
      });

      expect(axios.delete).toHaveBeenCalledWith(`${API}/schedule/${SCHEDULED_POST._id}`);
    });

    it('handles schedule removal failures after publishing', async () => {
      await openScheduled();

      axios.delete.mockRejectedValueOnce(new Error('Schedule removal failed'));

      click('Post Now');
      confirmAction('Post Now');

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('Failed to post');
      });

      expect(axios.post).toHaveBeenCalledTimes(2);

      expect(screen.getByRole('button', { name: 'Post Now' })).toBeEnabled();
    });
  });

  describe('Post history', () => {
    it('displays a loading indicator while retrieving post history', async () => {
      const request = deferred();

      axios.get.mockReturnValueOnce(request.promise);

      mount();

      click('History');

      expect(screen.getByText('Loading...')).toBeInTheDocument();

      await act(async () => {
        request.resolve({ data: [HISTORY_POST] });
      });

      expect(screen.getByText(HISTORY_POST.content)).toBeInTheDocument();

      expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
    });

    it.each([[], null, undefined, {}])(
      'handles empty or non-array history responses %#',
      async posts => {
        await openHistory(posts);

        expect(screen.getByText('No posts yet')).toBeInTheDocument();

        expect(axios.get).toHaveBeenCalledWith(`${API}/history`);
      },
    );

    it('renders history subject, content and formatted posting date', async () => {
      await openHistory();

      expect(screen.getByText(HISTORY_POST.subject)).toBeInTheDocument();

      expect(screen.getByText(HISTORY_POST.content)).toBeInTheDocument();

      expect(
        screen.getByText(`✅ Posted ${formatExpectedDate(HISTORY_POST.postedAt)}`),
      ).toBeInTheDocument();
    });

    it('falls back to createdAt when postedAt is missing', async () => {
      const createdAt = '2026-12-21T12:00:00.000Z';

      await openHistory([
        {
          _id: 'history-2',
          content: 'Post without a subject',
          createdAt,
        },
      ]);

      expect(screen.getByText('Post without a subject')).toBeInTheDocument();

      expect(screen.getByText(`✅ Posted ${formatExpectedDate(createdAt)}`)).toBeInTheDocument();
    });

    it('renders multiple history records', async () => {
      await openHistory([
        HISTORY_POST,
        {
          ...HISTORY_POST,
          _id: 'history-2',
          subject: 'Second report',
          content: 'Second history record',
        },
      ]);

      expect(screen.getByText('Second history record')).toBeInTheDocument();
    });

    it('handles history retrieval failures', async () => {
      axios.get.mockRejectedValueOnce(new Error('Network failure'));

      mount();

      click('History');

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('Failed to load post history');
      });

      expect(screen.getByText('No posts yet')).toBeInTheDocument();
    });

    it('reloads history when returning to the history tab', async () => {
      await openHistory();

      axios.get.mockResolvedValueOnce({
        data: [
          {
            ...HISTORY_POST,
            content: 'Refreshed history record',
          },
        ],
      });

      click('Compose');
      click('History');

      expect(await screen.findByText('Refreshed history record')).toBeInTheDocument();

      expect(axios.get).toHaveBeenCalledTimes(2);
    });
  });

  describe('Dark mode and lifecycle behavior', () => {
    it('detects dark mode from the body class', () => {
      document.body.classList.add('dark-mode');

      mount();

      expect(screen.getByText('Not Connected')).toBeInTheDocument();
      expect(globalThis.matchMedia).not.toHaveBeenCalled();
    });

    it('detects dark mode from the document theme attribute', () => {
      document.documentElement.setAttribute('data-theme', 'dark');

      mount();

      expect(screen.getByText('Not Connected')).toBeInTheDocument();
      expect(globalThis.matchMedia).not.toHaveBeenCalled();
    });

    it('checks the system color scheme when no document theme is set', () => {
      globalThis.matchMedia.mockReturnValue({
        matches: true,
      });

      mount();

      expect(globalThis.matchMedia).toHaveBeenCalledWith('(prefers-color-scheme: dark)');

      expect(screen.getByText('Not Connected')).toBeInTheDocument();
    });

    it('responds to changes in the document theme', async () => {
      mount();

      await act(async () => {
        document.body.classList.add('dark-mode');
      });

      expect(screen.getByText('Not Connected')).toBeInTheDocument();

      await act(async () => {
        document.body.classList.remove('dark-mode');
        document.documentElement.setAttribute('data-theme', 'dark');
      });

      expect(screen.getByText('Not Connected')).toBeInTheDocument();

      await act(async () => {
        document.documentElement.removeAttribute('data-theme');
      });

      expect(globalThis.matchMedia).toHaveBeenCalled();
    });

    it('opens the edit modal while dark mode is active', async () => {
      document.body.classList.add('dark-mode');

      await openScheduled();

      click('Edit');

      expect(
        within(screen.getByRole('dialog')).getByRole('heading', {
          name: 'Edit Scheduled Post',
        }),
      ).toBeInTheDocument();

      expect(within(screen.getByRole('dialog')).getByLabelText('Content')).toHaveValue(
        SCHEDULED_POST.content,
      );
    });

    it('disconnects the mutation observer when unmounted', () => {
      const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect');

      const view = mount();

      view.unmount();

      expect(disconnect).toHaveBeenCalled();
    });
  });
});
