import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BlueskyPostDetails from '../BlueskyPostDetails';

const BASE = 'http://localhost:4500/api/bluesky';
const HANDLE = 'example.bsky.social';
const URI = 'at://did:plc:example/app.bsky.feed.post/abc';

const fetchMock = vi.fn();

const response = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

const reply = (body, status) => fetchMock.mockResolvedValueOnce(response(body, status));

const session = {
  success: true,
  isConnected: true,
  handle: HANDLE,
};

const post = (overrides = {}) => ({
  cid: 'cid-1',
  uri: URI,
  text: 'Example post',
  createdAt: new Date().toISOString(),
  likeCount: 4,
  repostCount: 2,
  ...overrides,
});

const mount = (darkMode = false) =>
  render(
    <Provider store={createStore(() => ({ theme: { darkMode } }))}>
      <BlueskyPostDetails />
    </Provider>,
  );

const click = name => fireEvent.click(screen.getByRole('button', { name }));

const change = (placeholder, value) =>
  fireEvent.change(screen.getByPlaceholderText(placeholder), {
    target: { value },
  });

const compose = value => change("What's on your mind?", value);

const upload = file =>
  fireEvent.change(screen.getByLabelText('Upload an image from your device'), {
    target: { files: file ? [file] : [] },
  });

const submit = () => click('Post to Bluesky');

const alert = async message => expect(await screen.findByText(message)).toBeInTheDocument();

const disconnected = async () => {
  reply({ success: true, isConnected: false });
  mount();

  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

  expect(await screen.findByRole('button', { name: 'Connect to Bluesky' })).toBeInTheDocument();
};

const connected = async (posts = [], darkMode = false) => {
  reply(session);
  reply({ success: true, posts });

  const view = mount(darkMode);

  await alert(posts.length ? 'Posts loaded!' : 'No posts found');

  return view;
};

const credentials = () => {
  change('username.bsky.social', HANDLE);
  change('xxxx-xxxx-xxxx-xxxx', 'test-password');
};

