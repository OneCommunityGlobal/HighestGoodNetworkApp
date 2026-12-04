import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import FeedbackActivityModal from './FeedbackActivityModal';
import styles from './FeedbackActivityModal.module.css';

describe('FeedbackActivityModal', () => {
  const renderModal = (onSubmit, initialFeedback) =>
    render(
      <FeedbackActivityModal
        isOpen
        onClose={vi.fn()}
        onSubmit={onSubmit}
        eventId="507f1f77bcf86cd799439011"
        name="Ada Lovelace"
        email="ada@example.com"
        initialFeedback={initialFeedback}
      />,
    );

  it('visually marks the selected stars after a rating is clicked', () => {
    renderModal(vi.fn());

    fireEvent.click(screen.getByLabelText('Rate 4 stars'));

    expect(screen.getByLabelText('Rate 3 stars')).toHaveClass(styles.starFilled);
    expect(screen.getByLabelText('Rate 4 stars')).toHaveClass(styles.starFilled);
    expect(screen.getByLabelText('Rate 5 stars')).not.toHaveClass(styles.starFilled);
  });

  it('restores the saved rating when the modal is reopened', () => {
    renderModal(vi.fn(), { rating: 3, comments: 'Saved feedback' });

    expect(screen.getByLabelText('Rate 3 stars')).toHaveClass(styles.starFilled);
    expect(screen.getByLabelText('Rate 4 stars')).not.toHaveClass(styles.starFilled);
  });

  it.each([4, 5])('submits a %i-star rating without a comment', async rating => {
    const onSubmit = vi.fn().mockResolvedValue({ _id: 'saved-feedback' });
    renderModal(onSubmit);

    fireEvent.click(screen.getByLabelText(`Rate ${rating} star${rating > 1 ? 's' : ''}`));
    fireEvent.click(screen.getByText('Submit Feedback'));

    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: '507f1f77bcf86cd799439011',
        rating,
        comments: '',
      }),
    );
    expect(screen.getByText(/Thank you for submitting/)).toBeInTheDocument();
  });

  it.each([1, 2, 3])('rejects a %i-star rating without a comment', rating => {
    const onSubmit = vi.fn();
    renderModal(onSubmit);

    fireEvent.click(screen.getByLabelText(`Rate ${rating} star${rating > 1 ? 's' : ''}`));
    fireEvent.click(screen.getByText('Submit Feedback'));

    expect(screen.getByText('Comments are required for ratings of 1–3 stars.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('keeps the draft and shows an error when persistence fails', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('network failure'));
    renderModal(onSubmit);

    fireEvent.click(screen.getByLabelText('Rate 5 stars'));
    fireEvent.change(screen.getByPlaceholderText('The event was...'), {
      target: { value: 'Great event' },
    });
    fireEvent.click(screen.getByText('Submit Feedback'));

    await vi.waitFor(() => expect(screen.getByText(/Unable to save/)).toBeInTheDocument());
    expect(screen.getByPlaceholderText('The event was...')).toHaveValue('Great event');
    expect(screen.queryByText(/Thank you for submitting/)).not.toBeInTheDocument();
  });
});
