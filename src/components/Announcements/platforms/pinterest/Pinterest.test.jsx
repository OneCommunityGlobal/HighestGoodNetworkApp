import React from 'react';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import Pinterest from './index';
import { savePinToBackend, fetchSavedPins, publishSavedPin } from './PinterestHelpers';
vi.mock('react-redux', () => ({
  useSelector: selector =>
    selector({ theme: { darkMode: false }, auth: { user: { role: 'Owner' } } }),
}));
vi.mock('axios', () => ({
  default: { post: vi.fn(), get: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
beforeEach(() => {
  vi.resetAllMocks();
  axios.get.mockResolvedValue({ data: [] });
});
it('publishes the composed fields through the configured API', async () => {
  render(<Pinterest />);
  for (const [label, value] of Object.entries({
    'Board *': 'Garden',
    'Title *': 'Flowers',
    'Image URL *': 'https://example.org/image.jpg',
    'Destination URL': 'https://example.org',
    'Tag / Keyword': 'Spring',
    'Alt Text': 'Rose',
    Description: 'Bloom',
  })) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(screen.getByText('Publish now'));
  await waitFor(() =>
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/social/pinterest/createPin'),
      expect.objectContaining({
        title: 'Flowers',
        boardName: 'Garden',
        destinationLink: 'https://example.org',
        pinTag: 'Spring',
        altCaption: 'Rose',
        description: 'Bloom',
        mediaItems: { url: 'https://example.org/image.jpg' },
      }),
    ),
  );
});
it('round trips local time and edits the original entry', async () => {
  const scheduledTime = new Date(2099, 5, 10, 14, 30).toISOString();
  axios.get.mockResolvedValue({
    data: [
      {
        _id: 'abc',
        scheduledTime,
        boardName: 'Garden',
        pinTag: 'Spring',
        postData: JSON.stringify({
          title: 'Flowers',
          description: 'Bloom Spring',
          media_source: { url: 'https://example.org/image.jpg' },
        }),
      },
    ],
  });
  const [pin] = await fetchSavedPins();
  expect(pin).toMatchObject({
    scheduledTime: '14:30',
    scheduledDate: '2099-06-10',
    pinDescription: 'Bloom',
  });
  savePinToBackend(pin);
  expect(axios.put).toHaveBeenCalledWith(
    expect.stringContaining('/schedule/abc'),
    expect.objectContaining({ scheduledTime, boardName: 'Garden' }),
  );
  expect(axios.post).not.toHaveBeenCalled();
});
it('rejects past dates before making a request', () => {
  expect(() => savePinToBackend({ scheduledDate: '2000-01-01', scheduledTime: '12:00' })).toThrow(
    /future/,
  );
  expect(axios.post).not.toHaveBeenCalled();
});
it('publishes a saved entry by id', () => {
  publishSavedPin('abc');
  expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/schedule/abc/publish'));
});

it('saves updated posting guidance for the Owner', async () => {
  axios.put.mockResolvedValueOnce({ data: { text: 'Choose a relevant board.' } });
  render(<Pinterest />);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit guidance' }));
  fireEvent.change(screen.getByLabelText('Posting guidance'), {
    target: { value: 'Choose a relevant board.' },
  });
  fireEvent.click(screen.getByText('Save guidance'));
  expect(await screen.findByText('Choose a relevant board.')).toBeTruthy();
  expect(axios.put).toHaveBeenCalledWith(expect.stringContaining('/guidance'), {
    text: 'Choose a relevant board.',
  });
});
it('restores an uploaded image and schedules it six calendar months ahead', async () => {
  const now = new Date(2027, 0, 15, 12);
  const later = new Date(2027, 6, 15, 12);
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now.getTime());
  try {
    axios.get.mockResolvedValueOnce({
      data: [
        {
          _id: 'photo',
          scheduledTime: later.toISOString(),
          postData: JSON.stringify({
            title: 'Photo',
            media_source: { source_type: 'image_base64', content_type: 'image/png', data: 'YWJj' },
          }),
        },
      ],
    });
    const [pin] = await fetchSavedPins();
    savePinToBackend(pin);
    expect(axios.put).toHaveBeenCalledWith(
      expect.stringContaining('/schedule/photo'),
      expect.objectContaining({
        scheduledTime: later.toISOString(),
        imgType: 'FILE',
        mediaItems: 'data:image/png;base64,YWJj',
      }),
    );
  } finally {
    clock.mockRestore();
  }
});
it('shows a persistent alert for failed scheduled pins', async () => {
  axios.get.mockImplementation(async url => ({
    data: url.endsWith('/failures') ? [{ _id: 'abc' }] : { text: 'Tips' },
  }));
  render(<Pinterest />);
  expect(await screen.findByText(/Review failed pins/)).toBeTruthy();
});

function mockQueue() {
  const row = {
    _id: 'q1',
    boardName: 'Garden',
    scheduledTime: '2099-06-10T12:00:00.000Z',
    postData: JSON.stringify({
      title: 'Seedlings',
      description: 'Growing herbs',
      media_source: { url: 'https://example.org/photo.jpg' },
    }),
  };
  axios.get.mockImplementation(async url => ({ data: url.endsWith('/schedule') ? [row] : [] }));
}
it('loads, edits and reschedules the same pin from the queue', async () => {
  mockQueue();
  render(<Pinterest />);
  fireEvent.click(screen.getByRole('button', { name: /Pin Queue/ }));
  fireEvent.click(await screen.findByText('Edit'));
  expect(screen.getByLabelText('Title *').value).toBe('Seedlings');
  fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'New herbs' } });
  fireEvent.click(screen.getByText('Schedule this pin'));
  fireEvent.change(screen.getByLabelText(/Publish date/), { target: { value: '2099-07-11' } });
  fireEvent.change(screen.getByLabelText(/Publish time/), { target: { value: '16:30' } });
  fireEvent.click(screen.getByText('Save to queue'));
  await waitFor(() =>
    expect(axios.put).toHaveBeenCalledWith(
      expect.stringContaining('/schedule/q1'),
      expect.objectContaining({
        title: 'New herbs',
        scheduledTime: new Date(2099, 6, 11, 16, 30).toISOString(),
      }),
    ),
  );
  expect(axios.post).not.toHaveBeenCalled();
});
it.each([
  ['Remove', 'delete', '/schedule/q1'],
  ['Publish now', 'post', '/schedule/q1/publish'],
])('handles %s on a queued pin', async (label, method, path) => {
  mockQueue();
  render(<Pinterest />);
  fireEvent.click(screen.getByRole('button', { name: /Pin Queue/ }));
  fireEvent.click(await screen.findByText(label));
  await waitFor(() => expect(axios[method]).toHaveBeenCalledWith(expect.stringContaining(path)));
  expect(await screen.findByText(/No scheduled pins yet/)).toBeTruthy();
});
it('suggests tags, clears the selection and resets the composer', async () => {
  render(<Pinterest />);
  await screen.findByText('Edit guidance');
  fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'Garden ideas' } });
  fireEvent.click(screen.getByText('Suggest tags'));
  fireEvent.click(screen.getByText(/Plants/));
  expect(screen.getByLabelText('Tag / Keyword').value).toContain('Plants');
  fireEvent.click(screen.getByText('Clear tag'));
  expect(screen.getByLabelText('Tag / Keyword').value).toBe('');
  fireEvent.click(screen.getByText('Clear fields'));
  expect(screen.getByLabelText('Title *').value).toBe('');
});
it('rejects unsupported uploads and lets a publisher remove an image preview', async () => {
  render(<Pinterest />);
  const input = screen.getByLabelText(/Upload image/);
  fireEvent.change(input, {
    target: { files: [new File(['text'], 'a.txt', { type: 'text/plain' })] },
  });
  expect(screen.queryByAltText('Uploaded pin preview')).toBeNull();
  fireEvent.change(input, {
    target: { files: [new File(['sample'], 'a.png', { type: 'image/png' })] },
  });
  expect(await screen.findByAltText('Uploaded pin preview')).toBeTruthy();
  fireEvent.click(screen.getByText('Remove image'));
  expect(screen.queryByAltText('Uploaded pin preview')).toBeNull();
});
it('discards unsaved guidance changes', async () => {
  render(<Pinterest />);
  fireEvent.click(await screen.findByText('Edit guidance'));
  fireEvent.change(screen.getByLabelText('Posting guidance'), { target: { value: 'Unsaved' } });
  fireEvent.click(screen.getByText('Cancel'));
  expect(screen.queryByText('Unsaved')).toBeNull();
  expect(axios.put).not.toHaveBeenCalled();
});

