import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import styles from '../ActivityComments.module.css';
import {
  commentsPage,
  makeComment,
  mockApi,
  renderComments,
  waitForComments,
} from './activityCommentsTestUtils';

// Cards have no semantic role; scope queries through the uniquely identified comment text.
// eslint-disable-next-line testing-library/no-node-access
const getCard = text => screen.getByText(text).closest(`.${styles.commentItem}`);

const commentTexts = [
  'First synthetic comment',
  'Second synthetic comment',
  'Third synthetic comment',
];

const expectCommentVotes = (text, upvotes, downvotes, vote = null) => {
  const card = within(getCard(text));
  expect(card.getByRole('button', { name: 'Upvote comment' })).toHaveAttribute(
    'aria-pressed',
    String(vote === 'up'),
  );
  expect(card.getByRole('button', { name: 'Downvote comment' })).toHaveAttribute(
    'aria-pressed',
    String(vote === 'down'),
  );
  expect(
    within(card.getByRole('button', { name: 'Upvote comment' })).getByText(String(upvotes)),
  ).toBeInTheDocument();
  expect(
    within(card.getByRole('button', { name: 'Downvote comment' })).getByText(String(downvotes)),
  ).toBeInTheDocument();
};

const setup = async (options = {}) => {
  const utils = renderComments(options);
  await waitForComments();
  return utils;
};

