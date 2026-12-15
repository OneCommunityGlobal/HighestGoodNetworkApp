import React from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';

import MediumAutoPoster from '../medium';
import MediumPostEditor from '../medium/MediumPostEditor';
import MediumPostScheduler from '../medium/MediumPostScheduler';
import AutoPosterTabs from '../../shared/AutoPosterTabs';
import * as autoPosterUtils from '../../shared/autoPosterUtils';

vi.mock('react-redux', () => ({
  useSelector: vi.fn(),
}));

vi.mock('react-toastify', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
  },
}));

const styles = new Proxy(
  {},
  {
    get: (_, key) => String(key),
  },
);

const validTitle = 'A Valid Medium Article Title';
const validContent =
  'This is a sufficiently long article body that meets the minimum content requirement for the Medium article editor.';
const validTags = 'Technology, Software Engineering';

const futureDate = () => {
  const date = new Date();
  date.setDate(date.getDate() + 2);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const editorProps = {
  styles,
  darkMode: false,
  buttonStyle: vi.fn(() => ({})),
  handleReset: vi.fn(),
  title: validTitle,
  setTitle: vi.fn(),
  trimmedTitle: validTitle,
  titleInvalid: false,
  canonicalUrl: '',
  setCanonicalUrl: vi.fn(),
  urlInvalid: false,
  content: validContent,
  setContent: vi.fn(),
  trimmedContent: validContent,
  contentInvalid: false,
  tagsText: validTags,
  setTagsText: vi.fn(),
  tags: ['technology', 'software-engineering'],
  removeTag: vi.fn(),
  visibility: 'draft',
  setVisibility: vi.fn(),
  handleScheduleClick: vi.fn(),
  openMediumEditor: vi.fn(),
  readyToCopy: true,
  preview: 'Article preview content',
};

const schedulerProps = {
  styles,
  darkMode: false,
  buttonStyle: vi.fn(() => ({})),
  editingSchedule: null,
  today: '2026-12-14',
  scheduledDate: '2026-12-16',
  scheduledTime: '10:00',
  scheduleTimeMin: '',
  handleScheduleDateChange: vi.fn(),
  handleScheduleTimeChange: vi.fn(),
  scheduleAttemptedSave: false,
  scheduledDraft: 'Scheduled article draft',
  scheduleHasDraft: true,
  handleSaveSchedule: vi.fn(),
  editingId: null,
  handleCancelEditing: vi.fn(),
  setActiveTab: vi.fn(),
  savedSchedules: [],
  editMediumSchedule: vi.fn(),
  openMediumEditor: vi.fn(),
  handleDeleteSchedule: vi.fn(),
};

const savedSchedule = {
  id: 'medium-test-1',
  title: validTitle,
  content: validContent,
  tags: ['technology'],
  tagsText: 'Technology',
  canonicalUrl: '',
  visibility: 'draft',
  scheduledDate: '2026-12-16',
  scheduledTime: '10:00',
  scheduledDraft: 'Saved article draft',
};

const fillValidArticle = () => {
  fireEvent.change(screen.getByLabelText(/Article title/i), {
    target: { value: validTitle },
  });

  fireEvent.change(screen.getByLabelText(/Article content/i), {
    target: { value: validContent },
  });

  fireEvent.change(screen.getByLabelText(/Tags/i), {
    target: { value: validTags },
  });
};

beforeEach(() => {
  vi.clearAllMocks();

  useSelector.mockImplementation(selector => selector({ theme: { darkMode: false } }));

  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: vi.fn().mockResolvedValue(undefined),
    },
  });
});

