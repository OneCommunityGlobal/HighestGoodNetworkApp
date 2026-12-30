import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { toast } from 'react-toastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RedditAutoPoster from '../index';
import { BODY_MAX, TITLE_MAX } from '../Reddithelpers';
import styles from '../Reddit.module.css';

// Flair suggestions are covered in RedditFlair.test.jsx.

vi.mock('react-toastify', () => ({
  toast: {
    warning: vi.fn(),
    info: vi.fn(),
    success: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

const mockStore = configureMockStore([]);
const NOW = new Date(2026, 5, 15, 10, 30);
const VALID_POST = {
  subreddit: 'reactjs',
  title: 'Hello Reddit',
  url: 'https://example.com',
  flair: 'News',
  body: 'Body text',
};

const LABELS = {
  subreddit: 'Subreddit *',
  title: 'Title *',
  url: 'URL',
  flair: 'Flair',
  body: 'Body',
  'schedule-date': 'Scheduled date *',
  'schedule-time': 'Scheduled time *',
  'schedule-content': 'Scheduled draft',
};

const writeText = vi.fn();
const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

const renderPoster = (darkMode = false) =>
  render(
    <Provider store={mockStore({ theme: { darkMode } })}>
      <RedditAutoPoster />
    </Provider>,
  );

const field = name => screen.getByLabelText(LABELS[name]);
const preview = () => screen.getByText((_content, element) => element.tagName === 'PRE');
const type = (name, value) => fireEvent.change(field(name), { target: { value } });
const fillPost = (post = VALID_POST) =>
  Object.entries(post).forEach(([name, value]) => type(name, value));
const button = name => screen.getByRole('button', { name });
const click = name => fireEvent.click(button(name));
const savedPosts = () => screen.queryAllByRole('article');

const schedulePost = post => {
  fillPost(post);
  click('Schedule this post');
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  writeText.mockResolvedValue();
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  vi.spyOn(window, 'open').mockImplementation(() => null);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  if (originalClipboard) {
    Object.defineProperty(navigator, 'clipboard', originalClipboard);
  } else {
    delete navigator.clipboard;
  }
});

describe('RedditAutoPoster create post', () => {
  it('starts on an empty form with hints and no copyable draft', () => {
    renderPoster();

    expect(screen.getByRole('heading', { name: 'Reddit Auto Poster' })).toBeInTheDocument();
    expect(button('Clear fields')).toHaveStyle({ color: '#ff4500' });
    expect(screen.getByText(/Enter the subreddit name without/)).toBeInTheDocument();
    expect(screen.getByText(/Fill every required field/)).toBeInTheDocument();
    expect(button('Copy full draft')).toBeDisabled();
    expect(preview()).toBeEmptyDOMElement();
  });

  it('applies the dark theme', () => {
    renderPoster(true);

    expect(button('Clear fields')).toHaveStyle({ color: '#ff8060' });
  });

  it.each([
    ['subreddit', 'ab', 'abc', /Subreddit name must be 3–21 characters/],
    ['title', 'Hey', 'Hello', /Title must be at least 5 characters/],
    ['url', 'example.com', 'http://example.com', /Enter a valid URL starting with/],
    ['body', 'a'.repeat(BODY_MAX + 1), 'a'.repeat(BODY_MAX), /Body exceeds Reddit's/],
  ])('shows an error for an invalid %s and clears it once valid', (name, invalid, valid, error) => {
    renderPoster();

    type(name, invalid);
    expect(screen.getByText(error)).toBeInTheDocument();
    expect(field(name)).toHaveClass(styles['reddit-field__input--invalid']);

    type(name, valid);
    expect(screen.queryByText(error)).not.toBeInTheDocument();
    expect(field(name)).not.toHaveClass(styles['reddit-field__input--invalid']);
  });

  it('removes the r/ prefix and unsupported characters from the subreddit', () => {
    renderPoster();

    type('subreddit', 'r/react-js!');

    expect(field('subreddit')).toHaveValue('reactjs');
  });

  it('counts title characters without surrounding spaces', () => {
    renderPoster();

    type('title', '  Hello  ');

    expect(screen.getByText(`5/${TITLE_MAX}`)).toBeInTheDocument();
  });

  it('previews the post with placeholders for empty fields', () => {
    renderPoster();

    type('title', 'Hello Reddit');

    expect(preview().textContent).toBe(
      'Subreddit\nr/—\n\nTitle\nHello Reddit\n\nURL\n—\n\nBody\n—\n\nFlair\n(none)\n',
    );
  });

  it.each([
    ['title', { title: 'Hello Reddit' }],
    ['subreddit', { subreddit: 'reactjs' }],
  ])('does not allow copying the full draft with only a valid %s', (_name, post) => {
    renderPoster();

    fillPost(post);

    expect(button('Copy full draft')).toBeDisabled();
  });

  it('copies the full draft once the required fields are valid', async () => {
    renderPoster();
    fillPost();

    expect(button('Copy full draft')).toBeEnabled();
    expect(screen.queryByText(/Fill every required field/)).not.toBeInTheDocument();
    click('Copy full draft');

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Reddit draft copied to clipboard'),
    );
    expect(writeText).toHaveBeenCalledWith(
      'Subreddit\nr/reactjs\n\nTitle\nHello Reddit\n\nURL\nhttps://example.com\n\n' +
        'Body\nBody text\n\nFlair\nNews',
    );
  });

  it.each([
    ['Copy subreddit', 'r/reactjs', 'Subreddit'],
    ['Copy title', 'Hello Reddit', 'Title'],
    ['Copy URL', 'https://example.com', 'URL'],
    ['Copy flair', 'News', 'Flair'],
    ['Copy body', 'Body text', 'Body'],
  ])('%s copies only that field', async (name, text, label) => {
    renderPoster();
    fillPost();

    click(name);

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(`${label} copied to clipboard`));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith(text);
  });

  it('warns instead of copying an empty field', () => {
    renderPoster();

    click('Copy title');

    expect(toast.warn).toHaveBeenCalledWith('Nothing to copy for Title.');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('reports a clipboard failure', async () => {
    writeText.mockRejectedValue(new Error('denied'));
    renderPoster();
    fillPost();

    click('Copy title');

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Could not copy title.'));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('clears the title or body on its own', () => {
    renderPoster();
    fillPost();

    click('Clear title');
    expect(field('title')).toHaveValue('');
    expect(field('body')).toHaveValue('Body text');

    click('Clear body');
    expect(field('body')).toHaveValue('');
    expect(field('subreddit')).toHaveValue('reactjs');
  });

  it('clears every field', () => {
    renderPoster();
    fillPost();

    click('Clear fields');

    Object.keys(VALID_POST).forEach(name => expect(field(name)).toHaveValue(''));
  });

  it('opens the general submit page, or the chosen subreddit', () => {
    renderPoster();

    click('Open reddit.com/submit');
    expect(window.open).toHaveBeenLastCalledWith(
      'https://www.reddit.com/submit',
      '_blank',
      'noopener,noreferrer',
    );

    type('subreddit', 'reactjs');
    click('Open reddit.com/submit');
    expect(window.open).toHaveBeenLastCalledWith(
      'https://www.reddit.com/r/reactjs/submit',
      '_blank',
      'noopener,noreferrer',
    );
  });
});

describe('RedditAutoPoster scheduling', () => {
  it.each([
    ['nothing is entered', {}, 'Nothing to schedule yet. Add details in Create Post first.'],
    [
      'title and subreddit are missing',
      { body: 'Text' },
      'Add Title, Subreddit before scheduling.',
    ],
    ['title is missing', { subreddit: 'reactjs' }, 'Add Title before scheduling.'],
    ['subreddit is missing', { title: 'Hello Reddit' }, 'Add Subreddit before scheduling.'],
  ])('stays on Create Post when %s', (_case, post, message) => {
    renderPoster();

    schedulePost(post);

    expect(toast.error).toHaveBeenCalledWith(message);
    expect(screen.getByRole('heading', { name: 'Reddit Auto Poster' })).toBeInTheDocument();
  });

  it('shows an empty schedule when no draft has been moved', () => {
    renderPoster();

    click(/Scheduled Post/);

    expect(screen.getByText(/No saved scheduled posts yet/)).toBeInTheDocument();
    expect(button('Save scheduled post')).toBeDisabled();
    expect(button('Copy Scheduled draft')).toBeDisabled();
  });

  it('moves the draft to the schedule tab with the current date and time', async () => {
    renderPoster();

    schedulePost();

    expect(toast.success).toHaveBeenCalledWith('Draft moved to Schedule tab.');
    expect(field('schedule-date')).toHaveValue('2026-06-15');
    expect(field('schedule-time')).toHaveValue('10:30');
    expect(field('schedule-content').value).toContain('Title\nHello Reddit');

    click('Copy Scheduled draft');
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Scheduled draft copied to clipboard'),
    );
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('r/reactjs'));
  });

  it('accepts future dates and times, and moves past ones up to now', () => {
    renderPoster();
    schedulePost();

    type('schedule-date', '2026-06-20');
    type('schedule-time', '08:00');
    expect(field('schedule-date')).toHaveValue('2026-06-20');
    expect(field('schedule-time')).toHaveValue('08:00');
    expect(field('schedule-time')).toHaveAttribute('min', '00:00');

    type('schedule-date', '2026-06-01');
    expect(field('schedule-date')).toHaveValue('2026-06-15');
    expect(field('schedule-time')).toHaveValue('10:30');
    expect(field('schedule-time')).toHaveAttribute('min', '10:30');
  });

  it('keeps the current date and time when an input is cleared', () => {
    renderPoster();
    schedulePost();

    type('schedule-date', '');
    type('schedule-time', '');

    expect(field('schedule-date')).toHaveValue('2026-06-15');
    expect(field('schedule-time')).toHaveValue('10:30');
  });

  it('saves a scheduled post and lists it with a shortened excerpt', () => {
    renderPoster();
    schedulePost({ ...VALID_POST, body: 'word '.repeat(60) });
    type('schedule-date', '2026-06-20');

    click('Save scheduled post');

    expect(toast.success).toHaveBeenCalledWith('Scheduled post saved.');
    expect(savedPosts()).toHaveLength(1);
    const saved = within(savedPosts()[0]);
    expect(saved.getByRole('heading', { name: 'Hello Reddit' })).toBeInTheDocument();
    expect(saved.getByText(/2026/)).toBeInTheDocument();
    expect(saved.getByText(/\.\.\.$/)).toBeInTheDocument();
  });

  it('returns to Create Post with the fields kept', () => {
    renderPoster();
    schedulePost();

    click('Back to Create Post');

    expect(field('title')).toHaveValue('Hello Reddit');
  });

  it('loads a saved post for editing and updates it instead of adding another', () => {
    renderPoster();
    schedulePost();
    type('schedule-date', '2026-06-20');
    type('schedule-time', '08:00');
    click('Save scheduled post');
    click('Back to Create Post');
    click('Clear fields');
    click(/Scheduled Post/);

    click('Edit');
    expect(toast.info).toHaveBeenCalledWith('Loaded scheduled post for editing.');
    expect(screen.getByText(/Editing saved schedule "Hello Reddit"/)).toBeInTheDocument();
    expect(savedPosts()[0]).toHaveClass(styles['reddit-saved__item--active']);
    expect(field('schedule-date')).toHaveValue('2026-06-20');
    expect(field('schedule-time')).toHaveValue('08:00');

    click('Back to Create Post');
    Object.entries(VALID_POST).forEach(([name, value]) => expect(field(name)).toHaveValue(value));
    type('title', 'Updated title');
    click('Schedule this post');
    click('Update scheduled post');

    expect(toast.success).toHaveBeenCalledWith('Scheduled post updated.');
    expect(savedPosts()).toHaveLength(1);
    expect(
      within(savedPosts()[0]).getByRole('heading', { name: 'Updated title' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Editing saved schedule/)).not.toBeInTheDocument();
  });

  it('stops editing and drops the loaded draft when the Create Post tab is clicked', () => {
    renderPoster();
    schedulePost();
    click('Save scheduled post');
    click('Edit');

    click(/^📝 Create Post$/);
    click(/Scheduled Post/);

    expect(screen.queryByText(/Editing saved schedule/)).not.toBeInTheDocument();
    expect(field('schedule-content')).toHaveValue('');
    expect(savedPosts()).toHaveLength(1);
  });

  it('opens Reddit for the saved post', () => {
    renderPoster();
    schedulePost();
    click('Save scheduled post');

    click('Submit to Reddit');

    expect(window.open).toHaveBeenCalledWith(
      'https://www.reddit.com/r/reactjs/submit',
      '_blank',
      'noopener,noreferrer',
    );
  });
});