describe('ActivityComments interactions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    document.body.classList.remove('dark-mode', 'bm-dashboard-dark');
    document.documentElement.classList.remove('dark-mode');
    mockApi({ commentPages: commentsPage(commentTexts.map(text => makeComment({ text }))) });
  });

  afterEach(() => {
    document.body.classList.remove('dark-mode', 'bm-dashboard-dark');
    document.documentElement.classList.remove('dark-mode');
  });

  test('uses the semantic vote button classes and updates both counts', async () => {
    await setup();
    const upvoteButtons = screen.getAllByRole('button', { name: 'Upvote comment' });
    const downvoteButtons = screen.getAllByRole('button', { name: 'Downvote comment' });

    expect(upvoteButtons).toHaveLength(3);
    expect(downvoteButtons).toHaveLength(3);
    upvoteButtons.forEach(button => expect(button).toHaveClass(styles.upvoteBtn));
    downvoteButtons.forEach(button => expect(button).toHaveClass(styles.downvoteBtn));
    expectCommentVotes(commentTexts[0], 0, 0);
    const card = within(getCard(commentTexts[0]));
    fireEvent.click(card.getByRole('button', { name: 'Upvote comment' }));
    fireEvent.click(card.getByRole('button', { name: 'Downvote comment' }));
    expectCommentVotes(commentTexts[0], 0, 1, 'down');
  });

  test.each([
    ['up', 'Upvote comment', 'Downvote comment', 1, 0, 0, 1, 'down'],
    ['down', 'Downvote comment', 'Upvote comment', 0, 1, 1, 0, 'up'],
  ])(
    'selects, undoes and switches a %s vote',
    async (vote, name, opposite, up, down, switchedUp, switchedDown, switchedVote) => {
      await setup();
      const card = within(getCard(commentTexts[0]));
      expectCommentVotes(commentTexts[0], 0, 0);
      fireEvent.click(card.getByRole('button', { name }));
      expectCommentVotes(commentTexts[0], up, down, vote);
      fireEvent.click(card.getByRole('button', { name }));
      expectCommentVotes(commentTexts[0], 0, 0);
      fireEvent.click(card.getByRole('button', { name }));
      expectCommentVotes(commentTexts[0], up, down, vote);
      fireEvent.click(card.getByRole('button', { name: opposite }));
      expectCommentVotes(commentTexts[0], switchedUp, switchedDown, switchedVote);
      fireEvent.click(card.getByRole('button', { name: opposite }));
      expectCommentVotes(commentTexts[0], 0, 0);
    },
  );

  test.each([
    ['Upvote comment', 1, 0, 'up'],
    ['Downvote comment', 0, 1, 'down'],
  ])('undoes %s on a newly posted comment back to zero', async (name, up, down, vote) => {
    const text = 'A new comment for voting';
    axios.post.mockResolvedValueOnce({
      status: 201,
      data: makeComment({ text, isOwn: true, author: { firstName: 'Me', lastName: 'Myself' } }),
    });
    await setup();
    fireEvent.change(screen.getByRole('textbox', { name: 'Write a comment' }), {
      target: { value: text },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Post', exact: true }));
    await screen.findByText(text);
    expectCommentVotes(text, 0, 0);
    const card = within(getCard(text));
    fireEvent.click(card.getByRole('button', { name }));
    expectCommentVotes(text, up, down, vote);
    fireEvent.click(card.getByRole('button', { name }));
    expectCommentVotes(text, 0, 0);
  });

  test('keeps votes across tabs but resets them on remount', async () => {
    const { unmount } = await setup();
    fireEvent.click(
      within(getCard(commentTexts[0])).getByRole('button', { name: 'Upvote comment' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Feedback', exact: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Comment', exact: true }));
    expectCommentVotes(commentTexts[0], 1, 0, 'up');
    unmount();
    await setup();
    expectCommentVotes(commentTexts[0], 0, 0);
  });

  test.each([false, true])(
    'toggles Helpful without changing other reviews (darkMode=%s)',
    async darkMode => {
      await setup({ darkMode });
      fireEvent.click(screen.getByRole('button', { name: 'Feedback', exact: true }));
      const helpfulButton = text => within(getCard(text)).getByRole('button', { name: 'Helpful' });
      const sarah = /This was an absolutely fantastic event!/;
      const expectHelpfulCounts = (count, pressed) => {
        expect(helpfulButton(sarah)).toHaveAttribute('aria-pressed', String(pressed));
        expect(helpfulButton(/Really enjoyed the event overall/)).toHaveAttribute(
          'aria-pressed',
          'false',
        );
        expect(helpfulButton(/The event was okay/)).toHaveAttribute('aria-pressed', 'false');
        expect(within(helpfulButton(sarah)).getByText(String(count))).toBeInTheDocument();
        expect(
          within(helpfulButton(/Really enjoyed the event overall/)).getByText('8'),
        ).toBeInTheDocument();
        expect(within(helpfulButton(/The event was okay/)).getByText('3')).toBeInTheDocument();
      };

      expectHelpfulCounts(12, false);
      fireEvent.click(helpfulButton(sarah));
      expectHelpfulCounts(13, true);
      fireEvent.click(helpfulButton(sarah));
      expectHelpfulCounts(12, false);
    },
  );

  test('restores Helpful selection and count after remounting', async () => {
    const { unmount } = await setup();
    const openFeedback = () =>
      fireEvent.click(screen.getByRole('button', { name: 'Feedback', exact: true }));
    const helpfulButton = () =>
      within(getCard(/This was an absolutely fantastic event!/)).getByRole('button', {
        name: 'Helpful',
      });

    openFeedback();
    fireEvent.click(helpfulButton());
    expect(helpfulButton()).toHaveAttribute('aria-pressed', 'true');
    expect(within(helpfulButton()).getByText('13')).toBeInTheDocument();
    unmount();

    await setup();
    openFeedback();
    expect(helpfulButton()).toHaveAttribute('aria-pressed', 'true');
    expect(within(helpfulButton()).getByText('13')).toBeInTheDocument();
    fireEvent.click(helpfulButton());
    expect(helpfulButton()).toHaveAttribute('aria-pressed', 'false');
    expect(within(helpfulButton()).getByText('12')).toBeInTheDocument();
  });

  test.each([
    ['Upvote comment', 1, 0],
    ['Downvote comment', 0, 1],
  ])('%s changes only the selected comment', async (buttonName, up, down) => {
    await setup();
    fireEvent.click(within(getCard(commentTexts[0])).getByRole('button', { name: buttonName }));
    expectCommentVotes(commentTexts[0], up, down, buttonName === 'Upvote comment' ? 'up' : 'down');
    expectCommentVotes(commentTexts[1], 0, 0);
    expectCommentVotes(commentTexts[2], 0, 0);
  });

  test('keeps vote buttons under the global dark-mode selector chain', async () => {
    await setup({ darkMode: true });

    await waitFor(() => {
      expect(document.body).toHaveClass('dark-mode', 'bm-dashboard-dark');
    });

    screen
      .getAllByRole('button', { name: 'Upvote comment' })
      .forEach(button => expect(button).toHaveClass(styles.upvoteBtn));
    screen
      .getAllByRole('button', { name: 'Downvote comment' })
      .forEach(button => expect(button).toHaveClass(styles.downvoteBtn));
  });
});
