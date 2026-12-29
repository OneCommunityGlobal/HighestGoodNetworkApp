import axios from 'axios';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import ProfileNotes from '../ProfileNotes';
import ProfileNotesTrigger from '../ProfileNotesTrigger';

vi.mock('axios', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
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

beforeEach(() => vi.resetAllMocks());

test('requires transparency confirmation before creating a note', async () => {
  mockRequests(true);
  render(<ProfileNotes subjectId="profile-1" darkMode={false} isSubject={false} />);
  fireEvent.click(await screen.findByRole('button', { name: /unread positive note/i }));
  const dialog = await screen.findByRole('dialog', { name: 'Work History Notes', exact: true });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Add note' }));
  fireEvent.change(within(dialog).getByLabelText('Note'), { target: { value: 'A new note' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Submit' }));
  expect(axios.post.mock.calls.filter(([url]) => !url.endsWith('/read'))).toEqual([]);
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
  const dialog = await screen.findByRole('dialog', { name: 'Work History Notes', exact: true });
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

test('an Owner can inspect the audit and delete a note without another author’s edit control', async () => {
  mockRequests(false);
  axios.get.mockImplementation(async url => {
    if (url.endsWith('/summary')) {
      return { data: { hasNotes: true, canDelete: true, hasDeletedNotes: true } };
    }
    if (url.endsWith('/audit')) {
      return {
        data: {
          notes: [
            {
              ...fixture,
              body: 'Synthetic retired note',
              deletedAt: fixture.createdAt,
              deletedBy: { firstName: 'Synthetic', lastName: 'Owner' },
            },
          ],
          nextCursor: null,
        },
      };
    }
    return { data: { notes: [fixture], nextCursor: null } };
  });
  render(<ProfileNotes subjectId="profile-1" darkMode isSubject />);
  fireEvent.click(screen.getByRole('button', { name: 'Work-history notes' }));
  const dialog = await screen.findByRole('dialog', { name: 'Work History Notes', exact: true });
  expect(await within(dialog).findByRole('button', { name: 'Delete note' })).toBeInTheDocument();
  expect(within(dialog).queryByRole('button', { name: 'Edit note' })).not.toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'View deleted notes' }));
  expect(await within(dialog).findByText('Synthetic retired note')).toBeInTheDocument();
  expect(within(dialog).getByText(/deleted by synthetic owner/i)).toBeInTheDocument();
});

const endpoint = expect.stringMatching(/\/profile-1\/notes$/);
const versionedEndpoint = expect.stringMatching(/\/profile-1\/notes\/note-1$/);
const authored = { ...fixture, canEdit: true, acknowledgedRevision: 1 };
const secondNote = {
  ...authored,
  _id: 'note-2',
  body: 'Another team note',
  classification: 'negative',
};

function respond({ summary = {}, list, audit } = {}) {
  axios.get.mockImplementation(async (url, options) => {
    if (url.endsWith('/summary')) {
      return { data: { hasNotes: true, canEdit: true, ...summary } };
    }
    if (url.endsWith('/audit')) return { data: await audit(options.params.before) };
    return { data: list ? await list(options.params) : { notes: [authored] } };
  });
  axios.post.mockResolvedValue({});
}

async function openNotes(props = {}) {
  render(<ProfileNotes subjectId="profile-1" {...props} />);
  fireEvent.click(await screen.findByRole('button', { name: /^work-history notes/i }));
  return screen.findByRole('dialog', { name: 'Work History Notes' });
}

function fillDraft(body, classification) {
  fireEvent.change(screen.getByRole('textbox', { name: 'Note' }), { target: { value: body } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Classification' }), {
    target: { value: classification },
  });
}

function proceed() {
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  fireEvent.click(screen.getByRole('button', { name: 'I Understand, Proceed' }));
}

test('saves the edited classification and current revision, then shows updated attribution', async () => {
  const edited = {
    ...authored,
    body: 'Tested the onboarding checklist',
    classification: 'neutral',
    revision: 2,
    acknowledgedRevision: 2,
    editedBy: { firstName: 'Avery', lastName: 'Ng' },
    updatedAt: '2026-12-10T00:00:00Z',
  };
  let notes = [authored, { ...secondNote, canEdit: false }];
  respond({ list: () => ({ notes }) });
  axios.patch.mockImplementation(async () => {
    notes = [edited];
  });
  const dialog = within(await openNotes());
  fireEvent.click(await dialog.findByRole('button', { name: 'Edit note' }));
  expect(dialog.getByRole('textbox', { name: 'Note' })).toHaveValue(authored.body);
  expect(dialog.getByRole('combobox', { name: 'Classification' })).toHaveValue('positive');
  fillDraft(edited.body, 'neutral');
  proceed();
  expect(await dialog.findByText(edited.body)).toBeInTheDocument();
  expect(dialog.getByText(/Edited by Avery Ng/)).toBeInTheDocument();
  expect(axios.patch).toHaveBeenCalledWith(versionedEndpoint, {
    body: edited.body,
    classification: 'neutral',
    revision: 1,
    confirmed: true,
  });
});

test('cancels blank drafts and discarded confirmations without creating a note', async () => {
  respond();
  const dialog = within(await openNotes());
  fireEvent.click(dialog.getByRole('button', { name: 'Add note' }));
  expect(dialog.getByRole('button', { name: 'Submit' })).toBeDisabled();
  fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
  expect(await dialog.findByText(authored.body)).toBeInTheDocument();
  fireEvent.click(dialog.getByRole('button', { name: 'Add note' }));
  fillDraft('Discard this draft', 'negative');
  fireEvent.click(dialog.getByRole('button', { name: 'Submit' }));
  const discard = dialog.getByRole('button', { name: 'Nevermind, Delete' });
  expect(discard).toHaveClass('btn-danger');
  fireEvent.click(discard);
  await waitFor(() => expect(dialog.getByRole('button', { name: 'Add note' })).toHaveFocus());
  expect(await dialog.findByText(authored.body)).toBeInTheDocument();
  expect(axios.post).not.toHaveBeenCalled();
});

test('only deletes after Owner confirmation and reloads the active list', async () => {
  let notes = [authored];
  respond({ summary: { canEdit: false, canDelete: true }, list: () => ({ notes }) });
  axios.delete.mockImplementation(async () => {
    notes = [];
  });
  const dialog = within(await openNotes({ isSubject: true }));
  fireEvent.click(await dialog.findByRole('button', { name: 'Delete note' }));
  expect(dialog.getByText(/It will no longer be visible/)).toHaveFocus();
  fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
  expect(axios.delete).not.toHaveBeenCalled();
  fireEvent.click(await dialog.findByRole('button', { name: 'Delete note' }));
  fireEvent.click(dialog.getByRole('button', { name: 'Delete note' }));
  expect(await dialog.findByText('No notes to display.')).toBeInTheDocument();
  expect(axios.delete).toHaveBeenCalledWith(versionedEndpoint, { data: { revision: 1 } });
});

test('paginates notes, restarts from the newest page, and clears the cursor when filtering', async () => {
  respond({
    list: ({ classification, before }) => {
      if (classification === 'negative' || before) return { notes: [secondNote] };
      return { notes: [authored], nextCursor: 'older-page' };
    },
  });
  const dialog = within(await openNotes());
  fireEvent.click(await dialog.findByRole('button', { name: 'Older notes' }));
  expect(await dialog.findByText(secondNote.body)).toBeInTheDocument();
  fireEvent.click(dialog.getByRole('button', { name: 'Newest notes' }));
  expect(await dialog.findByText(authored.body)).toBeInTheDocument();
  fireEvent.click(dialog.getByRole('button', { name: 'Older notes' }));
  expect(await dialog.findByText(secondNote.body)).toBeInTheDocument();
  fireEvent.change(dialog.getByRole('combobox', { name: 'Filter notes' }), {
    target: { value: 'negative' },
  });
  await waitFor(() =>
    expect(axios.get).toHaveBeenLastCalledWith(endpoint, {
      params: { classification: 'negative', before: null },
      signal: expect.any(AbortSignal),
    }),
  );
  expect(await dialog.findByText(secondNote.body)).toBeInTheDocument();
  expect(dialog.queryByRole('button', { name: 'Newest notes' })).not.toBeInTheDocument();
});

test('shows an audit error, retries, appends older entries and returns focus to the audit button', async () => {
  const deleted = {
    ...authored,
    body: 'First retained note',
    deletedAt: authored.createdAt,
    deletedBy: { firstName: 'Synthetic', lastName: 'Owner' },
  };
  const older = {
    ...deleted,
    _id: 'old-deleted',
    body: 'Older retained note',
    editedBy: { firstName: 'Synthetic', lastName: 'Editor' },
    updatedAt: authored.createdAt,
  };
  const audit = vi
    .fn()
    .mockRejectedValueOnce(new Error('Unavailable'))
    .mockResolvedValueOnce({ notes: [deleted], nextCursor: 'audit-cursor' })
    .mockResolvedValueOnce({ notes: [older] });
  respond({ summary: { canDelete: true, hasDeletedNotes: true }, audit });
  const dialog = within(await openNotes());
  fireEvent.click(dialog.getByRole('button', { name: 'View deleted notes' }));
  expect(await dialog.findByRole('alert')).toHaveTextContent('Unable to load the deletion audit.');
  fireEvent.click(dialog.getByRole('button', { name: 'View deleted notes' }));
  expect(await dialog.findByRole('heading', { name: 'Deleted notes' })).toHaveFocus();
  fireEvent.click(dialog.getByRole('button', { name: 'Older deleted notes' }));
  expect(await dialog.findByText(older.body)).toBeInTheDocument();
  expect(dialog.getByText(deleted.body)).toBeInTheDocument();
  expect(dialog.getByText(/Edited by Synthetic Editor/)).toBeInTheDocument();
  expect(audit).toHaveBeenLastCalledWith('audit-cursor');
  fireEvent.click(dialog.getByRole('button', { name: 'Back to notes' }));
  await waitFor(() =>
    expect(dialog.getByRole('button', { name: 'View deleted notes' })).toHaveFocus(),
  );
  expect(dialog.queryByText(deleted.body)).not.toBeInTheDocument();
});

test('retries a failed note-list request from the visible error control', async () => {
  const list = vi
    .fn()
    .mockRejectedValueOnce(new Error('Temporary outage'))
    .mockResolvedValueOnce({ notes: [authored] });
  respond({ list });
  const dialog = within(await openNotes());
  expect(await dialog.findByRole('alert')).toHaveTextContent('Unable to load work-history notes.');
  fireEvent.click(dialog.getByRole('button', { name: 'Refresh' }));
  expect(await dialog.findByText(authored.body)).toBeInTheDocument();
  expect(dialog.queryByRole('alert')).not.toBeInTheDocument();
});

test.each([
  [409, 'This note has changed. Close the draft and refresh the list before retrying.'],
  [500, 'Unable to save the note change. Please try again.'],
])('retains an edited draft when saving returns %s', async (status, message) => {
  respond();
  axios.patch.mockRejectedValueOnce({ response: { status } });
  const dialog = within(await openNotes());
  fireEvent.click(await dialog.findByRole('button', { name: 'Edit note' }));
  fillDraft('Keep this edit', 'negative');
  proceed();
  expect(await dialog.findByRole('alert')).toHaveTextContent(message);
  fireEvent.click(dialog.getByRole('button', { name: 'Edit' }));
  expect(dialog.getByRole('textbox', { name: 'Note' })).toHaveValue('Keep this edit');
  expect(dialog.getByRole('combobox', { name: 'Classification' })).toHaveValue('negative');
});

test('keeps an unread note visible when acknowledging its revision fails', async () => {
  respond({ list: () => ({ notes: [fixture] }) });
  axios.post.mockRejectedValueOnce(new Error('Read receipt failed'));
  const dialog = within(await openNotes());
  expect(await dialog.findByRole('alert')).toHaveTextContent(
    'Unable to update the unread indicator.',
  );
  expect(dialog.getByText(fixture.body)).toBeInTheDocument();
});

test('refreshes the summary when focus returns and hides notes after access is revoked', async () => {
  respond();
  render(<ProfileNotes subjectId="profile-1" />);
  const trigger = await screen.findByRole('button', { name: 'Work-history notes', exact: true });
  expect(trigger).toBeVisible();
  axios.get.mockRejectedValueOnce({ response: { status: 403 } });
  fireEvent(window, new Event('focus'));
  await waitFor(() => expect(trigger).not.toBeInTheDocument());
});

test('closing the dialog restores focus and resets the active filter for the next opening', async () => {
  respond({
    list: ({ classification }) => ({ notes: [classification ? secondNote : authored] }),
  });
  render(<ProfileNotes subjectId="profile-1" />);
  const trigger = await screen.findByRole('button', { name: 'Work-history notes' });
  trigger.focus();
  fireEvent.click(trigger);
  const dialog = within(await screen.findByRole('dialog', { name: 'Work History Notes' }));
  fireEvent.change(dialog.getByRole('combobox', { name: 'Filter notes' }), {
    target: { value: 'negative' },
  });
  expect(await dialog.findByText(secondNote.body)).toBeInTheDocument();
  fireEvent.click(dialog.getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(trigger).toHaveFocus();
  fireEvent.click(trigger);
  expect(await screen.findByText(authored.body)).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Filter notes' })).toHaveValue('');
});

test('shows the severity badge until the viewer has read all notes', () => {
  const { rerender } = render(
    <ProfileNotesTrigger hasNotes unreadClassification="negative" onOpen={vi.fn()} />,
  );
  const unread = screen.getByRole('button', { name: /unread negative note/i });
  expect(unread).toHaveAttribute('data-all-read', 'false');
  expect(within(unread).getByText('!')).toHaveAttribute('data-classification', 'negative');

  rerender(<ProfileNotesTrigger hasNotes onOpen={vi.fn()} />);
  const read = screen.getByRole('button', { name: 'Work-history notes' });
  expect(read).toHaveAttribute('data-all-read', 'true');
  expect(read).toHaveAccessibleDescription('All notes read');
  expect(read).toHaveAttribute('title', 'Work History Notes, click for details');

  rerender(<ProfileNotesTrigger hasNotes={false} onOpen={vi.fn()} />);
  expect(read).toHaveAttribute('data-all-read', 'false');
  expect(within(read).queryByText('All notes read')).not.toBeInTheDocument();
});
