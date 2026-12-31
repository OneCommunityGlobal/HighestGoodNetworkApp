import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import moment from 'moment-timezone';
import TimeLogConfirmationModal from '../TimeLogConfirmationModal';

const REASON_10_WORDS = 'Field work made the timer unusable so I logged this manually';
const today = () => moment().format('YYYY-MM-DD');

describe('<TimeLogConfirmationModal />', () => {
  const renderModal = (props = {}) => {
    const handlers = { toggleModal: vi.fn(), onBack: vi.fn(), onSubmit: vi.fn() };
    return { ...render(<TimeLogConfirmationModal isOpen {...handlers} {...props} />), handlers };
  };

  const dateInput = () => screen.getByLabelText('DATE THIS BELONGS ON:');
  const reasonInput = () => screen.getByPlaceholderText('Detailed reason (10-word minimum)');
  const submitButton = () =>
    screen.getByRole('button', { name: "I've added all the specifics, submit!" });

  it('defaults the date to today and caps the picker at today', () => {
    renderModal();
    expect(dateInput()).toHaveValue(today());
    expect(dateInput()).toHaveAttribute('max', today());
  });

  it('disables submit for a date after today even if one is forced in', () => {
    renderModal();
    fireEvent.change(reasonInput(), { target: { value: REASON_10_WORDS } });
    const future = moment().add(1, 'day').format('YYYY-MM-DD');
    fireEvent.change(dateInput(), { target: { value: future } });
    expect(submitButton()).toBeDisabled();
  });

  it('starts blank on a fresh open with no prior draft', () => {
    renderModal();
    expect(reasonInput()).toHaveValue('');
    expect(dateInput()).toHaveValue(today());
  });

  it('pre-fills the reason and date from a previous failed save instead of blanking them', () => {
    renderModal({ initialReason: REASON_10_WORDS, initialDateBelongsOn: '2026-01-15' });
    expect(reasonInput()).toHaveValue(REASON_10_WORDS);
    expect(dateInput()).toHaveValue('2026-01-15');
  });

  it('calls onSubmit with the trimmed reason and chosen date once valid', async () => {
    const { handlers } = renderModal();
    fireEvent.change(reasonInput(), { target: { value: `  ${REASON_10_WORDS}  ` } });
    fireEvent.change(dateInput(), { target: { value: '2026-01-15' } });
    await userEvent.click(submitButton());
    expect(handlers.onSubmit).toHaveBeenCalledWith(REASON_10_WORDS, '2026-01-15');
  });

  it('calls onBack without submitting when "Whoops" is clicked', async () => {
    const { handlers } = renderModal();
    await userEvent.click(screen.getByText('Whoops, take me back to edit this.'));
    expect(handlers.onBack).toHaveBeenCalledTimes(1);
    expect(handlers.onSubmit).not.toHaveBeenCalled();
  });
});
