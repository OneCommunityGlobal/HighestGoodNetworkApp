import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import JobFormBuilderNewFieldSection from '../JobFormBuilderNewFieldSection';

function renderSection(overrides = {}) {
  const props = {
    newField: {
      questionText: '',
      questionType: 'textbox',
      options: [],
      isRequired: false,
      required: false,
    },
    setNewField: vi.fn(updater => {
      if (typeof updater === 'function') {
        props.newField = { ...props.newField, ...updater(props.newField) };
      }
    }),
    newFieldErrors: { questionText: '', options: '', newOption: '' },
    setNewFieldErrors: vi.fn(),
    newOption: '',
    setNewOption: vi.fn(),
    onAddOption: vi.fn(),
    onAddField: vi.fn(),
    ...overrides,
  };
  const view = render(<JobFormBuilderNewFieldSection {...props} />);
  return { ...view, props };
}

describe('JobFormBuilderNewFieldSection', () => {
  it('updates the label and clears a label error while typing', () => {
    const { props } = renderSection({
      newFieldErrors: { questionText: 'Field label is required.', options: '', newOption: '' },
    });

    expect(screen.getByRole('alert')).toHaveTextContent('Field label is required.');
    fireEvent.change(screen.getByLabelText('Field Label:'), {
      target: { value: 'Years of experience' },
    });
    expect(props.setNewField).toHaveBeenCalled();
    expect(props.setNewFieldErrors).toHaveBeenCalled();
  });

  it('shows option controls for checkbox fields and wires add actions', () => {
    const { props } = renderSection({
      newField: {
        questionText: 'Skills',
        questionType: 'checkbox',
        options: ['React'],
        isRequired: false,
        required: false,
      },
      newOption: '',
      newFieldErrors: { questionText: '', options: '', newOption: 'Option cannot be empty.' },
    });

    expect(screen.getByText('React')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Add Option:'), { target: { value: 'Node' } });
    expect(props.setNewOption).toHaveBeenCalledWith('Node');
    expect(props.setNewFieldErrors).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Add Option' }));
    expect(props.onAddOption).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Add Field' }));
    expect(props.onAddField).toHaveBeenCalledTimes(1);
  });

  it('resets options when the input type changes and toggles required', () => {
    const { props } = renderSection();

    fireEvent.change(screen.getByLabelText('Input Type:'), { target: { value: 'radio' } });
    expect(props.setNewField).toHaveBeenCalled();
    expect(props.setNewFieldErrors).toHaveBeenCalledWith(expect.any(Function));

    fireEvent.click(screen.getByRole('checkbox', { name: /Required field/i }));
    expect(props.setNewField).toHaveBeenCalled();
  });

  it('shows option validation errors for choice fields', () => {
    renderSection({
      newField: {
        questionText: 'Availability',
        questionType: 'dropdown',
        options: [],
        isRequired: true,
        required: true,
      },
      newFieldErrors: {
        questionText: '',
        options: 'Add at least one option for this field.',
        newOption: '',
      },
    });

    expect(screen.getByRole('alert')).toHaveTextContent('Add at least one option');
  });
});