describe('MediumAutoPoster', () => {
  test('renders the Medium auto-poster editor by default', () => {
    render(<MediumAutoPoster />);

    expect(screen.getByTestId('medium-auto-poster')).toBeInTheDocument();
    expect(screen.getByText('Medium Auto-Poster')).toBeInTheDocument();
    expect(screen.getByLabelText(/Article title/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Make Post/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Scheduled Post/i })).toBeInTheDocument();
  });

  test('applies dark mode when enabled', () => {
    useSelector.mockReturnValue(true);

    render(<MediumAutoPoster />);

    expect(screen.getByTestId('medium-auto-poster').className).toMatch(/dark/);
  });

  test('updates the article title', () => {
    render(<MediumAutoPoster />);

    fireEvent.change(screen.getByLabelText(/Article title/i), {
      target: { value: validTitle },
    });

    expect(screen.getByLabelText(/Article title/i)).toHaveValue(validTitle);
  });

  test('updates article content', () => {
    render(<MediumAutoPoster />);

    fireEvent.change(screen.getByLabelText(/Article content/i), {
      target: { value: validContent },
    });

    expect(screen.getByLabelText(/Article content/i)).toHaveValue(validContent);
  });

  test('updates canonical URL', () => {
    render(<MediumAutoPoster />);

    fireEvent.change(screen.getByLabelText(/Canonical URL/i), {
      target: { value: 'https://example.com/article' },
    });

    expect(screen.getByLabelText(/Canonical URL/i)).toHaveValue('https://example.com/article');
  });

  test('shows an error for an invalid canonical URL', () => {
    render(<MediumAutoPoster />);

    fireEvent.change(screen.getByLabelText(/Canonical URL/i), {
      target: { value: 'invalid-url' },
    });

    expect(screen.getByText('Enter a valid HTTP(S) URL.')).toBeInTheDocument();
  });

  test('updates and sanitizes tags', () => {
    render(<MediumAutoPoster />);

    fireEvent.change(screen.getByLabelText(/Tags/i), {
      target: { value: '#Technology, Software Engineering, #AI' },
    });

    expect(screen.getByText('technology')).toBeInTheDocument();
    expect(screen.getByText('software-engineering')).toBeInTheDocument();
    expect(screen.getByText('ai')).toBeInTheDocument();
  });

  test('removes a tag', () => {
    render(<MediumAutoPoster />);

    const tagsInput = screen.getByLabelText('Tags *');

    fireEvent.change(tagsInput, {
      target: { value: 'technology, ai' },
    });

    const removeTechnologyButton = screen.getByLabelText('Remove tag technology');

    expect(removeTechnologyButton).toBeInTheDocument();
    expect(screen.getByLabelText('Remove tag ai')).toBeInTheDocument();

    fireEvent.click(removeTechnologyButton);

    expect(screen.queryByLabelText('Remove tag technology')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Remove tag ai')).toBeInTheDocument();
    expect(tagsInput).toHaveValue('ai');
  });

  test('limits tags to five unique values', () => {
    render(<MediumAutoPoster />);

    fireEvent.change(screen.getByLabelText(/Tags/i), {
      target: {
        value: 'One, Two, Three, Four, Five, Six, One',
      },
    });

    expect(screen.getByText('one')).toBeInTheDocument();
    expect(screen.getByText('five')).toBeInTheDocument();
    expect(screen.queryByText('six')).not.toBeInTheDocument();
  });

  test('updates article visibility', () => {
    render(<MediumAutoPoster />);

    fireEvent.change(screen.getByLabelText(/Article visibility/i), {
      target: { value: 'public' },
    });

    expect(screen.getByLabelText(/Article visibility/i)).toHaveValue('public');
  });

  test('clears all editor fields', () => {
    render(<MediumAutoPoster />);

    fillValidArticle();

    fireEvent.click(screen.getByRole('button', { name: 'Clear fields' }));

    expect(screen.getByLabelText(/Article title/i)).toHaveValue('');
    expect(screen.getByLabelText(/Article content/i)).toHaveValue('');
    expect(screen.getByLabelText(/Tags/i)).toHaveValue('');
    expect(screen.getByLabelText(/Canonical URL/i)).toHaveValue('');
    expect(toast.info).toHaveBeenCalledWith('Editor fields cleared.');
  });

  test('shows validation error when scheduling without a title', () => {
    render(<MediumAutoPoster />);

    fireEvent.click(screen.getByRole('button', { name: 'Schedule this post' }));

    expect(toast.error).toHaveBeenCalledWith('Please enter an article title.');
  });

  test('shows validation error for a short title', () => {
    render(<MediumAutoPoster />);

    fireEvent.change(screen.getByLabelText(/Article title/i), {
      target: { value: 'Short' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Schedule this post' }));

    expect(toast.error).toHaveBeenCalledWith('Title must contain 10-100 characters.');
  });

  test('shows validation error when article content is missing', () => {
    render(<MediumAutoPoster />);

    fireEvent.change(screen.getByLabelText(/Article title/i), {
      target: { value: validTitle },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Schedule this post' }));

    expect(toast.error).toHaveBeenCalledWith('Please enter article content.');
  });

  test('shows validation error for short article content', () => {
    render(<MediumAutoPoster />);

    fireEvent.change(screen.getByLabelText(/Article title/i), {
      target: { value: validTitle },
    });

    fireEvent.change(screen.getByLabelText(/Article content/i), {
      target: { value: 'Too short' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Schedule this post' }));

    expect(toast.error).toHaveBeenCalledWith(
      'Article content must contain at least 50 characters.',
    );
  });

  test('shows validation error when tags are missing', () => {
    render(<MediumAutoPoster />);

    fireEvent.change(screen.getByLabelText(/Article title/i), {
      target: { value: validTitle },
    });

    fireEvent.change(screen.getByLabelText(/Article content/i), {
      target: { value: validContent },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Schedule this post' }));

    expect(toast.error).toHaveBeenCalledWith('Please add at least one tag.');
  });

  test('shows validation error for an invalid URL', () => {
    render(<MediumAutoPoster />);

    fillValidArticle();

    fireEvent.change(screen.getByLabelText(/Canonical URL/i), {
      target: { value: 'not-a-valid-url' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Schedule this post' }));

    expect(toast.error).toHaveBeenCalledWith(
      'Enter a valid HTTP(S) canonical URL or leave it empty.',
    );
  });

  test('moves a valid article to the schedule tab', () => {
    render(<MediumAutoPoster />);

    fillValidArticle();

    fireEvent.click(screen.getByRole('button', { name: 'Schedule this post' }));

    expect(screen.getByText('Schedule Medium Post')).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith('Draft moved to the Schedule tab.');
  });

  test('opens the Medium editor', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    render(<MediumAutoPoster />);

    fireEvent.click(screen.getByRole('button', { name: 'Open Medium editor' }));

    expect(openSpy).toHaveBeenCalledWith(
      'https://medium.com/new-story',
      '_blank',
      'noopener,noreferrer',
    );

    openSpy.mockRestore();
  });

  test('returns to the editor from the schedule tab', () => {
    render(<MediumAutoPoster />);

    fireEvent.click(screen.getByRole('button', { name: /Scheduled Post/i }));

    expect(screen.getByText('Schedule Medium Post')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Back to Make Post' }));

    expect(screen.getByText('Medium Auto-Poster')).toBeInTheDocument();
  });

  test('shows an error when saving without a draft', () => {
    render(<MediumAutoPoster />);

    fireEvent.click(screen.getByRole('button', { name: /Scheduled Post/i }));

    expect(screen.getByRole('button', { name: 'Save scheduled post' })).toBeDisabled();
  });

  test('shows an error when saving without a scheduled date', () => {
    render(<MediumAutoPoster />);

    fillValidArticle();

    fireEvent.click(screen.getByRole('button', { name: 'Schedule this post' }));

    fireEvent.change(screen.getByLabelText(/Scheduled date/i), {
      target: { value: '' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save scheduled post' }));

    expect(toast.error).toHaveBeenCalledWith('Please select a scheduled date.');
  });

  test('shows an error when saving without a scheduled time', () => {
    render(<MediumAutoPoster />);

    fillValidArticle();

    fireEvent.click(screen.getByRole('button', { name: 'Schedule this post' }));

    fireEvent.change(screen.getByLabelText(/Scheduled time/i), {
      target: { value: '' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save scheduled post' }));

    expect(toast.error).toHaveBeenCalledWith('Please select a scheduled time.');
  });

  test('saves a valid scheduled post', () => {
    render(<MediumAutoPoster />);

    fillValidArticle();

    fireEvent.click(screen.getByRole('button', { name: 'Schedule this post' }));

    fireEvent.change(screen.getByLabelText(/Scheduled date/i), {
      target: { value: futureDate() },
    });

    fireEvent.change(screen.getByLabelText(/Scheduled time/i), {
      target: { value: '10:00' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save scheduled post' }));

    expect(toast.success).toHaveBeenCalledWith('Scheduled post saved.');
    expect(screen.getByText('Medium Auto-Poster')).toBeInTheDocument();
  });

  test('edits an existing scheduled post without creating a duplicate', () => {
    render(<MediumAutoPoster />);

    fillValidArticle();

    fireEvent.click(screen.getByRole('button', { name: 'Schedule this post' }));

    fireEvent.change(screen.getByLabelText(/Scheduled date/i), {
      target: { value: futureDate() },
    });

    fireEvent.change(screen.getByLabelText(/Scheduled time/i), {
      target: { value: '10:00' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save scheduled post' }));

    fireEvent.click(screen.getByRole('button', { name: /Scheduled Post/i }));

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));

    fireEvent.change(screen.getByLabelText(/Article title/i), {
      target: { value: 'Updated Medium Article Title' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Schedule this post' }));

    fireEvent.change(screen.getByLabelText(/Scheduled date/i), {
      target: { value: futureDate() },
    });

    fireEvent.change(screen.getByLabelText(/Scheduled time/i), {
      target: { value: '10:00' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Update scheduled post' }));

    expect(toast.success).toHaveBeenCalledWith('Scheduled post updated.');
  });

  test('deletes a saved scheduled post', () => {
    render(<MediumAutoPoster />);

    fillValidArticle();

    fireEvent.click(screen.getByRole('button', { name: 'Schedule this post' }));

    fireEvent.change(screen.getByLabelText(/Scheduled date/i), {
      target: { value: futureDate() },
    });

    fireEvent.change(screen.getByLabelText(/Scheduled time/i), {
      target: { value: '10:00' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save scheduled post' }));

    fireEvent.click(screen.getByRole('button', { name: /Scheduled Post/i }));

    expect(screen.getByText(validTitle)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(screen.queryByText(validTitle)).not.toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith('Scheduled post deleted.');
  });
});

describe('MediumPostEditor', () => {
  test('renders the editor fields and preview', () => {
    render(<MediumPostEditor {...editorProps} />);

    expect(screen.getByText('Medium Auto-Poster')).toBeInTheDocument();
    expect(screen.getByLabelText(/Article title/i)).toHaveValue(validTitle);
    expect(screen.getByLabelText(/Article content/i)).toHaveValue(validContent);
    expect(screen.getByLabelText(/Canonical URL/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Tags/i)).toHaveValue(validTags);
    expect(screen.getByLabelText(/Article visibility/i)).toHaveValue('draft');
    expect(screen.getByText('Article preview')).toBeInTheDocument();
    expect(screen.getByText('Article preview content')).toBeInTheDocument();
  });

  test('calls setTitle when the title changes', () => {
    const setTitle = vi.fn();

    render(<MediumPostEditor {...editorProps} setTitle={setTitle} />);

    fireEvent.change(screen.getByLabelText(/Article title/i), {
      target: { value: 'Updated title' },
    });

    expect(setTitle).toHaveBeenCalledWith('Updated title');
  });

  test('calls setCanonicalUrl when the URL changes', () => {
    const setCanonicalUrl = vi.fn();

    render(<MediumPostEditor {...editorProps} setCanonicalUrl={setCanonicalUrl} />);

    fireEvent.change(screen.getByLabelText(/Canonical URL/i), {
      target: { value: 'https://example.com' },
    });

    expect(setCanonicalUrl).toHaveBeenCalledWith('https://example.com');
  });

  test('calls setContent when the content changes', () => {
    const setContent = vi.fn();

    render(<MediumPostEditor {...editorProps} setContent={setContent} />);

    fireEvent.change(screen.getByLabelText(/Article content/i), {
      target: { value: 'Updated article content' },
    });

    expect(setContent).toHaveBeenCalledWith('Updated article content');
  });

  test('calls setTagsText when tags change', () => {
    const setTagsText = vi.fn();

    render(<MediumPostEditor {...editorProps} setTagsText={setTagsText} />);

    fireEvent.change(screen.getByLabelText(/Tags/i), {
      target: { value: 'Technology, AI' },
    });

    expect(setTagsText).toHaveBeenCalledWith('Technology, AI');
  });

  test('calls removeTag when a tag is removed', () => {
    const removeTag = vi.fn();

    render(<MediumPostEditor {...editorProps} removeTag={removeTag} />);

    fireEvent.click(screen.getByRole('button', { name: 'Remove tag technology' }));

    expect(removeTag).toHaveBeenCalledWith('technology');
  });

  test('calls setVisibility when visibility changes', () => {
    const setVisibility = vi.fn();

    render(<MediumPostEditor {...editorProps} setVisibility={setVisibility} />);

    fireEvent.change(screen.getByLabelText(/Article visibility/i), {
      target: { value: 'public' },
    });

    expect(setVisibility).toHaveBeenCalledWith('public');
  });

  test('calls handleReset when Clear fields is clicked', () => {
    const handleReset = vi.fn();

    render(<MediumPostEditor {...editorProps} handleReset={handleReset} />);

    fireEvent.click(screen.getByRole('button', { name: 'Clear fields' }));

    expect(handleReset).toHaveBeenCalledTimes(1);
  });

  test('calls handleScheduleClick when scheduling is selected', () => {
    const handleScheduleClick = vi.fn();

    render(<MediumPostEditor {...editorProps} handleScheduleClick={handleScheduleClick} />);

    fireEvent.click(screen.getByRole('button', { name: 'Schedule this post' }));

    expect(handleScheduleClick).toHaveBeenCalledTimes(1);
  });

  test('calls openMediumEditor when the Medium button is clicked', () => {
    const openMediumEditor = vi.fn();

    render(<MediumPostEditor {...editorProps} openMediumEditor={openMediumEditor} />);

    fireEvent.click(screen.getByRole('button', { name: 'Open Medium editor' }));

    expect(openMediumEditor).toHaveBeenCalledTimes(1);
  });

  test('disables copying the full draft when the article is invalid', () => {
    render(<MediumPostEditor {...editorProps} readyToCopy={false} />);

    expect(screen.getByRole('button', { name: 'Copy full draft' })).toBeDisabled();
  });

  test('copies the title when Copy title is clicked', () => {
    render(<MediumPostEditor {...editorProps} />);

    fireEvent.click(screen.getByRole('button', { name: 'Copy title' }));

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(validTitle);
  });

  test('clears the title when Clear title is clicked', () => {
    render(<MediumPostEditor {...editorProps} />);

    fireEvent.click(screen.getByRole('button', { name: 'Clear title' }));

    expect(editorProps.setTitle).toHaveBeenCalledWith('');
  });

  test('copies the canonical URL when Copy URL is clicked', () => {
    const props = { ...editorProps, canonicalUrl: 'https://example.com/article' };
    render(<MediumPostEditor {...props} />);

    fireEvent.click(screen.getByRole('button', { name: 'Copy URL' }));

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(props.canonicalUrl);
  });

  test('clears the canonical URL when Clear URL is clicked', () => {
    render(<MediumPostEditor {...editorProps} />);

    fireEvent.click(screen.getByRole('button', { name: 'Clear URL' }));

    expect(editorProps.setCanonicalUrl).toHaveBeenCalledWith('');
  });

  test('copies article content when Copy content is clicked', () => {
    render(<MediumPostEditor {...editorProps} />);

    fireEvent.click(screen.getByRole('button', { name: 'Copy content' }));

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(validContent);
  });

  test('clears article content when Clear content is clicked', () => {
    render(<MediumPostEditor {...editorProps} />);

    fireEvent.click(screen.getByRole('button', { name: 'Clear content' }));

    expect(editorProps.setContent).toHaveBeenCalledWith('');
  });

  test('copies tags when Copy tags is clicked', () => {
    render(<MediumPostEditor {...editorProps} />);

    fireEvent.click(screen.getByRole('button', { name: 'Copy tags' }));

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('technology, software-engineering');
  });

  test('clears tags when Clear tags is clicked', () => {
    render(<MediumPostEditor {...editorProps} />);

    fireEvent.click(screen.getByRole('button', { name: 'Clear tags' }));

    expect(editorProps.setTagsText).toHaveBeenCalledWith('');
  });

  test('copies the complete preview when the draft is valid', () => {
    render(<MediumPostEditor {...editorProps} />);

    fireEvent.click(screen.getByRole('button', { name: 'Copy full draft' }));

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(editorProps.preview);
  });

  test('shows the title hint when the title is empty', () => {
    render(<MediumPostEditor {...editorProps} title="" trimmedTitle="" titleInvalid={false} />);

    expect(screen.getByText('Use at least 10 characters.')).toBeInTheDocument();
  });

  test('shows the content hint when the content is empty', () => {
    render(
      <MediumPostEditor {...editorProps} content="" trimmedContent="" contentInvalid={false} />,
    );

    expect(screen.getByText('Add the main body of your article.')).toBeInTheDocument();
  });

  test('shows the invalid URL message when the canonical URL is invalid', () => {
    render(<MediumPostEditor {...editorProps} urlInvalid />);

    expect(screen.getByText('Enter a valid HTTP(S) URL.')).toBeInTheDocument();
  });

  test('shows the tag hint when no tags are present', () => {
    render(<MediumPostEditor {...editorProps} tags={[]} />);

    expect(screen.getByText('Add comma-separated tags for your article.')).toBeInTheDocument();
  });

  test('shows the tag section as invalid when tag text is entered but no tags are parsed', () => {
    render(<MediumPostEditor {...editorProps} tags={[]} tagsText="invalid tag input" />);

    expect(screen.getByTestId('medium-tags-section')).toHaveClass(styles.invalid);
  });

  test('shows title and content validation messages', () => {
    render(
      <MediumPostEditor
        {...editorProps}
        trimmedTitle="Short"
        titleInvalid
        trimmedContent="Short content"
        contentInvalid
        urlInvalid
      />,
    );

    expect(screen.getByText(/The title must contain 10-100 characters/)).toBeInTheDocument();

    expect(screen.getByText(/Add at least 50 characters of article content/)).toBeInTheDocument();

    expect(screen.getByText('Enter a valid HTTP(S) URL.')).toBeInTheDocument();
  });

  test('shows the empty preview hint when no preview exists', () => {
    render(<MediumPostEditor {...editorProps} preview="" readyToCopy={false} />);

    expect(
      screen.getByText('Your article preview will appear here as you type.'),
    ).toBeInTheDocument();
  });
});

describe('MediumPostScheduler', () => {
  test('renders scheduler fields and actions', () => {
    render(<MediumPostScheduler {...schedulerProps} />);

    expect(screen.getByText('Schedule Medium Post')).toBeInTheDocument();
    expect(screen.getByLabelText(/Scheduled date/i)).toHaveValue('2026-12-16');
    expect(screen.getByLabelText(/Scheduled time/i)).toHaveValue('10:00');
    expect(screen.getByLabelText(/Scheduled draft/i)).toHaveValue('Scheduled article draft');
    expect(screen.getByText('Saved scheduled posts')).toBeInTheDocument();
  });

  test('calls the date change handler', () => {
    const handleScheduleDateChange = vi.fn();

    render(
      <MediumPostScheduler
        {...schedulerProps}
        handleScheduleDateChange={handleScheduleDateChange}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Scheduled date/i), {
      target: { value: '2026-12-20' },
    });

    expect(handleScheduleDateChange).toHaveBeenCalledTimes(1);
  });

  test('calls the time change handler', () => {
    const handleScheduleTimeChange = vi.fn();

    render(
      <MediumPostScheduler
        {...schedulerProps}
        handleScheduleTimeChange={handleScheduleTimeChange}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Scheduled time/i), {
      target: { value: '11:30' },
    });

    expect(handleScheduleTimeChange).toHaveBeenCalledTimes(1);
  });

  test('calls handleSaveSchedule when save is clicked', () => {
    const handleSaveSchedule = vi.fn();

    render(<MediumPostScheduler {...schedulerProps} handleSaveSchedule={handleSaveSchedule} />);

    fireEvent.click(screen.getByRole('button', { name: 'Save scheduled post' }));

    expect(handleSaveSchedule).toHaveBeenCalledTimes(1);
  });

  test('shows the update label when editing a schedule', () => {
    render(
      <MediumPostScheduler
        {...schedulerProps}
        editingId="medium-test-1"
        editingSchedule={savedSchedule}
      />,
    );

    expect(screen.getByRole('button', { name: 'Update scheduled post' })).toBeInTheDocument();

    expect(screen.getByText(/Editing “A Valid Medium Article Title”/)).toBeInTheDocument();
  });

  test('calls handleCancelEditing when backing out of an edit', () => {
    const handleCancelEditing = vi.fn();

    render(
      <MediumPostScheduler
        {...schedulerProps}
        editingId="medium-test-1"
        editingSchedule={savedSchedule}
        handleCancelEditing={handleCancelEditing}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Back to Make Post' }));

    expect(handleCancelEditing).toHaveBeenCalledTimes(1);
  });

  test('returns to Make Post when not editing', () => {
    const setActiveTab = vi.fn();

    render(<MediumPostScheduler {...schedulerProps} setActiveTab={setActiveTab} />);

    fireEvent.click(screen.getByRole('button', { name: 'Back to Make Post' }));

    expect(setActiveTab).toHaveBeenCalledWith('make');
  });

  test('shows an empty state when there are no saved schedules', () => {
    render(<MediumPostScheduler {...schedulerProps} savedSchedules={[]} />);

    expect(screen.getByText(/No scheduled posts yet/)).toBeInTheDocument();
  });

  test('renders saved schedule details', () => {
    render(<MediumPostScheduler {...schedulerProps} savedSchedules={[savedSchedule]} />);

    expect(screen.getByText(validTitle)).toBeInTheDocument();
    expect(screen.getByText(validContent)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open Medium' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });

  test('calls editMediumSchedule for a saved schedule', () => {
    const editMediumSchedule = vi.fn();

    render(
      <MediumPostScheduler
        {...schedulerProps}
        savedSchedules={[savedSchedule]}
        editMediumSchedule={editMediumSchedule}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));

    expect(editMediumSchedule).toHaveBeenCalledWith(savedSchedule);
  });

  test('calls handleDeleteSchedule for a saved schedule', () => {
    const handleDeleteSchedule = vi.fn();

    render(
      <MediumPostScheduler
        {...schedulerProps}
        savedSchedules={[savedSchedule]}
        handleDeleteSchedule={handleDeleteSchedule}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(handleDeleteSchedule).toHaveBeenCalledWith(savedSchedule.id);
  });

  test('calls openMediumEditor from a saved schedule', () => {
    const openMediumEditor = vi.fn();

    render(
      <MediumPostScheduler
        {...schedulerProps}
        savedSchedules={[savedSchedule]}
        openMediumEditor={openMediumEditor}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open Medium' }));

    expect(openMediumEditor).toHaveBeenCalledTimes(1);
  });

  test('shows required date and time errors after a failed save attempt', () => {
    render(
      <MediumPostScheduler
        {...schedulerProps}
        scheduledDate=""
        scheduledTime=""
        scheduleAttemptedSave
      />,
    );

    expect(screen.getByText('Select a date.')).toBeInTheDocument();
    expect(screen.getByText('Select a time.')).toBeInTheDocument();
  });

  test('disables schedule actions when there is no draft', () => {
    render(<MediumPostScheduler {...schedulerProps} scheduledDraft="" scheduleHasDraft={false} />);

    expect(screen.getByRole('button', { name: 'Save scheduled post' })).toBeDisabled();

    expect(screen.getByRole('button', { name: 'Copy scheduled draft' })).toBeDisabled();
  });
});

describe('AutoPosterTabs', () => {
  const tabs = [
    { id: 'make', label: 'Make Post' },
    { id: 'schedule', label: 'Scheduled Post' },
  ];

  test('renders all supplied tabs', () => {
    render(<AutoPosterTabs activeTab="make" setActiveTab={vi.fn()} tabs={tabs} styles={styles} />);

    expect(screen.getByRole('button', { name: 'Make Post' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Scheduled Post' })).toBeInTheDocument();
  });

  test('calls setActiveTab with the selected tab ID', () => {
    const setActiveTab = vi.fn();

    render(
      <AutoPosterTabs activeTab="make" setActiveTab={setActiveTab} tabs={tabs} styles={styles} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Scheduled Post' }));

    expect(setActiveTab).toHaveBeenCalledWith('schedule');
  });

  test('applies the active class to the selected tab', () => {
    render(
      <AutoPosterTabs activeTab="schedule" setActiveTab={vi.fn()} tabs={tabs} styles={styles} />,
    );

    expect(screen.getByRole('button', { name: 'Scheduled Post' })).toHaveClass('active');

    expect(screen.getByRole('button', { name: 'Make Post' })).not.toHaveClass('active');
  });

  test('renders an empty tab list without errors', () => {
    render(<AutoPosterTabs activeTab="make" setActiveTab={vi.fn()} tabs={[]} styles={styles} />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('autoPosterUtils', () => {
  describe('pad', () => {
    test('pads a single-digit value with a leading zero', () => {
      expect(autoPosterUtils.pad(5)).toBe('05');
    });

    test('does not add an extra zero to a two-digit value', () => {
      expect(autoPosterUtils.pad(12)).toBe('12');
    });

    test('converts numeric values to strings', () => {
      expect(autoPosterUtils.pad(0)).toBe('00');
    });
  });

  describe('formatDate', () => {
    test('formats a date as YYYY-MM-DD', () => {
      const date = new Date(2026, 0, 5);

      expect(autoPosterUtils.formatDate(date)).toBe('2026-01-05');
    });

    test('pads single-digit month and day values', () => {
      const date = new Date(2026, 2, 9);

      expect(autoPosterUtils.formatDate(date)).toBe('2026-03-09');
    });
  });

  describe('formatTime', () => {
    test('formats hours and minutes as HH:MM', () => {
      const date = new Date(2026, 0, 1, 9, 5);

      expect(autoPosterUtils.formatTime(date)).toBe('09:05');
    });

    test('formats two-digit hours and minutes', () => {
      const date = new Date(2026, 0, 1, 14, 35);

      expect(autoPosterUtils.formatTime(date)).toBe('14:35');
    });
  });

  describe('formatDateTime', () => {
    test('returns a fallback when the date is missing', () => {
      expect(autoPosterUtils.formatDateTime('')).toBe('Date unavailable');
      expect(autoPosterUtils.formatDateTime(null)).toBe('Date unavailable');
    });

    test('returns the original date when parsing fails', () => {
      expect(autoPosterUtils.formatDateTime('invalid-date')).toBe('invalid-date');
    });

    test('formats a valid date and time', () => {
      const result = autoPosterUtils.formatDateTime('2026-12-16', '10:00');

      expect(result).not.toBe('2026-12-16');
      expect(result).not.toBe('Date unavailable');
    });

    test('formats a valid date without a time', () => {
      const result = autoPosterUtils.formatDateTime('2026-12-16');

      expect(result).not.toBe('2026-12-16');
      expect(result).not.toBe('Date unavailable');
    });
  });

  describe('normalizeScheduleDateTime', () => {
    test('returns a date and time when both values are missing', () => {
      const result = autoPosterUtils.normalizeScheduleDateTime('', '');

      expect(result.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(result.time).toMatch(/^\d{2}:\d{2}$/);
    });

    test('normalizes a past date to today', () => {
      const result = autoPosterUtils.normalizeScheduleDateTime('2000-01-01', '10:00');

      const today = autoPosterUtils.formatDate(new Date());

      expect(result.date).toBe(today);
    });

    test('normalizes a past time on today to the current time', () => {
      const now = new Date();
      const today = autoPosterUtils.formatDate(now);
      const pastTime = '00:00';

      const result = autoPosterUtils.normalizeScheduleDateTime(today, pastTime);

      if (autoPosterUtils.formatTime(now) > pastTime) {
        expect(result.time).toBe(autoPosterUtils.formatTime(now));
      } else {
        expect(result.time).toBe(pastTime);
      }
    });

    test('preserves a future date and its scheduled time', () => {
      const result = autoPosterUtils.normalizeScheduleDateTime('2099-12-31', '15:30');

      expect(result).toEqual({
        date: '2099-12-31',
        time: '15:30',
      });
    });

    test('uses the provided date and time when they are valid', () => {
      const result = autoPosterUtils.normalizeScheduleDateTime('2099-06-15', '11:45');

      expect(result.date).toBe('2099-06-15');
      expect(result.time).toBe('11:45');
    });
  });

  describe('formatExcerpt', () => {
    test('returns short content unchanged', () => {
      expect(autoPosterUtils.formatExcerpt('Short content', 'Fallback')).toBe('Short content');
    });

    test('returns the fallback when content is empty', () => {
      expect(autoPosterUtils.formatExcerpt('', 'Fallback text')).toBe('Fallback text');
    });

    test('truncates content longer than 140 characters', () => {
      const content = 'a'.repeat(150);
      const result = autoPosterUtils.formatExcerpt(content, 'Fallback');

      expect(result).toHaveLength(141);
      expect(result.endsWith('…')).toBe(true);
    });

    test('does not truncate content containing exactly 140 characters', () => {
      const content = 'a'.repeat(140);

      expect(autoPosterUtils.formatExcerpt(content, 'Fallback')).toBe(content);
    });
  });

  describe('copyText', () => {
    test('shows a warning when there is nothing to copy', async () => {
      await autoPosterUtils.copyText('', 'Article title');

      expect(toast.warn).toHaveBeenCalledWith('Nothing to copy for Article title.');
    });

    test('shows a warning when the supplied text contains only whitespace', async () => {
      await autoPosterUtils.copyText('   ', 'Article title');

      expect(toast.warn).toHaveBeenCalledWith('Nothing to copy for Article title.');
    });

    test('copies text and displays a success message', async () => {
      await autoPosterUtils.copyText('Article content', 'Article content');

      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Article content');

      expect(toast.success).toHaveBeenCalledWith('Article content copied to clipboard.');
    });

    test('displays an error when clipboard copying fails', async () => {
      navigator.clipboard.writeText.mockRejectedValueOnce(new Error('Clipboard unavailable'));

      await autoPosterUtils.copyText('Article content', 'Article content');

      expect(toast.error).toHaveBeenCalledWith('Could not copy article content.');
    });
  });

  describe('buttonStyle', () => {
    const palette = {
      primary: '#123456',
      ghostBackground: '#eeeeee',
      ghostText: '#333333',
    };

    test('returns primary button styles', () => {
      const result = autoPosterUtils.buttonStyle('primary', false, palette);

      expect(result).toMatchObject({
        backgroundColor: palette.primary,
        color: '#fff',
        border: 'none',
        borderRadius: '999px',
        cursor: 'pointer',
        fontWeight: 600,
      });
    });

    test('returns light-mode outline styles', () => {
      const result = autoPosterUtils.buttonStyle('outline', false, palette);

      expect(result).toMatchObject({
        backgroundColor: 'transparent',
        color: palette.primary,
        border: `1px solid ${palette.primary}`,
      });
    });

    test('returns dark-mode outline styles', () => {
      const result = autoPosterUtils.buttonStyle('outline', true, palette);

      expect(result).toMatchObject({
        backgroundColor: 'transparent',
        color: '#9bb5ff',
        border: '1px solid #3d4d6d',
      });
    });

    test('returns light-mode default button styles', () => {
      const result = autoPosterUtils.buttonStyle('secondary', false, palette);

      expect(result).toMatchObject({
        backgroundColor: palette.ghostBackground,
        color: palette.ghostText,
      });
    });

    test('returns dark-mode default button styles', () => {
      const result = autoPosterUtils.buttonStyle('secondary', true, palette);

      expect(result).toMatchObject({
        backgroundColor: '#1c2b44',
        color: '#cfd9f8',
      });
    });
  });
});
