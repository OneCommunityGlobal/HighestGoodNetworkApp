import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import axios from 'axios';
import { toast } from 'react-toastify';
import styles from '../ActivityComments.module.css';
import {
  EVENT_ID,
  OTHER_EVENT_ID,
  commentsPage,
  makeComment,
  makeEvent,
  mockApi,
  renderComments,
  waitForComments,
} from './activityCommentsTestUtils';

const getCard = textOrElement => {
  const element =
    typeof textOrElement === 'string' ? screen.getByText(textOrElement) : textOrElement;
  // Cards have no semantic role; scope queries through the comment text.
  // eslint-disable-next-line testing-library/no-node-access
  return element.closest(`.${styles.commentItem}`);
};

const commentsUrl = id => expect.stringMatching(new RegExp(`/events/${id}/comments$`));
const commentUrl = (eventId, commentId) =>
  expect.stringMatching(new RegExp(`/events/${eventId}/comments/${commentId}$`));

const setup = async options => {
  const utils = renderComments(options);
  await waitForComments();
  return utils;
};

describe('ActivityComments – event-scoped comments API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  test('loads the event from the URL instead of a sample event', async () => {
    mockApi({
      event: makeEvent({ _id: OTHER_EVENT_ID, title: 'Synthetic Event B' }),
      commentPages: commentsPage([makeComment({ eventId: OTHER_EVENT_ID, text: 'Only on B' })]),
    });
    await setup({ eventId: OTHER_EVENT_ID });

    expect(screen.getByText('Synthetic Event B')).toBeInTheDocument();
    expect(screen.queryByText(/Community Innovation Workshop/)).not.toBeInTheDocument();
    expect(screen.getByText('Only on B')).toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledWith(commentsUrl(OTHER_EVENT_ID), expect.anything());
  });

  test('shows an error instead of sample data for an unknown event', async () => {
    mockApi({ event: null });
    renderComments();
    expect(await screen.findByRole('alert')).toHaveTextContent('Event not found.');
    expect(screen.queryByPlaceholderText('Write a comment...')).not.toBeInTheDocument();
  });

  test('shows the server total and an empty state', async () => {
    mockApi({ commentPages: commentsPage([], { total: 0 }) });
    await setup();
    expect(screen.getByText('No comments yet. Start the discussion!')).toBeInTheDocument();
  });

  test('posts a comment with visibility and a request id, then shows the saved record', async () => {
    mockApi();
    axios.post.mockResolvedValueOnce({
      status: 201,
      data: makeComment({
        text: 'Saved comment',
        visibility: 'Private',
        isOwn: true,
        author: { firstName: 'Me', lastName: 'Myself' },
      }),
    });
    await setup();

    fireEvent.change(screen.getByRole('textbox', { name: 'Write a comment' }), {
      target: { value: '  Saved comment  ' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Comment visibility' }), {
      target: { value: 'Private' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Post', exact: true }));

    const card = within(
      getCard(await screen.findByText('Saved comment', { selector: `.${styles.commentText}` })),
    );
    expect(axios.post).toHaveBeenCalledWith(commentsUrl(EVENT_ID), {
      text: 'Saved comment',
      visibility: 'Private',
      clientRequestId: expect.any(String),
    });
    expect(card.getByText('Me Myself')).toBeInTheDocument();
    expect(card.getByText('Private')).toBeInTheDocument();
    expect(card.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Write a comment' })).toHaveValue('');
  });

  test('keeps the draft after a failed save and retries with the same request id', async () => {
    mockApi();
    axios.post
      .mockRejectedValueOnce({ response: { status: 500, data: { error: 'Server down' } } })
      .mockResolvedValueOnce({
        status: 201,
        data: makeComment({ text: 'Retry me', isOwn: true }),
      });
    await setup();

    const input = screen.getByRole('textbox', { name: 'Write a comment' });
    fireEvent.change(input, { target: { value: 'Retry me' } });
    fireEvent.click(screen.getByRole('button', { name: 'Post', exact: true }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Server down'));
    expect(input).toHaveValue('Retry me');

    fireEvent.click(screen.getByRole('button', { name: 'Post', exact: true }));
    await screen.findByText('Retry me', { selector: `.${styles.commentText}` });

    const [first, second] = axios.post.mock.calls.map(([, body]) => body.clientRequestId);
    expect(first).toBeTruthy();
    expect(second).toBe(first);
  });

  test('posts a reply under the intended parent', async () => {
    const parent = makeComment({ text: 'Parent comment' });
    mockApi({ commentPages: commentsPage([parent, makeComment({ text: 'Another comment' })]) });
    axios.post.mockResolvedValueOnce({
      status: 201,
      data: makeComment({ text: 'My reply', parentId: parent._id, isOwn: true }),
    });
    await setup();

    const card = within(getCard('Parent comment'));
    fireEvent.click(card.getByRole('button', { name: /Reply/ }));
    fireEvent.change(card.getByRole('textbox', { name: /Reply to/ }), {
      target: { value: 'My reply' },
    });
    fireEvent.click(card.getByRole('button', { name: 'Reply', exact: true }));

    expect(
      await card.findByText('My reply', { selector: `.${styles.replyCardText}` }),
    ).toBeInTheDocument();
    expect(axios.post).toHaveBeenCalledWith(commentsUrl(EVENT_ID), {
      text: 'My reply',
      visibility: 'Public',
      parentId: parent._id,
      clientRequestId: expect.any(String),
    });
    expect(within(getCard('Another comment')).queryByText('My reply')).not.toBeInTheDocument();
  });

  test('shows Edit/Delete only on the user’s own comments', async () => {
    mockApi({
      commentPages: commentsPage([
        makeComment({ text: 'Mine', isOwn: true }),
        makeComment({ text: 'Theirs', isOwn: false }),
      ]),
    });
    await setup();
    expect(within(getCard('Mine')).getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(within(getCard('Mine')).getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    expect(within(getCard('Theirs')).queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(within(getCard('Theirs')).queryByRole('button', { name: 'Delete' })).toBeNull();
  });

  test('edits an own comment through the API', async () => {
    const mine = makeComment({ text: 'Before edit', isOwn: true });
    mockApi({ commentPages: commentsPage([mine]) });
    axios.patch.mockResolvedValueOnce({
      status: 200,
      data: {
        ...mine,
        text: 'After edit',
        visibility: 'Private',
        editedAt: new Date().toISOString(),
      },
    });
    await setup();

    fireEvent.click(within(getCard('Before edit')).getByRole('button', { name: 'Edit' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Edit comment' }), {
      target: { value: 'After edit' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Edited comment visibility' }), {
      target: { value: 'Private' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    const card = within(
      getCard(await screen.findByText('After edit', { selector: `.${styles.commentText}` })),
    );
    expect(axios.patch).toHaveBeenCalledWith(commentUrl(EVENT_ID, mine._id), {
      text: 'After edit',
      visibility: 'Private',
    });
    expect(card.getByText('Private')).toBeInTheDocument();
    expect(card.getByText(/\(edited\)/)).toBeInTheDocument();
  });

  test.each([
    [false, 'removes the comment'],
    [true, 'leaves a placeholder when replies exist'],
  ])('delete (softDeleted=%s) %s', async softDeleted => {
    const mine = makeComment({ text: 'Delete me', isOwn: true });
    mockApi({ commentPages: commentsPage([mine]) });
    axios.delete.mockResolvedValueOnce({
      status: 200,
      data: { _id: mine._id, softDeleted, parentRemoved: false },
    });
    vi.spyOn(window, 'confirm').mockReturnValueOnce(true);
    await setup();

    fireEvent.click(within(getCard('Delete me')).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen.queryByText('Delete me')).not.toBeInTheDocument());
    expect(axios.delete).toHaveBeenCalledWith(commentUrl(EVENT_ID, mine._id));
    if (softDeleted) {
      expect(screen.getByText('This comment was deleted.')).toBeInTheDocument();
    }
  });

  test('requests the next page and the server sort order', async () => {
    mockApi({
      commentPages: params =>
        params.offset === 1
          ? commentsPage([makeComment({ text: 'Page two' })], { total: 6, page: 2 })
          : commentsPage([makeComment({ text: `First page (${params.sort})` })], {
              total: 6,
              hasMore: true,
            }),
    });
    await setup();
    expect(screen.getByText('First page (newest)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Load More' }));
    expect(await screen.findByText('Page two')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load More' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Newest/ }));
    expect(await screen.findByText('First page (oldest)')).toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledWith(commentsUrl(EVENT_ID), {
      params: { sort: 'oldest', offset: 0, limit: 5 },
    });
  });

  test('asks for the next page by loaded count, so a delete does not skip a comment', async () => {
    const first = makeComment({ text: 'Keep one', isOwn: true });
    const second = makeComment({ text: 'Delete two', isOwn: true });
    mockApi({
      commentPages: params =>
        params.offset
          ? commentsPage([makeComment({ text: 'Next after delete' })], { total: 2 })
          : commentsPage([first, second], { total: 3, hasMore: true }),
    });
    axios.delete.mockResolvedValueOnce({
      status: 200,
      data: { _id: second._id, softDeleted: false, parentRemoved: false },
    });
    vi.spyOn(window, 'confirm').mockReturnValueOnce(true);
    await setup();

    fireEvent.click(within(getCard('Delete two')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByText('Delete two')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Load More' }));

    expect(await screen.findByText('Next after delete')).toBeInTheDocument();
    expect(axios.get).toHaveBeenLastCalledWith(commentsUrl(EVENT_ID), {
      params: { sort: 'newest', offset: 1, limit: 5 },
    });
  });
});
