import React from 'react';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import thunk from 'redux-thunk';
import configureMockStore from 'redux-mock-store';
import {
  authMock,
  userProfileMock,
  userProjectMock,
  rolesMock,
  createProjectTaskProfileAxiosGetMock,
  createTinyMceEditorMock,
} from '../../../../__tests__/mockStates';
import { renderWithProvider } from '../../../../__tests__/utils';
import TimeEntryForm from '../TimeEntryForm';
import { postTimeEntry } from '../../../../actions/timeEntries';

vi.mock('../../../../actions/timeEntries', async () => {
  const actual = await vi.importActual('../../../../actions/timeEntries');
  return {
    __esModule: true,
    ...actual,
    postTimeEntry: vi.fn(() => ({ type: 'MOCK_POST_TIME_ENTRY' })),
  };
});

vi.mock('axios', async () => {
  const actual = await vi.importActual('axios');
  return {
    __esModule: true,
    ...actual,
    get: createProjectTaskProfileAxiosGetMock(userProjectMock, userProfileMock),
  };
});

vi.mock('@tinymce/tinymce-react', () => createTinyMceEditorMock());

const mockStore = configureMockStore([thunk]);

// Already contains 10+ words and a link so the pre-existing notes/link
// validation in validateForm() is satisfied without needing to drive the
// TinyMCE editor's own word-count plugin from a test.
const VALID_NOTES = 'This is a sufficiently detailed description of completed work today https://example.com';

