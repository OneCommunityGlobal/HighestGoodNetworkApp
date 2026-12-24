import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import JobFormDialog from '../JobFormDialog';

beforeEach(() => {
  if (typeof HTMLDialogElement !== 'undefined') {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close() {
      this.open = false;
    };
  }
});

describe('JobFormDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = render(<JobFormDialog open={false} message="Hidden" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows an alert with only a confirm action', () => {
    const onConfirm = vi.fn();
    render(
      <JobFormDialog
        open
        mode="alert"
        title="Notice"
        message="Something happened"
        confirmLabel="Got it"
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Notice' })).toBeInTheDocument();
    expect(screen.getByText('Something happened')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    expect(onConfirm).toHaveBeenCalledWith(true);
  });

  it('confirms and cancels in confirm mode', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <JobFormDialog
        open
        mode="confirm"
        title="Load job form"
        message="Replace questions?"
        confirmLabel="Load form"
        cancelLabel="Cancel"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Load form' }));
    expect(onConfirm).toHaveBeenCalledWith(true);
  });

  it('requires prompt input when configured and returns the trimmed value', () => {
    const onConfirm = vi.fn();
    render(
      <JobFormDialog
        open
        mode="prompt"
        title="Create new job form"
        message="Enter a title"
        confirmLabel="Create"
        inputPlaceholder="Job form title"
        requireInput
        onConfirm={onConfirm}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(screen.getByText('This field is required.')).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();

    const input = screen.getByPlaceholderText('Job form title');
    fireEvent.change(input, { target: { value: '  Grant Writer  ' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onConfirm).toHaveBeenCalledWith('Grant Writer');
  });

  it('applies dark mode class and dismisses on dialog cancel', () => {
    const onCancel = vi.fn();
    render(
      <JobFormDialog open mode="confirm" title="Dark" message="Msg" darkMode onCancel={onCancel} />,
    );
    const dialog = screen.getByRole('dialog', { hidden: true });
    expect(dialog.className).toMatch(/darkMode/);
    fireEvent(dialog, new Event('cancel', { bubbles: true, cancelable: true }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
