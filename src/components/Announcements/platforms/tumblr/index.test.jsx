import React from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import nodeCrypto from 'node:crypto';
import { render, screen, waitFor, within, act, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'react-toastify';
import httpService from '~/services/httpService';
import { buildNpfPost } from './TumblrHelpers';
import TumblrComposer from './index';

vi.mock('~/services/httpService', () => ({
  __esModule: true,
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

vi.mock('react-toastify', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('react-redux', () => ({
  useSelector: selector => selector({ theme: { darkMode: false } }),
}));

// Identity CSS module: styles['foo'] === 'foo'
vi.mock('./Tumblr.module.css', () => ({
  __esModule: true,
  default: new Proxy({}, { get: (_, key) => key }),
}));

vi.mock('./TumblrHelpers', () => ({
  buildNpfPost: vi.fn(() => ({ npf: true })),
  isValidUrl: url => /^https?:\/\/\S+/.test(url),
}));

// jsdom may not ship crypto.randomUUID
if (!globalThis.crypto) globalThis.crypto = {};
if (!globalThis.crypto.randomUUID) {
  globalThis.crypto.randomUUID = () => nodeCrypto.randomUUID();
}

/* ── user-event v12 adapter ──
 * v12 has no setup() and its key names are
 * lowercase ({enter}, {backspace}). `type()` is synchronous unless `delay` is set;
 * awaiting it is harmless. The tests below use this tiny v14-style surface so they
 * read the same either way.
 */
const normalizeKeys = text =>
  text.replace(/\{Enter\}/g, '{enter}').replace(/\{Backspace\}/g, '{backspace}');

const setupUser = () => ({
  click: el => userEvent.click(el),
  clear: el => userEvent.clear(el),
  selectOptions: (el, values) => userEvent.selectOptions(el, values),
  type: (el, text, opts) => userEvent.type(el, normalizeKeys(text), opts),
  // v12's own paste() differs between 12.x releases, so fire the event directly.
  paste: (el, text) => fireEvent.paste(el, { clipboardData: { getData: () => text } }),
});

/* ── test helpers ── */

const BLOGS = [
  { name: 'blog1', title: 'Blog One' },
  { name: 'blog2', title: 'Blog Two' },
];

const ok = data => () => ({ data });

// Mimics an axios error as httpService would throw it
const fail = (status, error, code) => () => {
  throw Object.assign(new Error(error || `status ${status}`), {
    response: { status, data: { error, code } },
  });
};

const networkError = message => () => {
  throw new Error(message); // no err.response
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

// Route table: longest matching path prefix wins, so query strings and ids are fine.
let routes;
const route = (method, path, handler) => {
  routes[method][path] = handler;
};
const dispatch = method => async (path, ...rest) => {
  const key = Object.keys(routes[method])
    .filter(k => path.startsWith(k))
    .sort((a, b) => b.length - a.length)[0];
  if (!key) throw new Error(`Unmocked ${method.toUpperCase()} ${path}`);
  return routes[method][key](path, ...rest);
};

const callsTo = (method, path) =>
  httpService[method].mock.calls.filter(([p]) => p.startsWith(path));

const expectToast = async (type, message) =>
  expect(toast[await type]).toHaveBeenCalledWith(message, { toastId: message });

const connectedStatus = ok({ connected: true, blogs: BLOGS });

async function mountConnected() {
  route('get', '/api/tumblr/status', connectedStatus);
  const user = setupUser();
  render(<TumblrComposer />);
  await screen.findByLabelText('Post to');
  return user;
}

async function mountDisconnected() {
  route('get', '/api/tumblr/status', ok({ connected: false }));
  const user = setupUser();
  render(<TumblrComposer />);
  await screen.findByRole('button', { name: 'Connect Tumblr' });
  return user;
}

const postNowButton = () => screen.getByRole('button', { name: /Post Now|Posting/ });
const scheduleButton = () => screen.getByRole('button', { name: /^Schedule$|Scheduling/ });

beforeEach(() => {
  routes = { get: {}, post: {}, delete: {} };
  httpService.get.mockImplementation(dispatch('get'));
  httpService.post.mockImplementation(dispatch('post'));
  httpService.delete.mockImplementation(dispatch('delete'));
  window.history.replaceState({}, '', '/');
});

afterEach(() => {
  vi.clearAllMocks();
});

/* ══════════════════════════════ connection ══════════════════════════════ */

describe('connection state', () => {
  test('shows a loading message while the status request is pending', async () => {
    const d = deferred();
    route('get', '/api/tumblr/status', () => d.promise);
    render(<TumblrComposer />);

    expect(screen.getByText('Checking Tumblr connection…')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Connect Tumblr' })).not.toBeInTheDocument();

    await act(async () => d.resolve({ data: { connected: false } }));
    expect(await screen.findByRole('button', { name: 'Connect Tumblr' })).toBeInTheDocument();
  });

  test('disconnected: offers Connect and blocks posting with an explanation', async () => {
    await mountDisconnected();

    expect(
      screen.getByText('Connect your Tumblr account to post or schedule.'),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Post to')).not.toBeInTheDocument();
    expect(postNowButton()).toBeDisabled();
    expect(postNowButton()).toHaveAttribute('title', 'Connect Tumblr first');
  });

  test('connected: lists blogs, selects the first, offers Disconnect', async () => {
    await mountConnected();

    const select = screen.getByLabelText('Post to');
    expect(
      within(select)
        .getAllByRole('option')
        .map(o => o.value),
    ).toEqual(['blog1', 'blog2']);
    expect(select).toHaveValue('blog1');
    expect(screen.getByRole('button', { name: 'Disconnect' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Connect Tumblr' })).not.toBeInTheDocument();
  });

  test('connected with no blogs still renders without crashing', async () => {
    route('get', '/api/tumblr/status', ok({ connected: true }));
    render(<TumblrComposer />);

    const select = await screen.findByLabelText('Post to');
    expect(within(select).queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Disconnect' })).toBeInTheDocument();
    expect(postNowButton()).toBeDisabled(); // no blog selected → cannot post
  });

  test('a failed status check falls back to disconnected and says why', async () => {
    route('get', '/api/tumblr/status', fail(500, 'Server exploded'));
    render(<TumblrComposer />);

    expect(await screen.findByRole('button', { name: 'Connect Tumblr' })).toBeInTheDocument();
    expectToast('error', "Couldn't check your Tumblr connection. Server exploded");
  });

  test('status requests suppress the global error toast', async () => {
    await mountDisconnected();
    expect(httpService.get).toHaveBeenCalledWith(
      '/api/tumblr/status',
      expect.objectContaining({ skipGlobalErrorToast: true }),
    );
  });

  describe('Connect button', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    const stubLocation = () =>
      vi.stubGlobal('location', { href: 'http://localhost/', search: '', pathname: '/' });

    test('requests the authorize URL with credentials, then redirects', async () => {
      stubLocation();
      route(
        'get',
        '/api/auth/tumblr/start',
        ok({ url: 'https://www.tumblr.com/oauth/authorize?x=1' }),
      );
      const user = await mountDisconnected();

      await user.click(screen.getByRole('button', { name: 'Connect Tumblr' }));

      await waitFor(() =>
        expect(window.location.href).toBe('https://www.tumblr.com/oauth/authorize?x=1'),
      );
      expect(httpService.get).toHaveBeenCalledWith(
        '/api/auth/tumblr/start',
        expect.objectContaining({ withCredentials: true, skipGlobalErrorToast: true }),
      );
    });

    test('does not redirect and shows an error when the start request fails', async () => {
      stubLocation();
      route('get', '/api/auth/tumblr/start', fail(500, 'OAuth not configured'));
      const user = await mountDisconnected();

      await user.click(screen.getByRole('button', { name: 'Connect Tumblr' }));

      await waitFor(() =>
        expectToast('error', "Couldn't start Tumblr connection. OAuth not configured"),
      );
      expect(window.location.href).toBe('http://localhost/');
    });
  });

  describe('Disconnect button', () => {
    test('disconnects, switches to the Connect state and confirms', async () => {
      route('post', '/api/tumblr/disconnect', ok({}));
      const user = await mountConnected();

      await user.click(screen.getByRole('button', { name: 'Disconnect' }));

      expect(await screen.findByRole('button', { name: 'Connect Tumblr' })).toBeInTheDocument();
      expect(screen.queryByLabelText('Post to')).not.toBeInTheDocument();
      expectToast('success', 'Tumblr disconnected.');
    });

    test('stays connected and reports the error when it fails', async () => {
      route('post', '/api/tumblr/disconnect', fail(500, 'Tumblr is down'));
      const user = await mountConnected();

      await user.click(screen.getByRole('button', { name: 'Disconnect' }));

      await waitFor(() => expectToast('error', "Couldn't disconnect. Tumblr is down"));
      expect(screen.getByLabelText('Post to')).toBeInTheDocument();
    });
  });

  describe('returning from the OAuth redirect (?tumblr=…)', () => {
    test.each([
      ['connected', 'success', 'Tumblr connected.'],
      ['denied', 'error', 'Tumblr access was denied.'],
      ['error', 'error', 'Tumblr connection failed. Check server logs.'],
    ])('?tumblr=%s toasts, cleans the URL and re-checks status', async (param, type, message) => {
      window.history.pushState({}, '', `/settings?tumblr=${param}`);
      const replaceSpy = vi.spyOn(window.history, 'replaceState');
      route('get', '/api/tumblr/status', connectedStatus);

      render(<TumblrComposer />);

      await waitFor(() => expectToast(type, message));
      expect(replaceSpy).toHaveBeenCalledWith({}, '', '/settings');
      expect(window.location.search).toBe('');
      // status is (re)loaded, so the connected UI appears
      expect(await screen.findByLabelText('Post to')).toBeInTheDocument();
      replaceSpy.mockRestore();
    });

    test('an unknown ?tumblr value shows no toast but still cleans the URL', async () => {
      window.history.pushState({}, '', '/settings?tumblr=weird');
      route('get', '/api/tumblr/status', connectedStatus);
      render(<TumblrComposer />);

      await waitFor(() => expect(window.location.search).toBe(''));
      await screen.findByLabelText('Post to');
      expect(toast.success).not.toHaveBeenCalled();
      expect(toast.error).not.toHaveBeenCalled();
    });
  });
});

/* ═══════════════════════════════ posting ═══════════════════════════════ */

describe('posting', () => {
  test('Post Now and Schedule are disabled until there is content', async () => {
    const user = await mountConnected();

    expect(postNowButton()).toBeDisabled();
    expect(postNowButton()).toHaveAttribute('title', 'Add some content first');

    await user.type(screen.getByLabelText('Post body'), 'hi');
    expect(postNowButton()).toBeEnabled();

    await user.clear(screen.getByLabelText('Post body'));
    await user.type(screen.getByLabelText('Post body'), '   ');
    expect(postNowButton()).toBeDisabled(); // whitespace is not content
  });

  test('posts to the selected blog with the built NPF payload, then resets the form', async () => {
    route('post', '/api/tumblr/post', ok({}));
    buildNpfPost.mockReturnValueOnce({ npf: 'payload' });
    const user = await mountConnected();

    await user.selectOptions(screen.getByLabelText('Post to'), 'blog2');
    await user.type(screen.getByLabelText('Title'), 'My title');
    await user.type(screen.getByLabelText('Post body'), 'Hello world');
    await user.selectOptions(screen.getByLabelText('Visibility'), 'private');
    await user.type(screen.getByLabelText('Tags'), 'cats{Enter}dogs{Enter}');
    await user.click(postNowButton());

    await waitFor(() => expectToast('success', 'Posted to blog2.'));

    expect(buildNpfPost).toHaveBeenCalledWith({
      title: 'My title',
      blocks: [expect.objectContaining({ type: 'text', text: 'Hello world' })],
      tags: 'cats,dogs',
      visibility: 'private',
    });
    expect(httpService.post).toHaveBeenCalledWith(
      '/api/tumblr/post',
      { blog: 'blog2', post: { npf: 'payload' } },
      expect.objectContaining({ skipGlobalErrorToast: true }),
    );

    // form reset after success
    expect(screen.getByLabelText('Title')).toHaveValue('');
    expect(screen.getByLabelText('Post body')).toHaveValue('');
    expect(screen.queryByLabelText('Remove tag cats')).not.toBeInTheDocument();
    expect(postNowButton()).toBeDisabled();
  });

  test('a half-typed tag is included rather than silently dropped', async () => {
    route('post', '/api/tumblr/post', ok({}));
    const user = await mountConnected();

    await user.type(screen.getByLabelText('Post body'), 'Hello');
    await user.type(screen.getByLabelText('Tags'), 'unfinished');
    await user.click(postNowButton());

    await waitFor(() => expect(httpService.post).toHaveBeenCalled());
    expect(buildNpfPost).toHaveBeenCalledWith(expect.objectContaining({ tags: 'unfinished' }));
  });

  test('while in flight: button shows progress, is disabled, and cannot double-submit', async () => {
    const d = deferred();
    route('post', '/api/tumblr/post', () => d.promise);
    const user = await mountConnected();
    await user.type(screen.getByLabelText('Post body'), 'Hello');

    await user.click(postNowButton());

    expect(await screen.findByRole('button', { name: 'Posting…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Clear all' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Posting…' }));
    expect(callsTo('post', '/api/tumblr/post')).toHaveLength(1);

    await act(async () => d.resolve({ data: {} }));
    expect(await screen.findByRole('button', { name: 'Post Now' })).toBeDisabled(); // form reset → no content
    expect(callsTo('post', '/api/tumblr/post')).toHaveLength(1);
  });

  test('Clear all resets title, body, tags and visibility', async () => {
    const user = await mountConnected();
    await user.type(screen.getByLabelText('Title'), 'T');
    await user.type(screen.getByLabelText('Post body'), 'B');
    await user.type(screen.getByLabelText('Tags'), 'x{Enter}');
    await user.selectOptions(screen.getByLabelText('Visibility'), 'private');

    await user.click(screen.getByRole('button', { name: 'Clear all' }));

    expect(screen.getByLabelText('Title')).toHaveValue('');
    expect(screen.getByLabelText('Post body')).toHaveValue('');
    expect(screen.queryByLabelText('Remove tag x')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Visibility')).toHaveValue('everyone');
  });

  describe('scheduling', () => {
    const FUTURE = '2099-01-01T10:00';

    test('Schedule needs a future date', async () => {
      const user = await mountConnected();
      await user.type(screen.getByLabelText('Post body'), 'Hello');
      expect(scheduleButton()).toBeDisabled();

      fireEvent.change(screen.getByLabelText('Schedule for'), {
        target: { value: '2000-01-01T10:00' },
      });
      expect(scheduleButton()).toBeDisabled();
      expect(scheduleButton()).toHaveAttribute('title', 'Pick a future date and time');

      fireEvent.change(screen.getByLabelText('Schedule for'), { target: { value: FUTURE } });
      expect(scheduleButton()).toBeEnabled();
    });

    test('schedules with an ISO timestamp, then resets the form', async () => {
      route('post', '/api/tumblr/schedule', ok({}));
      buildNpfPost.mockReturnValueOnce({ npf: 'scheduled' });
      const user = await mountConnected();
      await user.type(screen.getByLabelText('Post body'), 'Hello');
      fireEvent.change(screen.getByLabelText('Schedule for'), { target: { value: FUTURE } });

      await user.click(scheduleButton());

      await waitFor(() => expect(toast.success).toHaveBeenCalled());
      expect(toast.success.mock.calls[0][0]).toMatch(/^Scheduled for /);
      expect(httpService.post).toHaveBeenCalledWith(
        '/api/tumblr/schedule',
        { blog: 'blog1', post: { npf: 'scheduled' }, scheduledAt: new Date(FUTURE).toISOString() },
        expect.objectContaining({ skipGlobalErrorToast: true }),
      );
      expect(screen.getByLabelText('Schedule for')).toHaveValue('');
      expect(screen.getByLabelText('Post body')).toHaveValue('');
    });
  });
});

/* ════════════════════════ composer: tags & media modal ════════════════════════ */

describe('tags', () => {
  test('Enter and comma add tags; duplicates are ignored case-insensitively', async () => {
    const user = await mountConnected();
    const input = screen.getByLabelText('Tags');

    await user.type(input, 'Cats{Enter}cats{Enter}dogs,');

    expect(screen.getByLabelText('Remove tag Cats')).toBeInTheDocument();
    expect(screen.queryByLabelText('Remove tag cats')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Remove tag dogs')).toBeInTheDocument();
  });

  test('pasting a comma/hash separated list adds every tag', async () => {
    const user = await mountConnected();
    await user.paste(screen.getByLabelText('Tags'), '#a, #b, c');

    ['a', 'b', 'c'].forEach(t =>
      expect(screen.getByLabelText(`Remove tag ${t}`)).toBeInTheDocument(),
    );
  });

  test('Backspace on an empty input removes the last tag; × removes a specific one', async () => {
    const user = await mountConnected();
    await user.type(screen.getByLabelText('Tags'), 'one{Enter}two{Enter}three{Enter}');

    await user.type(screen.getByLabelText('Tags'), '{Backspace}');
    expect(screen.queryByLabelText('Remove tag three')).not.toBeInTheDocument();

    await user.click(screen.getByLabelText('Remove tag one'));
    expect(screen.queryByLabelText('Remove tag one')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Remove tag two')).toBeInTheDocument();
  });
});

describe('media URL modal', () => {
  const openPhotoModal = async user => {
    await user.click(screen.getByRole('button', { name: 'Add photo URL' }));
    return screen.getByRole('dialog', { name: 'Add image URL' });
  };

  test('Add button inserts the media block and closes the modal', async () => {
    route('post', '/api/tumblr/post', ok({}));
    const user = await mountConnected();
    const dialog = await openPhotoModal(user);

    await user.type(within(dialog).getByLabelText('URL'), 'https://example.com/cat.png');
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(postNowButton()); // media alone counts as content
    await waitFor(() => expect(buildNpfPost).toHaveBeenCalled());
    expect(buildNpfPost.mock.calls[0][0].blocks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'photo', url: 'https://example.com/cat.png' }),
      ]),
    );
  });

  // Regression: Enter used to add the image, move focus to the toolbar button
  // mid-keypress, and re-click it, reopening an empty modal.
  test('pressing Enter adds the image, closes the modal and does NOT reopen it', async () => {
    const user = await mountConnected();
    const dialog = await openPhotoModal(user);

    await user.type(within(dialog).getByLabelText('URL'), 'https://example.com/cat.png{Enter}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(postNowButton()).toBeEnabled(); // image counted as content
  });

  test('returns focus to the button that opened it', async () => {
    const user = await mountConnected();
    const trigger = screen.getByRole('button', { name: 'Add photo URL' });
    const dialog = await openPhotoModal(user);

    await user.type(within(dialog).getByLabelText('URL'), 'https://example.com/a.png');
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));

    expect(trigger).toHaveFocus();
  });

  test('an invalid URL shows an error, keeps the modal open and clears the error on edit', async () => {
    const user = await mountConnected();
    const dialog = await openPhotoModal(user);
    const input = within(dialog).getByLabelText('URL');

    await user.type(input, 'not a url');
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));

    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Enter a full URL starting with http:// or https://',
    );
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.type(input, 'x');
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
  });

  test('reopening starts with an empty field', async () => {
    const user = await mountConnected();
    let dialog = await openPhotoModal(user);
    await user.type(within(dialog).getByLabelText('URL'), 'https://example.com/a.png');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    dialog = await openPhotoModal(user);
    expect(within(dialog).getByLabelText('URL')).toHaveValue('');
  });
});

/* ═════════════════════════════ error handling ═════════════════════════════ */

describe('error handling when posting', () => {
  const typeAndPost = async user => {
    await user.type(screen.getByLabelText('Post body'), 'Keep me');
    await user.click(postNowButton());
  };

  test('shows the server error message and keeps the draft so nothing is lost', async () => {
    route('post', '/api/tumblr/post', fail(400, 'Post too long'));
    const user = await mountConnected();

    await typeAndPost(user);

    await waitFor(() => expectToast('error', 'Post too long'));
    expect(screen.getByLabelText('Post body')).toHaveValue('Keep me');
    expect(screen.getByRole('button', { name: 'Post Now' })).toBeEnabled(); // can retry
    expect(toast.success).not.toHaveBeenCalled();
  });

  test('429 shows the rate-limit message', async () => {
    route('post', '/api/tumblr/post', fail(429, 'Too many requests'));
    const user = await mountConnected();

    await typeAndPost(user);

    await waitFor(() =>
      expectToast('error', 'Tumblr rate limit reached. Try again in a few minutes.'),
    );
    expect(screen.getByLabelText('Post body')).toHaveValue('Keep me');
  });

  test('401 reauth_required flips to disconnected, explains, and keeps the draft', async () => {
    route('post', '/api/tumblr/post', fail(401, 'Token revoked', 'reauth_required'));
    const user = await mountConnected();

    await typeAndPost(user);

    await waitFor(() =>
      expectToast('error', 'Your Tumblr connection expired. Reconnect to keep posting.'),
    );
    expect(await screen.findByRole('button', { name: 'Connect Tumblr' })).toBeInTheDocument();
    expect(screen.getByLabelText('Post body')).toHaveValue('Keep me');
    expect(postNowButton()).toBeDisabled();
  });

  test('a 401 without the reauth code is just an error and does not disconnect', async () => {
    route('post', '/api/tumblr/post', fail(401, 'Unauthorized'));
    const user = await mountConnected();

    await typeAndPost(user);

    await waitFor(() => expectToast('error', 'Unauthorized'));
    expect(screen.getByLabelText('Post to')).toBeInTheDocument();
  });

  test('a network error (no response) surfaces the error message', async () => {
    route('post', '/api/tumblr/post', networkError('Network Error'));
    const user = await mountConnected();

    await typeAndPost(user);

    await waitFor(() => expectToast('error', 'Network Error'));
  });

  test('falls back to "Request failed" when the error has no message at all', async () => {
    route('post', '/api/tumblr/post', networkError(''));
    const user = await mountConnected();

    await typeAndPost(user);

    await waitFor(() => expectToast('error', 'Request failed'));
  });

  test('scheduling failures use the same handling', async () => {
    route('post', '/api/tumblr/schedule', fail(429, 'slow down'));
    const user = await mountConnected();
    await user.type(screen.getByLabelText('Post body'), 'Hello');
    fireEvent.change(screen.getByLabelText('Schedule for'), {
      target: { value: '2099-01-01T10:00' },
    });

    await user.click(scheduleButton());

    await waitFor(() =>
      expectToast('error', 'Tumblr rate limit reached. Try again in a few minutes.'),
    );
    expect(screen.getByLabelText('Schedule for')).toHaveValue('2099-01-01T10:00'); // not cleared
  });
});

/* ═════════════════════════════ scheduled posts tab ═════════════════════════════ */

describe('scheduled posts tab', () => {
  const ITEMS = [
    {
      id: 'a/1',
      blog: 'blog1',
      scheduledAt: '2099-01-01T10:00:00Z',
      status: 'pending',
      preview: 'First post',
    },
    {
      id: 'b2',
      blog: 'blog1',
      scheduledAt: '2099-02-01T10:00:00Z',
      status: 'published',
      preview: 'Second post',
    },
  ];

  const openTab = user => user.click(screen.getByRole('tab', { name: /Scheduled Post/ }));

  test('loads the selected blog’s scheduled posts when the tab opens', async () => {
    route('get', '/api/tumblr/scheduled', ok({ items: ITEMS }));
    const user = await mountConnected();

    await openTab(user);

    expect(await screen.findByText('First post')).toBeInTheDocument();
    expect(screen.getByText('Second post')).toBeInTheDocument();
    expect(callsTo('get', '/api/tumblr/scheduled?blog=blog1')).toHaveLength(1);
  });

  test('shows an empty state', async () => {
    route('get', '/api/tumblr/scheduled', ok({ items: [] }));
    const user = await mountConnected();

    await openTab(user);

    expect(await screen.findByText(/Nothing scheduled yet/)).toBeInTheDocument();
  });

  test('tells a disconnected user to connect, without calling the API', async () => {
    const user = await mountDisconnected();

    await openTab(user);

    expect(screen.getByText('Connect Tumblr to see your scheduled posts.')).toBeInTheDocument();
    expect(callsTo('get', '/api/tumblr/scheduled')).toHaveLength(0);
  });

  test('load failure shows an alert instead of a list', async () => {
    route('get', '/api/tumblr/scheduled', fail(500, 'Could not load'));
    const user = await mountConnected();

    await openTab(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  test('load failing with reauth_required disconnects', async () => {
    route('get', '/api/tumblr/scheduled', fail(401, 'Expired', 'reauth_required'));
    const user = await mountConnected();

    await openTab(user);

    await waitFor(() =>
      expectToast('error', 'Your Tumblr connection expired. Reconnect to keep posting.'),
    );
    expect(await screen.findByRole('button', { name: 'Connect Tumblr' })).toBeInTheDocument();
  });

  test('only pending posts can be cancelled', async () => {
    route('get', '/api/tumblr/scheduled', ok({ items: ITEMS }));
    const user = await mountConnected();

    await openTab(user);
    await screen.findByText('First post');

    expect(screen.getAllByRole('button', { name: 'Cancel' })).toHaveLength(1);
  });

  test('cancelling deletes with an encoded id and blog, then removes the row', async () => {
    route('get', '/api/tumblr/scheduled', ok({ items: ITEMS }));
    route('delete', '/api/tumblr/scheduled/', ok({}));
    const user = await mountConnected();
    await openTab(user);
    await screen.findByText('First post');

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByText('First post')).not.toBeInTheDocument());
    expect(httpService.delete).toHaveBeenCalledWith(
      '/api/tumblr/scheduled/a%2F1?blog=blog1',
      expect.objectContaining({ skipGlobalErrorToast: true }),
    );
    expect(screen.getByText('Second post')).toBeInTheDocument();
  });

  test('a failed cancel keeps the row and shows the reason', async () => {
    route('get', '/api/tumblr/scheduled', ok({ items: ITEMS }));
    route('delete', '/api/tumblr/scheduled/', fail(500, 'Tumblr said no'));
    const user = await mountConnected();
    await openTab(user);
    await screen.findByText('First post');

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't cancel that post. Tumblr said no",
    );
    expect(screen.getByText('First post')).toBeInTheDocument();
  });

  test('a 401 while cancelling disconnects', async () => {
    route('get', '/api/tumblr/scheduled', ok({ items: ITEMS }));
    route('delete', '/api/tumblr/scheduled/', fail(401, 'Expired', 'reauth_required'));
    const user = await mountConnected();
    await openTab(user);
    await screen.findByText('First post');

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(await screen.findByRole('button', { name: 'Connect Tumblr' })).toBeInTheDocument();
  });
});
