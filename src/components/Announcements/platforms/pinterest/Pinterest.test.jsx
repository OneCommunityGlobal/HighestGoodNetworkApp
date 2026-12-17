import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import Pinterest from './index';
import { savePinToBackend, fetchSavedPins, publishSavedPin } from './PinterestHelpers';
vi.mock('react-redux', () => ({
  useSelector: selector =>
    selector({ theme: { darkMode: false }, auth: { user: { role: 'Owner' } } }),
}));
vi.mock('axios', () => ({ default: { post: vi.fn(), get: vi.fn(), put: vi.fn() } }));
beforeEach(() => {
  vi.clearAllMocks();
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
