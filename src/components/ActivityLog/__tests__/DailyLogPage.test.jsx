import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useSelector } from 'react-redux';
import DailyLogPage from '../DailyLogPage';

vi.mock('react-redux', () => ({
  useSelector: vi.fn(),
}));

const renderDailyLogPage = ({ darkMode = false } = {}) => {
  useSelector.mockImplementation(selector => selector({ theme: { darkMode } }));
  return render(<DailyLogPage />);
};

const getRoleSelector = () => screen.getAllByRole('combobox')[1];

describe('DailyLogPage', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders the educator view with the selected log and its existing feedback and comments', () => {
    renderDailyLogPage();

    expect(screen.getByRole('heading', { name: 'Daily Log System' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'John Doe' })).toBeInTheDocument();
    expect(
      screen.getByText('Completed chapter 3 exercises on geometric proofs.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Great work! Well done. Focus on the deductive reasoning steps.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Please review the feedback before starting chapter 4.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Will do, thank you for the clarity on deductive reasoning.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark as Assisted' })).toBeInTheDocument();
  });

  it('allows an educator to mark and unmark a log as assisted', async () => {
    const user = userEvent;
    renderDailyLogPage();

    await user.click(screen.getByRole('button', { name: 'Mark as Assisted' }));
    expect(screen.getByText('Assisted by: Sarah Connor')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Assisted Tag' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove Assisted Tag' }));
    expect(screen.queryByText('Assisted by: Sarah Connor')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark as Assisted' })).toBeInTheDocument();
  });

  it('allows an educator to submit feedback and a comment for the selected log', async () => {
    const user = userEvent;
    renderDailyLogPage();

    const feedback = screen.getByPlaceholderText(
      'Enter your feedback for the student here, Mr. Smith...',
    );
    await user.type(feedback, 'Keep practicing the next set of proofs.');
    await user.click(screen.getByRole('button', { name: 'Send Feedback' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Feedback submitted for the student.');
    expect(screen.getByText('Keep practicing the next set of proofs.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Update Teacher Feedback' })).toBeInTheDocument();

    const commentInput = screen.getByPlaceholderText(
      'Leave a comment to interact... (As Educator)',
    );
    const commentButton = screen.getByRole('button', { name: 'Comment' });
    expect(commentButton).toBeDisabled();

    await user.type(commentInput, 'I added a follow-up note.');
    await user.click(commentButton);

    expect(screen.getByText('I added a follow-up note.')).toBeInTheDocument();
    expect(commentInput).toHaveValue('');
  });

  it('switches between logs and displays an assisted log without feedback', async () => {
    const user = userEvent;
    renderDailyLogPage();

    const logSelector = screen.getAllByRole('combobox')[0];
    await user.selectOptions(logSelector, '2');

    expect(screen.getByRole('heading', { name: /Jane Doe/ })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Had difficulty logging into the learning platform today. Submitted a ticket.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('No feedback available yet.')).toBeInTheDocument();
    expect(screen.getByText('Assisted by: Sarah Connor')).toBeInTheDocument();
  });

  it('lets a student create a log and returns to the viewer with the new entry selected', async () => {
    const user = userEvent;
    renderDailyLogPage();

    await user.selectOptions(getRoleSelector(), 'Student');
    await user.click(screen.getByRole('button', { name: 'Create New Log' }));

    expect(screen.getByRole('heading', { name: 'Create Daily Log' })).toBeInTheDocument();
    const submitButton = screen.getByRole('button', { name: 'Submit Log' });
    expect(submitButton).toBeDisabled();

    await user.type(screen.getByLabelText('Log Content'), 'Completed a new lesson.');
    await user.selectOptions(screen.getByLabelText('Course/Assignment Selection'), 'Course B');
    await user.type(
      screen.getByLabelText('Notes to Teacher (Optional)'),
      'Please review this lesson.',
    );
    await user.click(submitButton);

    expect(screen.getByRole('alert')).toHaveTextContent('Log entry submitted successfully.');

    await waitFor(
      () =>
        expect(screen.queryByRole('heading', { name: 'Create Daily Log' })).not.toBeInTheDocument(),
      { timeout: 3000 },
    );
    const newLogOption = screen.getAllByRole('option', { name: /John Does Log \(ID:/ })[0];
    await user.selectOptions(screen.getAllByRole('combobox')[0], newLogOption.value);

    expect(screen.getByText('Completed a new lesson.')).toBeInTheDocument();
    expect(screen.getByText('Please review this lesson.')).toBeInTheDocument();
  });

  it('lets support create an assisted log for a learner', async () => {
    const user = userEvent;
    renderDailyLogPage();

    await user.selectOptions(getRoleSelector(), 'Support');
    await user.click(screen.getByRole('button', { name: 'Create New Log' }));
    expect(screen.getByText('Support Member')).toBeInTheDocument();

    await user.type(
      screen.getByLabelText('Log Content'),
      'Reported a platform issue for the learner.',
    );
    await user.click(screen.getByRole('button', { name: 'Submit Log' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Log entry submitted successfully.');
    await waitFor(
      () =>
        expect(screen.queryByRole('heading', { name: 'Create Daily Log' })).not.toBeInTheDocument(),
      { timeout: 3000 },
    );
    const newLogOption = screen.getAllByRole('option', {
      name: /Young Learner Placeholders Log \(ID:/,
    })[0];
    await user.selectOptions(screen.getAllByRole('combobox')[0], newLogOption.value);

    expect(screen.getByText('Young Learner Placeholder')).toBeInTheDocument();
    expect(screen.getByText('Assisted by: Sarah Connor')).toBeInTheDocument();
  });
});
