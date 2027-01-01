import styles from './EventPage.module.css';

function EventDescriptionPanel({
  darkMode,
  description,
  descriptionError,
  descriptionPosted,
  onDescriptionChange,
  onPostDescription,
}) {
  return (
    <div className={styles.eventDescription}>
      <textarea
        className={`${styles.textarea} ${darkMode ? styles.inputDark : ''}`}
        value={description}
        onChange={onDescriptionChange}
        placeholder="Enter event description..."
      />
      {descriptionError && (
        <p className={`${styles.errorText} ${darkMode ? styles.errorTextDark : ''}`}>
          {descriptionError}
        </p>
      )}
      {descriptionPosted && (
        <p className={`${styles.successText} ${darkMode ? styles.successTextDark : ''}`}>
          Description is ready. It will be saved once the event API is connected.
        </p>
      )}
      <div className={styles.mediaUploadContainer}>
        <button
          type="button"
          className={`${styles.postBtn} ${darkMode ? styles.postBtnDark : ''}`}
          onClick={onPostDescription}
        >
          Post Description
        </button>
      </div>
    </div>
  );
}

export default EventDescriptionPanel;
