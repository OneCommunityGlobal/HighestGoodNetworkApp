import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CreateLogForm from '../CreateLogForm';
import styles from '../styles/CreateLogForm.module.css';

const mockStore = darkMode => ({
  getState: () => ({ theme: { darkMode } }),
  subscribe: () => () => {},
  dispatch: vi.fn(),
});

const renderForm = (props = {}, darkMode = false) => {
  const defaultProps = {
    userRole: 'Student',
    currentUserName: 'Richa',
    setViewMode: vi.fn(),
    handleAddLog: vi.fn(),
  };

  return render(
    <Provider store={mockStore(darkMode)}>
      <CreateLogForm {...defaultProps} {...props} />
    </Provider>,
  );
};

describe('CreateLogForm', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-17T20:00:00.000Z'));
  });

  it('renders the default form for a student and disables empty submission', () => {
    renderForm();

    expect(screen.getByRole('heading', { name: 'Create Daily Log' })).toBeInTheDocument();
    expect(screen.getByText(/currently acting as/i)).toHaveTextContent('Student');
    expect(screen.getByLabelText('Log Content')).toHaveValue('');
    expect(screen.getByLabelText('Course/Assignment Selection')).toHaveValue('Course A');
    expect(screen.getByLabelText('Notes to Teacher (Optional)')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Submit Log' })).toBeDisabled();
  });

  it('shows a validation error when the form is submitted without log content', () => {
    renderForm();

    fireEvent.submit(screen.getByLabelText('Log Content').form);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Log Content is required to submit a log entry.',
    );
  });

  it('clears the validation error when the user edits a field', () => {
    renderForm();
    fireEvent.submit(screen.getByLabelText('Log Content').form);

    fireEvent.change(screen.getByLabelText('Log Content'), {
      target: { value: 'Completed the daily activity.' },
    });

    expect(
      screen.queryByText('Log Content is required to submit a log entry.'),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit Log' })).toBeEnabled();
  });

  it('submits a student log with selected course, notes, and expected metadata', () => {
    const handleAddLog = vi.fn();
    const setViewMode = vi.fn();
    renderForm({ handleAddLog, setViewMode });

    fireEvent.change(screen.getByLabelText('Log Content'), {
      target: { value: 'Completed the daily activity.' },
    });
    fireEvent.change(screen.getByLabelText('Course/Assignment Selection'), {
      target: { value: 'Course B' },
    });
    fireEvent.change(screen.getByLabelText('Notes to Teacher (Optional)'), {
      target: { value: 'Please review my notes.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit Log' }));

    expect(handleAddLog).toHaveBeenCalledWith({
      id: expect.any(Number),
      submittedBy: 'Richa',
      role: 'Student',
      timestamp: '2026-12-17T20:00:00.000Z',
      logContent: 'Completed the daily activity.',
      course: 'Course B',
      notesToTeacher: 'Please review my notes.',
      assistedBy: null,
      studentName: 'Richa',
      studentRole: expect.any(String),
      teacher: expect.any(String),
      teacherFeedback: null,
      comments: [],
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Log entry submitted successfully.');
    expect(screen.getByRole('button', { name: 'Submitting...' })).toBeDisabled();
    expect(screen.getByLabelText('Log Content')).toHaveValue('');

    vi.advanceTimersByTime(2000);
    expect(setViewMode).toHaveBeenCalledWith('viewer');
    expect(screen.getByRole('button', { name: 'Submit Log' })).toHaveTextContent('Submit Log');
  });

  it('creates support-member metadata and uses N/A for blank notes', () => {
    const handleAddLog = vi.fn();
    renderForm({ userRole: 'Support', handleAddLog });

    expect(screen.getByText(/currently acting as/i)).toHaveTextContent('Support Member');
    fireEvent.change(screen.getByLabelText('Log Content'), {
      target: { value: 'Helped a student with the activity.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit Log' }));

    expect(handleAddLog).toHaveBeenCalledWith(
      expect.objectContaining({
        submittedBy: 'Richa',
        role: 'Support',
        notesToTeacher: 'N/A',
        assistedBy: { name: 'Richa', role: 'Support' },
        studentName: 'Young Learner Placeholder',
        studentRole: 'Unknown Grade',
        teacher: 'Educator to be assigned',
      }),
    );
  });

  it('applies the dark-mode class when the Redux theme enables dark mode', () => {
    const { container } = renderForm({}, true);

    // The dark-mode class is applied to the wrapper rather than an accessible element.
    // eslint-disable-next-line testing-library/no-node-access
    expect(container.firstChild).toHaveClass(styles.darkMode);
  });
});
