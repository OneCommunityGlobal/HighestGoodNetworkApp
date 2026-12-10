/* eslint-disable react/button-has-type */
import styles from './PermissionsManagement.module.css';
import { ModalContext } from '~/context/ModalContext';
import { useContext } from 'react';

function ReminderModal({
  setReminderModal,
  reminderModal,
  updateProfileOnSubmit,
  changedAccount,
  darkMode,
  children,
}) {
  const { modalStatus, updateModalStatus } = useContext(ModalContext);

  return (
    <div
      className={`${styles['ContainerReminder']} ${
        darkMode ? styles['ContainerReminderDark'] : ''
      }`}
    >
      <div className={styles['ReminderTitle']}>
        <h2>Remember to Save Your Changes!</h2>
      </div>
      <div className={`${styles['ReminderBody']} ${darkMode ? 'text-light' : ''}`}>
        <span>
          Please log out and log back in to your account, {changedAccount} to apply the changes.
        </span>
        {children}
      </div>
      <div className={styles['ReminderButton']}>
        <button
          onClick={async e => {
            // A save that did not start (e.g. a missing permission) keeps the card and the flag
            if ((await updateProfileOnSubmit(e)) === false) return;
            setReminderModal(!reminderModal);
            updateModalStatus(!modalStatus);
          }}
        >
          Save Changes
        </button>

        <button onClick={() => updateModalStatus(!modalStatus)}>Close</button>
      </div>
    </div>
  );
}

export default ReminderModal;