describe('<TimeEntryForm from="TimeLog" new entry/> Intangible Time reason modal', () => {
  let store;
  let toggle;

  beforeEach(() => {
    vi.clearAllMocks();
    toggle = vi.fn();
    store = mockStore({
      auth: authMock,
      userProjects: {
        ...userProjectMock,
        projects: Array.isArray(userProjectMock.projects) ? userProjectMock.projects : [],
      },
      userProfile: userProfileMock,
      role: rolesMock,
      theme: { darkMode: false },
    });
    store.dispatch = vi.fn();
  });

  const renderForm = (isTangible = false, notes = VALID_NOTES) =>
    renderWithProvider(
      <TimeEntryForm
        from="TimeLog"
        edit={false}
        toggle={toggle}
        isOpen
        data={{ isTangible, personId: authMock.user.userid, notes }}
      />,
      { store },
    );

  const selectProjectAndHours = async () => {
    await screen.findByRole('option', { name: 'Select Project/Task' });
    const select = screen.getByLabelText(/project\/task/i);
    const [project] = userProjectMock.projects;
    await userEvent.selectOptions(select, project.projectId);

    const [hours] = screen.getAllByRole('spinbutton');
    fireEvent.change(hours, { target: { value: '1' } });
  };

  // Shared by the tests below that need the modal already open, rather than re-asserting
  // on its own appearance (that's what the "shows the ... modal" test covers).
  const openIntangibleModal = async () => {
    renderForm();
    await selectProjectAndHours();
    await userEvent.click(screen.getByRole('button', { name: /^submit$/i }));
    await screen.findByText('INTANGIBLE TIME REASON');
  };

  it('shows the INTANGIBLE TIME REASON modal instead of submitting when Tangible is unchecked', async () => {
    renderForm();
    await selectProjectAndHours();

    await userEvent.click(screen.getByRole('button', { name: /^submit$/i }));

    expect(await screen.findByText('INTANGIBLE TIME REASON')).toBeInTheDocument();
    expect(postTimeEntry).not.toHaveBeenCalled();
  });

  it('keeps the modal submit button disabled until the reason has 10+ words', async () => {
    await openIntangibleModal();

    const modalSubmit = screen.getByRole('button', {
      name: "I've added all the specifics, submit!",
    });
    expect(modalSubmit).toBeDisabled();

    const reasonInput = screen.getByPlaceholderText('Detailed reason (10-word minimum)');
    fireEvent.change(reasonInput, { target: { value: 'too short' } });
    expect(modalSubmit).toBeDisabled();
  });

  it('appends the reason and date to the bottom of notes and submits once valid', async () => {
    await openIntangibleModal();

    const reasonInput = screen.getByPlaceholderText('Detailed reason (10-word minimum)');
    fireEvent.change(reasonInput, {
      target: { value: 'Field work made the timer unusable so I logged this manually' },
    });
    const dateInput = screen.getByLabelText('DATE THIS BELONGS ON:');
    fireEvent.change(dateInput, { target: { value: '2026-01-15' } });

    const modalSubmit = screen.getByRole('button', {
      name: "I've added all the specifics, submit!",
    });
    expect(modalSubmit).not.toBeDisabled();
    await userEvent.click(modalSubmit);

    await waitFor(() => expect(postTimeEntry).toHaveBeenCalled());
    const [submittedEntry] = postTimeEntry.mock.calls[0];
    expect(submittedEntry.notes).toContain(
      'Reason: Field work made the timer unusable so I logged this manually',
    );
    expect(submittedEntry.notes).toContain('Date this belongs on: Thursday, 15/01/26');
  });

  it('escapes HTML special characters in the reason so they are saved and shown correctly', async () => {
    await openIntangibleModal();

    const reasonInput = screen.getByPlaceholderText('Detailed reason (10-word minimum)');
    fireEvent.change(reasonInput, {
      target: { value: 'Field work <blocked> me & I logged this manually after ten words' },
    });

    const modalSubmit = screen.getByRole('button', {
      name: "I've added all the specifics, submit!",
    });
    expect(modalSubmit).not.toBeDisabled();
    await userEvent.click(modalSubmit);

    await waitFor(() => expect(postTimeEntry).toHaveBeenCalled());
    const [submittedEntry] = postTimeEntry.mock.calls[0];
    expect(submittedEntry.notes).toContain(
      'Reason: Field work &lt;blocked&gt; me &amp; I logged this manually after ten words',
    );
    // Unescaped, "<blocked>" would be parsed as an (unknown) HTML tag and the text inside it
    // silently dropped when rendered - this confirms it was actually escaped, not just present.
    expect(submittedEntry.notes).not.toContain('<blocked>');
  });

  it('returns to the form without submitting when "Whoops, take me back to edit this." is clicked', async () => {
    await openIntangibleModal();

    await userEvent.click(screen.getByText('Whoops, take me back to edit this.'));

    await waitFor(() =>
      expect(screen.queryByText('INTANGIBLE TIME REASON')).not.toBeInTheDocument(),
    );
    expect(postTimeEntry).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/project\/task/i)).toBeInTheDocument();
  });

  it('validates the rest of the form before opening the reason popup, instead of after', async () => {
    const NOTES_MISSING_LINK =
      'This note is long enough to clear the word count but it has no reference link at all';
    renderForm(false, NOTES_MISSING_LINK);
    await selectProjectAndHours();

    await userEvent.click(screen.getByRole('button', { name: /^submit$/i }));

    // Missing link fails validateForm, so the reminder modal opens and the reason
    // popup is never shown - the user is never asked for a reason on a form that
    // is going to fail validation anyway.
    await screen.findByText(/Reminder/i);
    expect(screen.queryByText('INTANGIBLE TIME REASON')).not.toBeInTheDocument();
    expect(postTimeEntry).not.toHaveBeenCalled();
  });

  it('reopens the popup pre-filled with the previous reason and date after a save fails, without duplicating them once it succeeds', async () => {
    renderForm();
    await selectProjectAndHours();

    await userEvent.click(screen.getByRole('button', { name: /^submit$/i }));
    await screen.findByText('INTANGIBLE TIME REASON');
    fireEvent.change(screen.getByPlaceholderText('Detailed reason (10-word minimum)'), {
      target: { value: 'Field work made the timer unusable so I logged this manually' },
    });
    fireEvent.change(screen.getByLabelText('DATE THIS BELONGS ON:'), {
      target: { value: '2026-01-15' },
    });
    await userEvent.click(
      screen.getByRole('button', { name: "I've added all the specifics, submit!" }),
    );

    // The mocked save attempt does not resolve with a successful status, so it is
    // treated as a failed save: the popup closes but the form is not reset.
    await waitFor(() => expect(postTimeEntry).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(screen.queryByText('INTANGIBLE TIME REASON')).not.toBeInTheDocument(),
    );
    expect(screen.getByLabelText(/project\/task/i)).toBeInTheDocument();

    // Resubmitting reopens the popup - it must come back pre-filled, not blank.
    await userEvent.click(screen.getByRole('button', { name: /^submit$/i }));
    await screen.findByText('INTANGIBLE TIME REASON');
    expect(screen.getByPlaceholderText('Detailed reason (10-word minimum)')).toHaveValue(
      'Field work made the timer unusable so I logged this manually',
    );
    expect(screen.getByLabelText('DATE THIS BELONGS ON:')).toHaveValue('2026-01-15');

    await userEvent.click(
      screen.getByRole('button', { name: "I've added all the specifics, submit!" }),
    );

    await waitFor(() => expect(postTimeEntry).toHaveBeenCalledTimes(2));
    const [submittedEntry] = postTimeEntry.mock.calls[1];
    expect(submittedEntry.notes.match(/Reason:/g)).toHaveLength(1);
    expect(submittedEntry.notes.match(/Date this belongs on:/g)).toHaveLength(1);
  });

  it('does not show the modal when the entry is already Tangible (checkbox behavior unaffected)', async () => {
    renderForm(true);
    await selectProjectAndHours();

    await userEvent.click(screen.getByRole('button', { name: /^submit$/i }));

    expect(screen.queryByText('INTANGIBLE TIME REASON')).not.toBeInTheDocument();
    await waitFor(() => expect(postTimeEntry).toHaveBeenCalled());
  });
});
