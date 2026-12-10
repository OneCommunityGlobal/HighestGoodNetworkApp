import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ModalContext } from '~/context/ModalContext';
import ReminderModal from '../ReminderModal';

const renderCard = saveResult => {
  const props = {
    setReminderModal: vi.fn(),
    reminderModal: true,
    updateProfileOnSubmit: vi.fn().mockResolvedValue(saveResult),
    changedAccount: 'Test1 Volunteer',
  };
  const updateModalStatus = vi.fn();
  render(
    <ModalContext.Provider value={{ modalStatus: true, updateModalStatus }}>
      <ReminderModal {...props} />
    </ModalContext.Provider>,
  );
  fireEvent.click(screen.getByText('Save Changes'));
  return { ...props, updateModalStatus };
};

describe('ReminderModal Save Changes', () => {
  it('closes the card and clears the flag once the save starts', async () => {
    const { setReminderModal, updateModalStatus } = renderCard(true);
    await waitFor(() => expect(updateModalStatus).toHaveBeenCalledWith(false));
    expect(setReminderModal).toHaveBeenCalledWith(false);
  });

  it('keeps the card and the flag when the save did not start', async () => {
    const { updateProfileOnSubmit, setReminderModal, updateModalStatus } = renderCard(false);
    await waitFor(() => expect(updateProfileOnSubmit).toHaveBeenCalledTimes(1));
    await Promise.resolve();
    expect(setReminderModal).not.toHaveBeenCalled();
    expect(updateModalStatus).not.toHaveBeenCalled();
  });
});