it('keeps the last successful queue and timestamp when a manual refresh fails', async () => {
  mockQueue();
  render(<Pinterest />);
  fireEvent.click(screen.getByRole('button', { name: /Pin Queue/ }));
  const stamp = (await screen.findByText(/Last refreshed at/)).textContent;
  axios.get.mockRejectedValueOnce(new Error('offline'));
  fireEvent.click(screen.getByText('Refresh Queue'));
  expect(await screen.findByText(/Could not refresh the queue/)).toBeTruthy();
  expect(screen.getByText(stamp)).toBeTruthy();
  expect(screen.getByText('Seedlings')).toBeTruthy();
  axios.get.mockResolvedValueOnce({ data: [] });
  fireEvent.click(screen.getByText('Refresh Queue'));
  expect(await screen.findByText(/No scheduled pins yet/)).toBeTruthy();
  expect(screen.queryByText(/Could not refresh the queue/)).toBeNull();
});
it('refreshes the visible queue after one minute without losing the unsaved draft', async () => {
  mockQueue();
  render(<Pinterest />);
  fireEvent.change(screen.getByLabelText('Board *'), { target: { value: 'Garden' } });
  fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'Draft herbs' } });
  fireEvent.change(screen.getByLabelText('Image URL *'), {
    target: { value: 'https://example.org/pin.jpg' },
  });
  vi.useFakeTimers();
  try {
    fireEvent.click(screen.getByText('Schedule this pin'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText('Seedlings')).toBeTruthy();
    axios.get.mockResolvedValueOnce({ data: [] });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60000);
    });
    expect(screen.queryByText('Seedlings')).toBeNull();
    expect(screen.getByLabelText('Queued draft').value).toContain('Draft herbs');
  } finally {
    vi.useRealTimers();
  }
});