const confirm = async () => {
  click('Delete');

  const dialog = await screen.findByRole('dialog');

  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  localStorage.setItem('token', 'test-token');
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('BlueskyPostDetails', () => {
  it('renders the disconnected form and validates missing credentials', async () => {
    await disconnected();

    expect(screen.getByPlaceholderText('username.bsky.social')).toHaveValue('');

    expect(screen.getByPlaceholderText('xxxx-xxxx-xxxx-xxxx')).toHaveAttribute('type', 'password');

    expect(
      screen.getByRole('link', {
        name: /create an app password/i,
      }),
    ).toHaveAttribute('href', 'https://bsky.app/settings/app-passwords');

    click('Connect to Bluesky');

    await alert('Handle and password are required');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert')).toHaveClass('alert-danger');

    click('Close alert');

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('connects with credentials and loads posts', async () => {
    await disconnected();

    credentials();

    reply({
      success: true,
      did: 'did:plc:example',
    });

    reply({
      success: true,
      posts: [post()],
    });

    click('Connect to Bluesky');

    await alert('Example post');

    expect(screen.getByText(`@${HANDLE}`)).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(`${BASE}/connect`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer test-token',
      },
      body: JSON.stringify({
        handle: HANDLE,
        password: 'test-password',
      }),
    });
  });

  it.each([
    [{ success: false }, 200, 'Failed to connect'],
    [{ success: false, error: 'Invalid credentials' }, 403, 'Invalid credentials'],
    [{}, 500, 'HTTP error! status: 500'],
    [{ success: false, error: 'Connection rejected' }, 200, 'Connection rejected'],
  ])('handles connection failure %#', async (body, status, message) => {
    await disconnected();

    credentials();

    reply(body, status);

    click('Connect to Bluesky');

    await alert(message);

    expect(screen.getByRole('button', { name: 'Connect to Bluesky' })).toBeInTheDocument();
  });

  it.each([
    [new Error('Network unavailable'), 'Network unavailable'],
    ['failure', 'Unable to verify the current Bluesky session.'],
  ])('handles session verification failure %#', async (error, message) => {
    fetchMock.mockRejectedValueOnce(error);

    mount();

    await alert(message);
  });

  it('checks session periodically and handles expiration', async () => {
    vi.useFakeTimers();

    reply(session);
    reply({
      success: true,
      posts: [post()],
    });

    const view = mount();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(screen.getByText('Example post')).toBeInTheDocument();

    reply({
      success: false,
      isConnected: false,
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300000);
    });

    expect(screen.getByText('Session expired. Please reconnect.')).toBeInTheDocument();

    expect(screen.queryByText('Example post')).not.toBeInTheDocument();

    view.unmount();

    const count = fetchMock.mock.calls.length;

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300000);
    });

    expect(fetchMock).toHaveBeenCalledTimes(count);
  });

  it('disconnects and resets the form', async () => {
    await connected();

    compose('Unsaved text');

    reply({ success: true });

    click('Disconnect');

    await alert('Disconnected from Bluesky');

    expect(screen.getByPlaceholderText('username.bsky.social')).toHaveValue('');

    expect(screen.getByPlaceholderText('xxxx-xxxx-xxxx-xxxx')).toHaveValue('');

    expect(fetchMock).toHaveBeenCalledWith(`${BASE}/disconnect`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: 'Bearer test-token',
      },
    });
  });

  it('keeps the session when disconnect fails', async () => {
    await connected();

    reply({}, 500);

    click('Disconnect');

    await alert('HTTP error! status: 500');

    expect(screen.getByRole('button', { name: 'Disconnect' })).toBeInTheDocument();
  });

  it('validates character count and whitespace', async () => {
    await connected();

    const button = screen.getByRole('button', {
      name: 'Post to Bluesky',
    });

    expect(button).toBeDisabled();

    expect(screen.getByText('300 remaining')).toBeInTheDocument();

    compose('   ');

    expect(button).toBeDisabled();

    compose('a'.repeat(280));

    expect(screen.getByText('20 remaining')).toBeInTheDocument();

    expect(button).toBeEnabled();

    compose('a'.repeat(300));

    expect(screen.getByText('0 remaining')).toBeInTheDocument();

    expect(button).toBeEnabled();

    compose('a'.repeat(301));

    expect(screen.getByText('1 over limit')).toBeInTheDocument();

    expect(button).toBeDisabled();
  });

  it.each([
    ['text/plain', 10, 'Only image files are allowed'],
    ['image/png', 1000001, 'Image size must be less than 1MB'],
    ['image/gif', 5000001, 'GIF size must be less than 5MB'],
  ])('rejects invalid upload %#', async (type, size, message) => {
    await connected();

    upload(
      new File([new Uint8Array(size)], 'upload', {
        type,
      }),
    );

    await alert(message);

    expect(screen.queryByAltText('Preview')).not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Post to Bluesky' })).toBeDisabled();
  });

  it('previews and removes an image in dark mode', async () => {
    await connected([], true);

    upload();

    upload(
      new File(['image'], 'photo.png', {
        type: 'image/png',
      }),
    );

    expect(await screen.findByAltText('Preview')).toHaveAttribute(
      'src',
      expect.stringContaining('data:image/png'),
    );

    expect(screen.getByRole('button', { name: 'Post to Bluesky' })).toBeEnabled();

    click('Remove image');

    expect(screen.queryByAltText('Preview')).not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Post to Bluesky' })).toBeDisabled();
  });

  it('handles drag events and accepts a dropped GIF', async () => {
    await connected();

    const zone = screen.getByText('Drag and drop an image here, or');

    fireEvent.dragEnter(zone);
    fireEvent.dragOver(zone);
    fireEvent.dragLeave(zone);

    fireEvent.drop(zone, {
      dataTransfer: {
        files: [],
      },
    });

    fireEvent.dragEnter(zone);

    fireEvent.drop(zone, {
      dataTransfer: {
        files: [
          new File(['gif'], 'a.gif', {
            type: 'image/gif',
          }),
        ],
      },
    });

    expect(await screen.findByAltText('Preview')).toHaveAttribute(
      'src',
      expect.stringContaining('data:image/gif'),
    );
  });

  it('handles an image preview failure', async () => {
    await connected();

    vi.spyOn(FileReader.prototype, 'readAsDataURL').mockImplementation(function fail() {
      this.onloadend();
    });

    upload(
      new File(['image'], 'a.png', {
        type: 'image/png',
      }),
    );

    await alert('Unable to preview the selected image.');

    expect(screen.getByRole('button', { name: 'Post to Bluesky' })).toBeDisabled();
  });

  it.each([
    [true, false],
    [false, true],
    [true, true],
  ])('creates a post (text=%s, image=%s)', async (hasText, hasImage) => {
    await connected();

    if (hasText) {
      compose('  New post  ');
    }

    if (hasImage) {
      upload(
        new File(['image'], 'a.png', {
          type: 'image/png',
        }),
      );

      await screen.findByAltText('Preview');
    }

    reply({ success: true });

    reply({
      success: true,
      posts: [post({ text: 'Published post' })],
    });

    submit();

    await alert('Published post');

    const request = fetchMock.mock.calls.find(
      ([url, options]) => url === `${BASE}/post` && options.method === 'POST',
    )[1];

    expect(request.credentials).toBe('include');
    expect(request.body).toBeInstanceOf(FormData);

    expect(request.body.get('text')).toBe(hasText ? 'New post' : '');

    expect(request.body.has('image')).toBe(hasImage);

    if (hasImage) {
      expect(request.body.get('image').name).toBe('a.png');
    }

    expect(screen.getByPlaceholderText("What's on your mind?")).toHaveValue('');

    expect(screen.queryByAltText('Preview')).not.toBeInTheDocument();
  });

  it.each([
    [undefined, 'Failed to create post'],
    ['Unauthorized', 'Session expired. Please reconnect.'],
    ['Posting failed', 'Posting failed'],
  ])('handles post creation failure %#', async (error, message) => {
    await connected();

    compose('New post');

    reply({
      success: false,
      error,
    });

    submit();

    await alert(message);

    if (error === 'Unauthorized') {
      expect(
        screen.getByRole('button', {
          name: 'Connect to Bluesky',
        }),
      ).toBeInTheDocument();
    } else {
      expect(screen.getByPlaceholderText("What's on your mind?")).toHaveValue('New post');
    }
  });

  it('shows loading state and refreshes posts', async () => {
    await connected();

    expect(screen.getByText('No posts yet. Create your first post!')).toBeInTheDocument();

    let resolve;

    fetchMock.mockImplementationOnce(
      () =>
        new Promise(done => {
          resolve = done;
        }),
    );

    click(/refresh/i);

    expect(screen.getByRole('button', { name: /refreshing/i })).toBeDisabled();

    expect(screen.getByText('Loading posts…')).toBeInTheDocument();

    await act(async () => {
      resolve(
        response({
          success: true,
          posts: [post()],
        }),
      );
    });

    expect(screen.getByText('Example post')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: /refresh/i })).toBeEnabled();
  });

  it.each([
    [{ success: false }, 200, 'Failed to load posts'],
    [{ success: false, error: 'Unavailable' }, 200, 'Unavailable'],
    [{}, 500, 'HTTP error! status: 500'],
    [{}, 401, 'Session expired. Please reconnect.'],
  ])('handles loading failure %#', async (body, status, message) => {
    reply(session);
    reply(body, status);

    mount();

    await alert(message);
  });

  it('renders relative dates and older dates with engagement counts', async () => {
    const now = new Date(2026, 11, 24, 12);

    vi.useFakeTimers({
      toFake: ['Date'],
    });

    vi.setSystemTime(now);

    const dates = [
      now,
      new Date(+now - 5 * 60000),
      new Date(+now - 2 * 3600000),
      new Date(+now - 3 * 86400000),
      new Date(2026, 10, 10),
      new Date(2025, 10, 10),
    ];

    await connected(
      dates.map((date, i) =>
        post({
          cid: `cid-${i}`,
          createdAt: date.toISOString(),
          likeCount: i ? undefined : 4,
          repostCount: i ? undefined : 2,
        }),
      ),
    );

    ['Just now', '5m ago', '2h ago', '3d ago', 'Nov 10', 'Nov 10, 2025'].forEach(text => {
      expect(screen.getByText(text)).toBeInTheDocument();
    });

    expect(screen.getAllByLabelText('likes')).toHaveLength(6);
    expect(screen.getAllByLabelText('reposts')).toHaveLength(6);
  });

  it('renders media and opens images and GIFs', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);

    const media = [
      {
        type: 'image',
        url: 'https://example.com/full.png',
        thumb: 'https://example.com/thumb.png',
        alt: 'Landscape',
      },
      {
        type: 'image',
        url: 'https://example.com/other.png',
        thumb: 'https://example.com/other-thumb.png',
      },
      {
        type: 'video',
        url: 'https://example.com/video.mp4',
        title: 'Video title',
      },
      {
        type: 'gif',
        url: 'https://example.com/a.gif',
        thumb: 'https://example.com/a.png',
        title: 'Animation',
      },
      {
        type: 'gif',
        url: 'https://example.com/b.gif',
      },
      {
        type: 'unknown',
        url: 'https://example.com/unknown',
      },
    ];

    await connected([post({ media })]);

    expect(screen.getByAltText('Landscape')).toHaveAttribute('src', media[0].thumb);

    expect(screen.getByAltText('Post image')).toBeInTheDocument();

    expect(screen.getByText('Video title')).toBeInTheDocument();

    click('View full size Landscape');

    expect(open).toHaveBeenCalledWith(media[0].url, '_blank', 'noopener,noreferrer');

    click('View full Animation');

    expect(screen.getByAltText('Animation')).toHaveAttribute('src', media[3].url);

    expect(screen.getByAltText('GIF')).toHaveAttribute('src', media[4].url);
  });

  it('opens a valid post URL', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);

    await connected([post()]);

    click(/view/i);

    expect(open).toHaveBeenCalledWith(
      'https://bsky.app/profile/did:plc:example/post/abc',
      '_blank',
      'noopener,noreferrer',
    );
  });

  it.each([
    [null, 'Invalid URI'],
    ['https://example.com', 'Invalid URI'],
    ['at://example/post/abc', 'Invalid Bluesky post identifier'],
  ])('rejects invalid post URI %#', async (uri, message) => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);

    await connected([post({ uri })]);

    click(/view/i);

    await alert(message);

    expect(open).not.toHaveBeenCalled();
  });

  it('cancels deletion without sending a request', async () => {
    await connected([post()]);

    click('Delete');

    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByText(/cannot be undone/i)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    expect(screen.getByText('Example post')).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('deletes only the selected post and disables deletion while pending', async () => {
    await connected([
      post(),
      post({
        cid: 'cid-2',
        uri: `${URI}2`,
        text: 'Other post',
      }),
    ]);

    let resolve;

    fetchMock.mockImplementationOnce(
      () =>
        new Promise(done => {
          resolve = done;
        }),
    );

    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);

    const dialog = await screen.findByRole('dialog');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(screen.getAllByRole('button', { name: 'Deleting…' })[0]).toBeDisabled();

    await act(async () => {
      resolve(response({ success: true }));
    });

    await alert('Post deleted successfully!');

    expect(screen.queryByText('Example post')).not.toBeInTheDocument();

    expect(screen.getByText('Other post')).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(`${BASE}/post/${encodeURIComponent(URI)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: {
        Authorization: 'Bearer test-token',
      },
    });
  });

  it.each([
    [{ success: false }, 200, 'Failed to delete post'],
    [{ success: false, error: 'Deletion rejected' }, 200, 'Deletion rejected'],
    [{}, 500, 'HTTP error! status: 500'],
    [{ error: 'Unauthorized' }, 401, 'Session expired. Please reconnect.'],
  ])('handles deletion failure %#', async (body, status, message) => {
    await connected([post()]);

    reply(body, status);

    await confirm();

    await alert(message);

    if (status === 401) {
      expect(
        screen.getByRole('button', {
          name: 'Connect to Bluesky',
        }),
      ).toBeInTheDocument();
    } else {
      expect(screen.getByText('Example post')).toBeInTheDocument();

      await waitFor(() => expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled());
    }
  });
});
