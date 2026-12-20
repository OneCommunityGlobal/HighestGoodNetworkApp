import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import JobApplicationDynamicQuestion, {
  getQuestionLabel,
} from '../JobApplicationForm/JobApplicationDynamicQuestion';

function FileUploadField({ id, error, onChange, onClear, required }) {
  return (
    <div>
      <label htmlFor={id}>Upload file</label>
      <input id={id} type="file" required={required} onChange={onChange} />
      {error ? <p role="alert">{error}</p> : null}
      <button type="button" onClick={onClear}>
        Clear file
      </button>
    </div>
  );
}

function renderQuestion(question, overrides = {}) {
  const props = {
    question,
    index: 0,
    formId: 'form-1',
    answer: '',
    fieldError: '',
    questionFile: null,
    questionFileError: '',
    questionFileInputRefs: { current: {} },
    onAnswerChange: vi.fn(),
    onAnswerBlur: vi.fn(),
    onToggleCheckbox: vi.fn(),
    onQuestionFileChange: vi.fn(),
    onClearQuestionFile: vi.fn(),
    isCheckboxOptionChecked: (answer, opt) =>
      Array.isArray(answer) ? answer.includes(opt) : answer === opt,
    FileUploadField,
    ...overrides,
  };
  const view = render(<JobApplicationDynamicQuestion {...props} />);
  return { ...view, props };
}

describe('getQuestionLabel', () => {
  it('prefers cleaned question text and falls back to a numbered label', () => {
    expect(getQuestionLabel({ questionText: '1.) Full Name' }, 0)).toBe('Full Name');
    expect(getQuestionLabel({}, 3)).toBe('Question 4');
  });
});

describe('JobApplicationDynamicQuestion', () => {
  it('renders a required textbox and reports answers', () => {
    const { props } = renderQuestion(
      { questionText: 'Why this role?', questionType: 'textbox', required: true },
      { fieldError: 'This field is required.' },
    );

    expect(screen.getByText('(required)')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('This field is required.');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Mission fit' } });
    expect(props.onAnswerChange).toHaveBeenCalledWith(0, 'Mission fit', 'Why this role?');
  });

  it('renders textarea, date, and unknown-type fallback inputs', () => {
    const { rerender, props } = renderQuestion({
      questionText: 'Tell us more',
      questionType: 'textarea',
    });
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Long answer' } });
    expect(props.onAnswerChange).toHaveBeenCalledWith(0, 'Long answer', 'Tell us more');

    rerender(
      <JobApplicationDynamicQuestion
        {...props}
        question={{ questionText: 'Preferred start date', questionType: 'date' }}
      />,
    );
    fireEvent.change(screen.getByDisplayValue(''), { target: { value: '2026-04-01' } });
    expect(props.onAnswerChange).toHaveBeenCalledWith(0, '2026-04-01', 'Preferred start date');

    rerender(
      <JobApplicationDynamicQuestion
        {...props}
        question={{ questionText: 'Anything else?', questionType: 'custom-widget' }}
      />,
    );
    expect(screen.getByPlaceholderText('Type your response here')).toBeInTheDocument();
  });

  it('renders checkbox, radio, and dropdown choice controls', () => {
    const { rerender, props } = renderQuestion(
      {
        questionText: 'Skills',
        questionType: 'checkbox',
        options: ['React', 'Node'],
      },
      { answer: ['React'] },
    );
    fireEvent.click(screen.getByLabelText(/Node/));
    expect(props.onToggleCheckbox).toHaveBeenCalledWith(0, 'Node');

    rerender(
      <JobApplicationDynamicQuestion
        {...props}
        question={{
          questionText: 'Availability',
          questionType: 'radio',
          options: ['Weekdays', 'Weekends'],
        }}
        answer="Weekdays"
      />,
    );
    fireEvent.click(screen.getByLabelText(/Weekends/));
    expect(props.onAnswerChange).toHaveBeenCalledWith(0, 'Weekends');

    rerender(
      <JobApplicationDynamicQuestion
        {...props}
        question={{
          questionText: 'Timezone',
          questionType: 'dropdown',
          options: ['PST', 'EST'],
        }}
        answer=""
      />,
    );
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'PST' } });
    expect(props.onAnswerChange).toHaveBeenCalledWith(0, 'PST', 'Timezone');
  });

  it('uses radio choices for individual vs organization prompts', () => {
    const { props } = renderQuestion({
      questionText: 'Are you an individual or organization?',
      questionType: 'textbox',
    });
    fireEvent.click(screen.getByLabelText(/Organization/));
    expect(props.onAnswerChange).toHaveBeenCalledWith(
      0,
      'Organization',
      'Are you an individual or organization?',
    );
  });

  it('renders file upload questions through FileUploadField', () => {
    const { props } = renderQuestion({
      questionText: 'Upload a writing sample',
      questionType: 'file',
      required: true,
    });
    fireEvent.change(screen.getByLabelText('Upload file'), {
      target: { files: [new File(['x'], 'sample.pdf', { type: 'application/pdf' })] },
    });
    expect(props.onQuestionFileChange).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Clear file' }));
    expect(props.onClearQuestionFile).toHaveBeenCalledWith(0);
  });
});
