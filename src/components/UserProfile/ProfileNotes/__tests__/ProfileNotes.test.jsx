import axios from 'axios';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import ProfileNotes from '../ProfileNotes';

vi.mock('axios', () => ({
  default: { get: vi.fn(), post: vi.fn() },
  isCancel: vi.fn(() => false),
}));

const fixture = {
  _id: 'note-1',
  body: 'Helped onboard the team.',
  classification: 'positive',
  createdBy: { firstName: 'Avery', lastName: 'Ng' },
  createdAt: '2026-12-09T00:00:00Z',
  revision: 1,
  acknowledgedRevision: 0,
};

function mockRequests(canEdit) {
  axios.get.mockImplementation(async url => ({
    data: url.endsWith('/summary')
      ? { hasNotes: true, unreadClassification: 'positive', canEdit }
      : { notes: [fixture], nextCursor: null },
  }));
  axios.post.mockResolvedValue({});
}

beforeEach(() => vi.clearAllMocks());

test('requires transparency confirmation before creating a note', async () => {
  mockRequests(true);
  render(<ProfileNotes subjectId="profile-1" darkMode={false} isSubject={false} />);
  fireEvent.click(await screen.findByRole('button', { name: /unread positive note/i }));
  const dialog = await screen.findByRole('dialog', { name: 'Work-history notes', exact: true });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Add note' }));
  fireEvent.change(within(dialog).getByLabelText('Note'), { target: { value: 'A new note' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Submit' }));
  expect(axios.post).not.toHaveBeenCalled();
  expect(within(dialog).getByText(/committed to transparency/i)).toHaveFocus();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Edit' }));
  expect(within(dialog).getByRole('textbox', { name: 'Note' })).toHaveFocus();
  expect(within(dialog).getByRole('textbox', { name: 'Note' })).toHaveValue('A new note');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Submit' }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'I Understand, Proceed' }));
  await waitFor(() =>
    expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/profile-1\/notes$/), {
      body: 'A new note',
      classification: 'neutral',
      confirmed: true,
    }),
  );
});

test('opens read-only notes for the subject and acknowledges the displayed revision', async () => {
  mockRequests(false);
  render(<ProfileNotes subjectId="profile-1" darkMode isSubject />);
  fireEvent.click(screen.getByRole('button', { name: 'Work-history notes' }));
  const dialog = await screen.findByRole('dialog', { name: 'Work-history notes', exact: true });
  expect(await within(dialog).findByText(fixture.body)).toBeInTheDocument();
  expect(
    within(dialog).queryByRole('button', { name: /add note|edit note|delete note/i }),
  ).not.toBeInTheDocument();
  await waitFor(() =>
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringMatching(/\/profile-1\/notes\/read$/),
      { notes: [{ id: 'note-1', revision: 1 }] },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    ),
  );
});
