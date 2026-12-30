import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { toast } from 'react-toastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SlashdotAutoPoster from '../index';

vi.mock('react-toastify', () => ({
  toast: {
    info: vi.fn(),
    success: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

const mockStore = configureMockStore([]);
const NOW = new Date(2026, 5, 15, 10, 30);
const SUMMARY = 'Volunteers around the world build open source tools. '.repeat(2).trim();
const VALID_POST = {
  headline: 'Open Source Volunteers Ship Platform',
  url: 'https://example.com/story',
  dept: 'volunteer-tech',
  tags: 'open-source, community',
  summary: SUMMARY,
};
const FULL_DRAFT = [
  `Headline\n${VALID_POST.headline}`,
  `Source URL\n${VALID_POST.url}`,
  `Dept\n${VALID_POST.dept}`,
  `Tags\n${VALID_POST.tags}`,
  `Intro / Summary\n${SUMMARY}`,
].join('\n\n');

const LABELS = {
  headline: 'Headline *',
  url: 'Source URL *',
  dept: 'Dept *',
  tags: 'Tags *',
  summary: 'Intro / Summary *',
  'schedule-date': 'Scheduled date *',
  'schedule-time': 'Scheduled time *',
  'schedule-content': 'Scheduled draft',
};
const MAKE_TAB = '📝 Make Post';
const SCHEDULE_TAB = '⏰ Scheduled Post';

const writeText = vi.fn();
const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

const renderPoster = ({ darkMode = false, ...props } = {}) =>
  render(
    <Provider store={mockStore({ theme: { darkMode } })}>
      <SlashdotAutoPoster {...props} />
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

const savePost = post => {
  schedulePost(post);
  click('Save scheduled post');
  click(SCHEDULE_TAB);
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

describe('SlashdotAutoPoster make post', () => {
  it('starts on an empty form with hints and no copyable draft', () => {
    renderPoster();

    expect(screen.getByRole('heading', { name: 'Slashdot Auto-Poster' })).toBeInTheDocument();
    expect(button('Clear fields')).toHaveStyle({ color: '#0d6efd' });
    expect(screen.getByText(/Add a headline with at least 12 characters/)).toBeInTheDocument();
    expect(screen.getByText(/Paste the canonical article/)).toBeInTheDocument();
    expect(screen.getByText(/Set the playful department label/)).toBeInTheDocument();
    expect(screen.getByText(/Provide at least one descriptive tag/)).toBeInTheDocument();
    expect(screen.getByText(/Write a 2–3 sentence overview/)).toBeInTheDocument();
    expect(button('Copy full draft')).toBeDisabled();
    expect(preview()).toBeEmptyDOMElement();
  });

  it('applies the dark theme', () => {
    renderPoster({ darkMode: true });

    expect(button('Clear fields')).toHaveStyle({ color: '#9bb5ff' });
  });

  it.each([
    ['short headline', 'headline', 'a'.repeat(11), 'a'.repeat(12), /Aim for 12-95 characters/],
    ['long headline', 'headline', 'a'.repeat(96), 'a'.repeat(95), /Aim for 12-95 characters/],
    ['URL', 'url', 'example.com', 'http://example.com', /only accepts fully qualified HTTP/],
    ['dept', 'dept', 'ab', 'abc', /Use a short slug-style phrase/],
    ['summary', 'summary', 'a'.repeat(79), 'a'.repeat(80), /requires at least 80 characters/],
  ])(
    'shows an error for an invalid %s and clears it once valid',
    (_case, name, bad, good, error) => {
      renderPoster();

      type(name, bad);
      expect(screen.getByText(error)).toBeInTheDocument();

      type(name, good);
      expect(screen.queryByText(error)).not.toBeInTheDocument();
    },
  );

  it('counts headline and summary characters without surrounding spaces', () => {
    renderPoster();

    type('headline', '  Hello  ');
    type('summary', '  Four  ');

    expect(screen.getByText('5/95')).toBeInTheDocument();
    expect(screen.getByText('4 characters')).toBeInTheDocument();
  });

  it('shows placeholders in the preview for missing fields', () => {
    renderPoster();

    type('headline', 'Hello');

    expect(preview().textContent).toBe(
      'Headline\nHello\n\nSource URL\n—\n\nDept\n—\n\nTags\n—\n\nIntro / Summary\n—\n',
    );
  });

  it('opens the Slashdot submit page', () => {
    renderPoster();

    click('Open slashdot.org/submit');

    expect(window.open).toHaveBeenCalledWith(
      'https://slashdot.org/submit',
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('clears single fields and then every field', () => {
    renderPoster();
    fillPost();

    click('Clear headline');
    expect(field('headline')).toHaveValue('');
    expect(field('summary')).toHaveValue(SUMMARY);

    click('Clear summary');
    expect(field('summary')).toHaveValue('');
    expect(field('url')).toHaveValue(VALID_POST.url);

    fillPost();
    click('Clear fields');
    Object.keys(VALID_POST).forEach(name => expect(field(name)).toHaveValue(''));
    expect(preview()).toBeEmptyDOMElement();
  });
});

describe('SlashdotAutoPoster tags and dept', () => {
  it('cleans up tags and removes one when its button is clicked', () => {
    renderPoster();

    type('tags', ' Open  Source, React!, , ***');
    expect(screen.getAllByRole('button', { name: /^Remove tag/ })).toHaveLength(2);
    expect(button('Remove tag open-source')).toBeInTheDocument();

    click('Remove tag open-source');
    expect(field('tags')).toHaveValue('react');
  });

  it('keeps the tag hint when no usable tag is entered', () => {
    renderPoster();

    type('tags', '!!!');

    expect(screen.getByText(/Provide at least one descriptive tag/)).toBeInTheDocument();
  });

  it('suggests up to six unique tags without short or common words', () => {
    renderPoster();

    type('headline', 'The new solar solar panels with batteries');
    type('summary', "Farmers' homes save energy because these gardens grow");
    click('Suggest tags');

    expect(field('tags')).toHaveValue('solar, panels, batteries, farmers, homes, save');
  });

  it('suggests no tags when there is no text', () => {
    renderPoster();

    click('Suggest tags');

    expect(field('tags')).toHaveValue('');
  });

  it('suggests a dept from the dept, then the headline, then the platform', () => {
    renderPoster({ platform: 'My Platform' });

    click('Suggest dept');
    expect(field('dept')).toHaveValue('my-platform');

    type('dept', '');
    type('headline', '  Big News: Version_2 -- Out! ');
    click('Suggest dept');
    expect(field('dept')).toHaveValue('big-news-version-2-out');

    type('dept', 'Green Tech!');
    click('Suggest dept');
    expect(field('dept')).toHaveValue('green-tech');
  });

  it.each([
    ['the default platform', {}, 'slashdot'],
    ['the organization name', { platform: '' }, 'one-community'],
  ])('falls back to %s for the dept', (_case, props, expected) => {
    renderPoster(props);

    click('Suggest dept');

    expect(field('dept')).toHaveValue(expected);
  });
});

describe('SlashdotAutoPoster copying', () => {
  it('copies the full draft once every field is valid', async () => {
    renderPoster();
    fillPost();

    expect(screen.queryByText(/Fill every required field/)).not.toBeInTheDocument();
    click('Copy full draft');

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Slashdot draft copied to clipboard'),
    );
    expect(writeText).toHaveBeenCalledWith(FULL_DRAFT);
  });

  it.each([
    ['headline', 'Too short'],
    ['url', 'example.com'],
    ['dept', 'ab'],
    ['tags', ''],
    ['summary', 'Too short'],
  ])('does not allow copying the full draft when only the %s is invalid', (name, value) => {
    renderPoster();
    fillPost({ ...VALID_POST, [name]: value });

    expect(button('Copy full draft')).toBeDisabled();
  });

  it.each([
    ['Copy headline', 'Headline', VALID_POST.headline],
    ['Copy URL', 'Source URL', VALID_POST.url],
    ['Copy dept', 'Dept', VALID_POST.dept],
    ['Copy tags', 'Tags', VALID_POST.tags],
    ['Copy summary', 'Intro / Summary', SUMMARY],
  ])('%s warns when empty and copies the value when filled', async (name, label, value) => {
    renderPoster();

    click(name);
    expect(toast.warn).toHaveBeenCalledWith(`Nothing to copy for ${label}.`);
    expect(writeText).not.toHaveBeenCalled();

    fillPost();
    click(name);
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(`${label} copied to clipboard`));
    expect(writeText).toHaveBeenCalledWith(value);
  });

  it('shows an error when the clipboard rejects', async () => {
    writeText.mockRejectedValueOnce(new Error('denied'));
    renderPoster();
    type('headline', 'Hello');

    click('Copy headline');

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Could not copy headline.'));
    expect(toast.success).not.toHaveBeenCalled();
  });
});

describe('SlashdotAutoPoster scheduling', () => {
  it('does not schedule an empty form', () => {
    renderPoster();

    click('Schedule this post');

    expect(toast.error).toHaveBeenCalledWith(
      'Nothing to schedule yet. Add details in Make Post first.',
    );
    expect(field('headline')).toBeInTheDocument();
  });

  it.each([
    [{ headline: 'Hello' }, 'Source URL, Dept, Tags, Intro / Summary'],
    [{ ...VALID_POST, headline: '' }, 'Headline'],
  ])('lists the missing fields and stays on Make Post (case %#)', (post, missing) => {
    renderPoster();

    schedulePost(post);

    expect(toast.error).toHaveBeenCalledWith(`Add ${missing} before scheduling.`);
    expect(field('headline')).toBeInTheDocument();
  });

  it('shows an empty schedule when no draft has been moved', () => {
    renderPoster();

    click(SCHEDULE_TAB);

    expect(field('schedule-content')).toHaveValue('');
    expect(button('Save scheduled post')).toBeDisabled();
    expect(button('Copy scheduled draft')).toBeDisabled();
    expect(screen.getByText(/No saved scheduled posts yet/)).toBeInTheDocument();
  });

  it('moves the draft to the schedule tab with the current date and time', async () => {
    renderPoster();

    schedulePost();

    expect(toast.success).toHaveBeenCalledWith('Draft moved to Schedule tab.');
    expect(field('schedule-content').value.trim()).toBe(FULL_DRAFT);
    expect(field('schedule-date')).toHaveValue('2026-06-15');
    expect(field('schedule-time')).toHaveValue('10:30');

    click('Copy scheduled draft');
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Scheduled draft copied to clipboard'),
    );
    expect(writeText).toHaveBeenCalledWith(FULL_DRAFT);
  });

  it('accepts future dates and times, and moves past ones up to now', () => {
    renderPoster();
    schedulePost();
    expect(field('schedule-time')).toHaveAttribute('min', '10:30');

    type('schedule-time', '09:00');
    expect(field('schedule-time')).toHaveValue('10:30');
    type('schedule-time', '11:45');
    expect(field('schedule-time')).toHaveValue('11:45');

    type('schedule-date', '2026-06-20');
    type('schedule-time', '08:00');
    expect(field('schedule-date')).toHaveValue('2026-06-20');
    expect(field('schedule-time')).toHaveValue('08:00');
    expect(field('schedule-time')).toHaveAttribute('min', '00:00');

    type('schedule-date', '2026-06-01');
    expect(field('schedule-date')).toHaveValue('2026-06-15');
    expect(field('schedule-time')).toHaveValue('10:30');
  });

  it('keeps the current date and time when an input is cleared', () => {
    renderPoster();
    schedulePost();

    type('schedule-date', '');
    type('schedule-time', '');

    expect(field('schedule-date')).toHaveValue('2026-06-15');
    expect(field('schedule-time')).toHaveValue('10:30');
  });

  it('returns to Make Post with the fields kept', () => {
    renderPoster();
    schedulePost();

    click('Back to Make Post');

    Object.entries(VALID_POST).forEach(([name, value]) => expect(field(name)).toHaveValue(value));
  });

  it('saves a post, resets the form and lists the post with a shortened excerpt', () => {
    renderPoster();
    schedulePost();

    click('Save scheduled post');

    expect(toast.success).toHaveBeenCalledWith('Scheduled post saved.');
    Object.keys(VALID_POST).forEach(name => expect(field(name)).toHaveValue(''));

    click(SCHEDULE_TAB);
    expect(field('schedule-content')).toHaveValue('');
    expect(savedPosts()).toHaveLength(1);
    const saved = within(savedPosts()[0]);
    expect(saved.getByRole('heading', { name: VALID_POST.headline })).toBeInTheDocument();
    expect(saved.getByText(/2026 • .*10:30/)).toBeInTheDocument();
    expect(saved.getByText(/^Headline .*\.\.\.$/)).toBeInTheDocument();
  });

  it('lists the newest saved post first', () => {
    renderPoster();
    savePost();
    click(MAKE_TAB);
    savePost({ ...VALID_POST, headline: 'A Second Story For Slashdot' });

    const titles = savedPosts().map(post => within(post).getByRole('heading').textContent);
    expect(titles).toEqual(['A Second Story For Slashdot', VALID_POST.headline]);
  });

  it('loads a saved post for editing and updates it instead of adding another', () => {
    renderPoster();
    savePost();

    click('Edit');
    expect(toast.info).toHaveBeenCalledWith('Loaded scheduled post for editing.');
    expect(screen.getByText(/Editing saved schedule/)).toHaveTextContent(VALID_POST.headline);
    expect(field('schedule-content')).toHaveValue(FULL_DRAFT);

    click('Back to Make Post');
    schedulePost({ ...VALID_POST, headline: 'An Updated Slashdot Headline' });
    click('Update scheduled post');
    expect(toast.success).toHaveBeenCalledWith('Scheduled post updated.');

    click(SCHEDULE_TAB);
    expect(savedPosts()).toHaveLength(1);
    expect(
      within(savedPosts()[0]).getByRole('heading', { name: 'An Updated Slashdot Headline' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Editing saved schedule/)).not.toBeInTheDocument();
  });

  it.each([
    ['keeps a future date', new Date(2026, 5, 16, 9, 0), '2026-06-20', '08:00'],
    ['moves a passed date up to now', new Date(2026, 5, 21, 9, 15), '2026-06-21', '09:15'],
  ])('%s when editing a saved post', (_case, later, date, time) => {
    renderPoster();
    schedulePost();
    type('schedule-date', '2026-06-20');
    type('schedule-time', '08:00');
    click('Save scheduled post');
    click(SCHEDULE_TAB);

    vi.setSystemTime(later);
    click('Edit');

    expect(field('schedule-date')).toHaveValue(date);
    expect(field('schedule-time')).toHaveValue(time);
  });

  it('opens Slashdot from a saved post', () => {
    renderPoster();
    savePost();

    click('Submit');

    expect(window.open).toHaveBeenCalledWith(
      'https://slashdot.org/submit',
      '_blank',
      'noopener,noreferrer',
    );
  });
});
