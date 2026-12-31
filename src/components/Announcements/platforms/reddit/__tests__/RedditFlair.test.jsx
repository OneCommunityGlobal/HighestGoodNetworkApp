import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { fireEvent, render, screen } from '@testing-library/react';
import { toast } from 'react-toastify';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RedditAutoPoster from '../index';
import { extractFlairSuggestions } from '../Reddithelpers';
import styles from '../Reddit.module.css';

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

function renderRedditPoster(darkMode = false) {
  const store = mockStore({ theme: { darkMode } });
  return render(
    <Provider store={store}>
      <RedditAutoPoster platform="reddit" />
    </Provider>,
  );
}

describe('extractFlairSuggestions', () => {
  it('returns an empty list when both title and body are empty or whitespace', () => {
    expect(extractFlairSuggestions('', '')).toEqual([]);
    expect(extractFlairSuggestions('   ', '   ', 'javascript')).toEqual([]);
  });

  it('returns subreddit-specific flairs including learnprogramming, cscareerquestions, and r/ prefixes', () => {
    expect(extractFlairSuggestions('Weekly post', '', 'learnprogramming')).toEqual([
      'Question',
      'Tutorial',
      'Discussion',
    ]);
    expect(extractFlairSuggestions('Career advice', '', 'cscareerquestions')).toEqual([
      'Question',
      'Discussion',
      'News',
    ]);
    expect(extractFlairSuggestions('Component update', '', 'r/reactjs')).toEqual([
      'Help',
      'Discussion',
      'Showcase',
    ]);
  });

  it('capitalizes fallback keyword suggestions and falls back to General for stop/short words', () => {
    expect(extractFlairSuggestions('Solar permaculture garden', '')).toEqual([
      'Solar',
      'Permaculture',
      'Garden',
    ]);
    expect(extractFlairSuggestions('a an the to', 'is it')).toEqual(['General']);
  });
});

describe('RedditAutoPoster Suggest flair flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('warns when clicking Suggest flair without title or body', () => {
    renderRedditPoster();

    fireEvent.click(screen.getByRole('button', { name: 'Suggest flair' }));

    expect(toast.warning).toHaveBeenCalledWith(
      'Please enter a title or body content first to get flair suggestions.',
    );
    expect(screen.queryByText('Suggested Flairs:')).not.toBeInTheDocument();
  });

  it('suggests flairs, populates input on selection, clears suggestions, and applies dark mode class', () => {
    renderRedditPoster(true);

    fireEvent.change(screen.getByLabelText(/Subreddit/i), {
      target: { value: 'learnprogramming' },
    });
    fireEvent.change(screen.getByLabelText(/Title/i), {
      target: { value: 'Getting started with React hooks' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Suggest flair' }));

    expect(toast.success).toHaveBeenCalledWith('Found 3 flair suggestion(s). Click to select.');
    expect(screen.getByText('Suggested Flairs:')).toBeInTheDocument();

    const tutorialChip = screen.getByRole('button', { name: 'Tutorial' });
    expect(tutorialChip).toHaveClass(styles['reddit-flair-suggestions__chip']);

    fireEvent.click(tutorialChip);
    expect(screen.getByLabelText(/Flair/i)).toHaveValue('Tutorial');

    fireEvent.click(screen.getByRole('button', { name: 'Clear flair' }));
    expect(screen.getByLabelText(/Flair/i)).toHaveValue('');
    expect(screen.queryByText('Suggested Flairs:')).not.toBeInTheDocument();
  });
});
