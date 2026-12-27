import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { toast } from 'react-toastify';
import ImgurAutoPoster from '../index';
import { formatDisplayDateTime, formatLocalDate } from '../Imgurhelpers';

vi.mock('axios');
vi.mock('react-toastify', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

const renderImgurPoster = ({ darkMode = false } = {}) =>
  render(
    <Provider store={configureMockStore([])({ theme: { darkMode } })}>
      <ImgurAutoPoster platform="imgur" />
    </Provider>,
  );

const getTomorrowDate = () => {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return formatLocalDate(date);
};

describe('ImgurAutoPoster', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
    axios.get.mockResolvedValue({ data: { success: true, scheduledPosts: [] } });
    axios.post.mockResolvedValue({ data: { success: true, message: 'Post created successfully' } });
    axios.delete.mockResolvedValue({
      data: { success: true, message: 'Post deleted successfully' },
    });
  });

  it('does not show premature validation errors or red borders on initial render', async () => {
    renderImgurPoster({ darkMode: false });

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText(/Title is required/i)).not.toBeInTheDocument();

    const titleInput = screen.getByLabelText(/Title/i);
    const imageInput = screen.getByLabelText(/Image/i);

    expect(titleInput).toHaveAttribute('aria-invalid', 'false');
    expect(imageInput).toHaveAttribute('aria-invalid', 'false');
    expect(titleInput.style.borderColor).not.toBe('rgb(239, 68, 68)');
    expect(imageInput.style.borderColor).not.toBe('rgb(239, 68, 68)');
    expect(screen.getByRole('button', { name: 'Post Now' })).toBeDisabled();
  });

  it('shows readable light-red error text (not plain white) in dark mode after interaction', async () => {
    renderImgurPoster({ darkMode: true });

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    const titleInput = screen.getByLabelText(/Title/i);
    fireEvent.blur(titleInput);

    const errorAlert = screen.getByRole('alert');
    expect(errorAlert).toHaveTextContent('Title is required');
    expect(errorAlert.style.color).toBe('rgb(252, 165, 165)');
    expect(errorAlert.style.color).not.toBe('rgb(255, 255, 255)');
    expect(errorAlert.className).toContain('errorTextDark');

    fireEvent.click(screen.getByRole('button', { name: /Clear/i }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('only applies min time restriction when scheduled date is today, not on future dates', async () => {
    renderImgurPoster();

    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: /Schedule Post/i }));

    const dateInput = screen.getByLabelText(/Schedule Date/i);
    const timeInput = screen.getByLabelText(/Schedule Time/i);

    expect(dateInput.value).toBe(formatLocalDate(new Date()));
    expect(timeInput).toHaveAttribute('min');

    fireEvent.change(dateInput, { target: { value: getTomorrowDate() } });
    expect(timeInput).not.toHaveAttribute('min');
  });

  it('submits scheduled post with token header and ISO scheduleTime and formats backend posts in local time', async () => {
    window.localStorage.setItem('token', 'valid-hgn-token');
    const scheduledIso = '2026-12-28T19:45:00.000Z';

    axios.get.mockResolvedValueOnce({ data: { success: true, posts: [] } }).mockResolvedValueOnce({
      data: {
        success: true,
        posts: [
          {
            _id: 'sched-1',
            title: 'Future Imgur Post',
            scheduledDate: '2026-12-28',
            scheduledTime: scheduledIso,
            tags: 'release',
          },
        ],
      },
    });
    axios.post.mockResolvedValueOnce({
      data: { success: true, message: 'Post scheduled successfully' },
    });

    renderImgurPoster();
    await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole('button', { name: /Schedule Post/i }));

    fireEvent.change(screen.getByLabelText(/Title/i), {
      target: { value: 'Future Imgur Post' },
    });
    const imageFile = new File(['png-content'], 'future.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText(/Image/i), {
      target: { files: [imageFile] },
    });

    const tomorrow = getTomorrowDate();
    fireEvent.change(screen.getByLabelText(/Schedule Date/i), {
      target: { value: tomorrow },
    });
    fireEvent.change(screen.getByLabelText(/Schedule Time/i), {
      target: { value: '09:30' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Schedule Post' }));

    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));

    const [, formData, config] = axios.post.mock.calls[0];
    expect(config).toEqual({ headers: { Authorization: 'Bearer valid-hgn-token' } });
    expect(formData.get('scheduleTime')).toBe(new Date(`${tomorrow}T09:30:00`).toISOString());

    const expectedFormattedTime = formatDisplayDateTime('2026-12-28', scheduledIso);
    await waitFor(() => {
      expect(screen.getByText('Future Imgur Post')).toBeInTheDocument();
      expect(screen.getByText(expectedFormattedTime)).toBeInTheDocument();
    });
  });

  it('surfaces real backend errors instead of mock success when API requests fail', async () => {
    axios.get.mockRejectedValueOnce({
      response: { status: 401, data: { error: 'Authentication required' } },
    });
    axios.post.mockRejectedValueOnce({
      response: { status: 400, data: { message: 'Scheduled time must be in the future' } },
    });

    renderImgurPoster({ darkMode: true });

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Authentication required');
    });

    fireEvent.click(screen.getByRole('button', { name: /Schedule Post/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Authentication required');

    fireEvent.change(screen.getByLabelText(/Title/i), {
      target: { value: 'Test Error Surface' },
    });
    const imageFile = new File(['png-content'], 'err.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText(/Image/i), {
      target: { files: [imageFile] },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Schedule Post' }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Scheduled time must be in the future');
    });
    expect(toast.success).not.toHaveBeenCalled();
    expect(window.localStorage.getItem('mock_scheduled_posts')).toBeNull();
  });
});
