import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import Instagram from './index';

vi.mock('react-redux', () => ({ useSelector: () => false }));
vi.mock('~/utils/URL', () => ({ ENDPOINTS: { APIEndpoint: () => 'https://test.example/api' } }));

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.removeItem('token');
});

it.each([
  ['Scheduled Posts', 'schedule'],
  ['Post History', 'history?limit=20'],
])('loads %s through the dashboard API with the signed-in token', async (label, path) => {
  localStorage.setItem('token', 'test-token');
  const request = vi.fn().mockResolvedValue({ ok: true, json: async () => [] });
  vi.stubGlobal('fetch', request);
  render(<Instagram />);
  fireEvent.click(screen.getByText(label));
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith('https://test.example/api/instagram/' + path, {
      headers: { Authorization: 'test-token' },
    }),
  );
});

const scheduled = {
  _id: 'abc123',
  status: 'scheduled',
  caption: 'Original caption',
  mediaType: 'IMAGE',
  mediaUrl: 'https://example.org/photo.jpg',
  scheduledTime: new Date(Date.now() + 86400000).toISOString(),
};
const reply = data => ({ ok: true, json: async () => data });
const click = label => fireEvent.click(screen.getByRole('button', { name: label }));
const change = (element, value) => fireEvent.change(element, { target: { value } });

async function openQueue(post = scheduled) {
  const request = vi.fn().mockResolvedValue(reply([post]));
  vi.stubGlobal('fetch', request);
  render(<Instagram />);
  click('Scheduled Posts');
  await screen.findByText(post.caption);
  return request;
}

it('keeps the media and draft on a failed update without deleting or creating a post', async () => {
  const request = await openQueue();
  click('Edit');
  expect(screen.getByAltText('Upload preview').getAttribute('src')).toBe(scheduled.mediaUrl);
  change(screen.getByDisplayValue(scheduled.caption), 'Changed caption');
  expect(screen.getByText('Post Now').disabled).toBe(true);
  click('Continue editing schedule');
  await screen.findByText('Original caption');
  request.mockResolvedValueOnce({ ok: false, json: async () => ({ error: 'Unavailable' }) });
  click('Update scheduled post');
  await waitFor(() => expect(screen.getByText('Update scheduled post').disabled).toBe(false));
  const writes = request.mock.calls.filter(([, options]) => options.method);
  expect(writes).toHaveLength(1);
  expect(writes[0][0]).toBe('https://test.example/api/instagram/schedule/abc123');
  expect(writes[0][1].method).toBe('PATCH');
  expect(JSON.parse(writes[0][1].body)).toMatchObject({
    caption: 'Changed caption',
    existingMediaUrl: scheduled.mediaUrl,
  });
  click('Back to Create Post');
  expect(screen.getByDisplayValue('Changed caption')).toBeTruthy();
  click('Cancel edit');
  expect(screen.queryByAltText('Upload preview')).toBeNull();
});

it('validates the submitted caption including normalized tags', async () => {
  await openQueue();
  click('Edit');
  const tags = screen.getByLabelText('Hashtags');
  change(screen.getByDisplayValue(scheduled.caption), 'a'.repeat(2196));
  change(tags, 'x #x');
  expect(screen.getByText('2200/2200')).toBeTruthy();
  change(tags, 'xx');
  expect(screen.getByText('Continue editing schedule').disabled).toBe(true);
  change(tags, '!!!');
  expect(screen.getByRole('alert').textContent).toMatch(/letters/);
  change(tags, Array.from({ length: 31 }, (_, n) => 'tag' + n).join(' '));
  expect(screen.getByRole('alert').textContent).toMatch(/30/);
});

it.each([
  ['failed', 'Retry', 'POST', '/retry'],
  ['scheduled', 'Delete', 'DELETE', ''],
])('locks queue controls while %s action %s is pending', async (status, label, method, suffix) => {
  const request = await openQueue({ ...scheduled, status });
  let finish;
  request.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  click(label);
  expect(screen.getByRole('group').disabled).toBe(true);
  expect(request).toHaveBeenLastCalledWith(
    'https://test.example/api/instagram/schedule/abc123' + suffix,
    expect.objectContaining({ method }),
  );
  request.mockResolvedValueOnce(reply([]));
  finish(reply({}));
  await screen.findByText('Nothing queued yet.');
});

it('warns about uncertain publication and offers no queue actions', async () => {
  await openQueue({ ...scheduled, status: 'review', attempts: 1 });
  expect(screen.getByRole('heading', { name: 'Needs Review' })).toBeTruthy();
  expect(screen.getByRole('note').textContent).toMatch(/Check Instagram before posting again/);
  expect(screen.getByText('Publishing attempts: 1 of 3')).toBeTruthy();
  expect(screen.queryByText(/^(Edit|Delete|Retry)$/)).toBeNull();
});

it.each([3, 4])('blocks retry after %i attempts but allows editing', async attempts => {
  const request = await openQueue({ ...scheduled, status: 'failed', attempts });
  expect(screen.getByRole('note').textContent).toMatch(/Retry limit reached/);
  expect(screen.getByRole('button', { name: 'Retry' }).disabled).toBe(true);
  click('Retry');
  expect(request).toHaveBeenCalledTimes(1);
  click('Edit');
  expect(screen.getByDisplayValue(scheduled.caption)).toBeTruthy();
});

it('allows one more attempt after two failed attempts', async () => {
  await openQueue({ ...scheduled, status: 'failed', attempts: 2 });
  expect(screen.getByText('Publishing attempts: 2 of 3')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Retry' }).disabled).toBe(false);
});

it.each(['publishing', 'published'])('hides all queue actions for %s posts', async status => {
  await openQueue({ ...scheduled, status });
  expect(screen.queryByText(/^(Edit|Delete|Retry)$/)).toBeNull();
});

it('uploads new media and creates a schedule with a single POST', async () => {
  const request = vi.fn().mockResolvedValue(reply([]));
  vi.stubGlobal('fetch', request);
  render(<Instagram />);
  change(screen.getByLabelText(/^Caption/), 'New post');
  fireEvent.change(screen.getByLabelText(/^Media/), {
    target: { files: [new File(['test'], 'test.jpg', { type: 'image/jpeg' })] },
  });
  await screen.findByAltText('Upload preview');
  click('Schedule this post');
  change(screen.getByLabelText(/^Scheduled date/), '2099-05-01');
  click('Save scheduled post');
  await waitFor(() =>
    expect(request.mock.calls.filter(([, options]) => options.method)).toHaveLength(1),
  );
  const [url, options] = request.mock.calls.find(([, opts]) => opts.method);
  expect(url).toBe('https://test.example/api/instagram/schedule');
  expect(options.method).toBe('POST');
  expect(JSON.parse(options.body).media.base64).toMatch(/^data:image/);
});

it('keeps video media and clears edit mode after a successful update', async () => {
  const request = await openQueue({
    ...scheduled,
    mediaType: 'VIDEO',
    mediaUrl: 'https://example.org/reel.mp4',
  });
  click('Edit');
  click('Continue editing schedule');
  await screen.findByText(scheduled.caption);
  request.mockResolvedValueOnce(reply({})).mockResolvedValueOnce(reply([]));
  click('Update scheduled post');
  await screen.findByText('Nothing queued yet.');
  const [, options] = request.mock.calls.find(([, opts]) => opts.method === 'PATCH');
  expect(JSON.parse(options.body)).toMatchObject({
    media: null,
    existingMediaUrl: 'https://example.org/reel.mp4',
  });
  expect(screen.getByText('Save scheduled post').disabled).toBe(true);
});
