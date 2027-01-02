import { Provider } from 'react-redux';
import { combineReducers, createStore } from 'redux';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LessonCard from '../LessonCard';
import lessonsReducer from '~/reducers/bmdashboard/lessonsReducer';

/* eslint-disable testing-library/no-node-access */

vi.mock('../DeleteLessonCardPopUp', () => ({
  default: ({ open, setDeletePopup, deleteLesson, lessonId }) =>
    open ? (
      <div role="dialog" aria-label="Delete lesson card">
        <button
          type="button"
          onClick={() => {
            setDeletePopup(false);
            deleteLesson(lessonId);
          }}
        >
          Confirm delete
        </button>
        <button type="button" onClick={() => setDeletePopup(false)}>
          Cancel delete
        </button>
      </div>
    ) : null,
}));

const baseLesson = {
  _id: 'lesson-1',
  title: 'Safety lesson',
  date: '2026-11-01T12:00:00.000Z',
  content: '<strong>Wear protective equipment.</strong>',
  tags: ['Safety', 'Equipment'],
  author: { id: 'user-1', name: 'Richa' },
  relatedProject: { name: 'Community garden' },
  totalLikes: 3,
  isLiked: false,
};

const createTestStore = ({ lessons = [baseLesson], darkMode = false, userId = 'user-1' } = {}) => {
  const store = createStore(
    combineReducers({
      lessons: lessonsReducer,
      theme: () => ({ darkMode }),
      auth: () => ({ user: { userid: userId } }),
    }),
  );
  store.dispatch({ type: 'GET_BM_LESSONS', payload: lessons });
  return store;
};

const renderCard = ({
  lessons = [baseLesson],
  filteredLessons = lessons,
  onEditLessonSummary = vi.fn().mockResolvedValue(true),
  onDeliteLessonCard = vi.fn(),
  handleLike = vi.fn(),
  ...options
} = {}) => {
  const callbacks = {
    onEditLessonSummary,
    onDeliteLessonCard,
    handleLike,
  };
  const store = createTestStore({ lessons, ...options });
  const view = render(
    <Provider store={store}>
      <LessonCard filteredLessons={filteredLessons} {...callbacks} />
    </Provider>,
  );
  return { ...callbacks, store, ...view };
};

const expandLesson = (title = baseLesson.title) => {
  fireEvent.click(screen.getByText(title));
};

describe('LessonCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the collapsed card with date, tags, and the expand controls', () => {
    renderCard();

    expect(screen.getByText('Safety lesson')).toBeInTheDocument();
    expect(screen.getByText(/Date: Nov-01-26/)).toBeInTheDocument();
    expect(screen.getAllByText('#Safety')).toHaveLength(1);
    expect(screen.getAllByText('#Equipment')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Expand All' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Collapse All' })).toBeInTheDocument();
    expect(screen.queryByText('Wear protective equipment.')).not.toBeInTheDocument();
  });

  it('expands a card and renders parsed content, metadata, and the like action', () => {
    const { handleLike } = renderCard();

    expandLesson();

    expect(screen.getByText('Wear protective equipment.')).toBeInTheDocument();
    expect(screen.getByText('Tags:')).toBeInTheDocument();
    expect(screen.getByText('File:')).toBeInTheDocument();
    expect(screen.getByText('Author: Richa')).toBeInTheDocument();
    expect(screen.getByText('From: Community garden')).toBeInTheDocument();

    const likeButton = screen.getByRole('button', { name: 'Like for Safety lesson' });
    fireEvent.click(likeButton);
    expect(handleLike).toHaveBeenCalledWith('lesson-1', 'user-1');
  });

  it('expands and collapses every card through the bulk controls', () => {
    const secondLesson = {
      ...baseLesson,
      _id: 'lesson-2',
      title: 'Water lesson',
      author: undefined,
      relatedProject: undefined,
      tags: [],
      isLiked: undefined,
      totalLikes: 0,
    };
    renderCard({ lessons: [baseLesson, secondLesson] });

    fireEvent.click(screen.getByRole('button', { name: 'Expand All' }));
    expect(screen.getByText('Author: Richa')).toBeInTheDocument();
    expect(screen.getByText('Author: Unknown')).toBeInTheDocument();
    expect(screen.getByText('From: Unknown Project')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Toggle like for Water lesson' })).toHaveTextContent(
      'Toggle like: 0',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Collapse All' }));
    expect(screen.queryByText('Author: Richa')).not.toBeInTheDocument();
    expect(screen.queryByText('Author: Unknown')).not.toBeInTheDocument();
  });

  it('supports editing, rejects a blank summary, and cancels an edit', async () => {
    const { onEditLessonSummary } = renderCard();
    expandLesson();
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));

    const editor = screen.getByRole('textbox');
    fireEvent.change(editor, { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Summary cannot be empty.')).toBeInTheDocument();
    expect(onEditLessonSummary).not.toHaveBeenCalled();

    fireEvent.change(editor, { target: { value: 'Updated summary' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(onEditLessonSummary).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Updated summary' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(onEditLessonSummary).toHaveBeenCalledWith('lesson-1', 'Updated summary');
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });
  });

  it('keeps the editor open when the save callback reports failure', async () => {
    const onEditLessonSummary = vi.fn().mockResolvedValue(false);
    renderCard({ onEditLessonSummary });
    expandLesson();
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Rejected summary' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(onEditLessonSummary).toHaveBeenCalledWith('lesson-1', 'Rejected summary');
      expect(screen.getByRole('textbox')).toHaveValue('Rejected summary');
    });
  });

  it('opens the delete popup and forwards the lesson id to the delete callback', () => {
    const { onDeliteLessonCard } = renderCard();
    expandLesson();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.getByRole('dialog', { name: 'Delete lesson card' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }));
    expect(onDeliteLessonCard).toHaveBeenCalledWith('lesson-1');
    expect(screen.queryByRole('dialog', { name: 'Delete lesson card' })).not.toBeInTheDocument();
  });

  it('truncates long content and removes stale local state when a lesson is filtered out', () => {
    const longContent = 'Long lesson content '.repeat(100);
    const longLesson = { ...baseLesson, content: longContent };
    const view = renderCard({ lessons: [longLesson], filteredLessons: [longLesson] });
    expandLesson();
    expect(screen.getByText(/Long lesson content/)).toBeInTheDocument();
    expect(screen.getByText(/\.\.\.$/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    view.rerender(
      <Provider store={view.store}>
        <LessonCard
          filteredLessons={[]}
          onEditLessonSummary={vi.fn()}
          onDeliteLessonCard={vi.fn()}
          handleLike={vi.fn()}
        />
      </Provider>,
    );
    expect(
      screen.getByText(
        'No lessons found. Please add lessons to the database or adjust your filters.',
      ),
    ).toBeInTheDocument();
  });

  it('renders dark-mode styles and the empty-list fallback', () => {
    const { container } = renderCard({ lessons: [], filteredLessons: [], darkMode: true });

    expect(container.firstChild.className).toContain('darkNoLessonsFound');
    expect(
      screen.getByText(
        'No lessons found. Please add lessons to the database or adjust your filters.',
      ),
    ).toBeInTheDocument();
  });
});
