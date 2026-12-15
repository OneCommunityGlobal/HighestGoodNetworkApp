import React from 'react';
import classNames from 'classnames';
import { formatDateTime, formatExcerpt, copyText } from '../../shared/autoPosterUtils';

const ScheduleActionButton = ({ label, variant, buttonStyle, darkMode, onClick, disabled }) => (
  <button
    type="button"
    style={buttonStyle(variant, darkMode)}
    onClick={onClick}
    disabled={disabled}
  >
    {label}
  </button>
);

const SavedScheduleActions = ({
  item,
  styles,
  buttonStyle,
  darkMode,
  editMediumSchedule,
  openMediumEditor,
  handleDeleteSchedule,
}) => {
  const actions = [
    {
      label: 'Edit',
      variant: 'ghost',
      onClick: () => editMediumSchedule(item),
    },
    {
      label: 'Copy',
      variant: 'outline',
      onClick: () => copyText(item.scheduledDraft, 'Scheduled draft'),
    },
    {
      label: 'Open Medium',
      variant: 'outline',
      onClick: openMediumEditor,
    },
    {
      label: 'Delete',
      variant: 'ghost',
      onClick: () => handleDeleteSchedule(item.id),
    },
  ];

  return (
    <div className={styles.savedActions}>
      {actions.map(action => (
        <ScheduleActionButton
          key={action.label}
          {...action}
          buttonStyle={buttonStyle}
          darkMode={darkMode}
        />
      ))}
    </div>
  );
};

const SavedScheduleItem = ({
  item,
  styles,
  editingId,
  buttonStyle,
  darkMode,
  editMediumSchedule,
  openMediumEditor,
  handleDeleteSchedule,
}) => (
  <article
    className={classNames(styles.savedItem, {
      [styles.savedItemActive]: item.id === editingId,
    })}
  >
    <div className={styles.savedHeader}>
      <h4 className={styles.savedTitle}>{item.title || 'Untitled article'}</h4>
      <span className={styles.savedMeta}>
        {formatDateTime(item.scheduledDate, item.scheduledTime)}
      </span>
    </div>

    <p className={styles.savedExcerpt}>{formatExcerpt(item.content, 'No content captured.')}</p>

    <SavedScheduleActions
      item={item}
      styles={styles}
      buttonStyle={buttonStyle}
      darkMode={darkMode}
      editMediumSchedule={editMediumSchedule}
      openMediumEditor={openMediumEditor}
      handleDeleteSchedule={handleDeleteSchedule}
    />
  </article>
);

const SavedScheduleList = ({
  styles,
  buttonStyle,
  savedSchedules,
  editingId,
  darkMode,
  editMediumSchedule,
  openMediumEditor,
  handleDeleteSchedule,
}) => (
  <div className={styles.savedList}>
    {savedSchedules.length === 0 ? (
      <p className={styles.empty}>No scheduled posts yet. Save one to see it listed here.</p>
    ) : (
      savedSchedules.map(item => (
        <SavedScheduleItem
          key={item.id}
          item={item}
          styles={styles}
          editingId={editingId}
          buttonStyle={buttonStyle}
          darkMode={darkMode}
          editMediumSchedule={editMediumSchedule}
          openMediumEditor={openMediumEditor}
          handleDeleteSchedule={handleDeleteSchedule}
        />
      ))
    )}
  </div>
);

const MediumPostScheduler = ({
  styles,
  darkMode,
  buttonStyle,
  editingSchedule,
  today,
  scheduledDate,
  scheduledTime,
  scheduleTimeMin,
  handleScheduleDateChange,
  handleScheduleTimeChange,
  scheduleAttemptedSave,
  scheduledDraft,
  scheduleHasDraft,
  handleSaveSchedule,
  editingId,
  handleCancelEditing,
  setActiveTab,
  savedSchedules,
  editMediumSchedule,
  openMediumEditor,
  handleDeleteSchedule,
}) => {
  const handleBack = editingId ? handleCancelEditing : () => setActiveTab('make');

  return (
    <div className={styles.schedulerGrid}>
      <section className={classNames(styles.card, styles.schedulerCard)}>
        <h3>Schedule Medium Post</h3>

        <p>
          Save a local schedule entry for your article. This demo does not publish automatically at
          the selected time.
        </p>

        {editingSchedule && (
          <p className={styles.schedulerNote}>
            Editing “{editingSchedule.title || 'Untitled article'}”. Saving will update the existing
            entry.
          </p>
        )}

        <div className={styles.scheduleControls}>
          <div className={styles.scheduleField}>
            <label htmlFor="medium-schedule-date">Scheduled date *</label>
            <input
              id="medium-schedule-date"
              type="date"
              min={today}
              value={scheduledDate}
              onChange={handleScheduleDateChange}
              className={styles.input}
              aria-invalid={scheduleAttemptedSave && !scheduledDate}
            />
            {scheduleAttemptedSave && !scheduledDate && (
              <p className={styles.error}>Select a date.</p>
            )}
          </div>

          <div className={styles.scheduleField}>
            <label htmlFor="medium-schedule-time">Scheduled time *</label>
            <input
              id="medium-schedule-time"
              type="time"
              min={scheduleTimeMin}
              value={scheduledTime}
              onChange={handleScheduleTimeChange}
              className={styles.input}
              aria-invalid={scheduleAttemptedSave && !scheduledTime}
            />
            {scheduleAttemptedSave && !scheduledTime && (
              <p className={styles.error}>Select a time.</p>
            )}
          </div>
        </div>

        <label htmlFor="medium-schedule-draft">Scheduled draft</label>
        <textarea
          id="medium-schedule-draft"
          value={scheduledDraft}
          readOnly
          rows={9}
          className={classNames(styles.input, styles.schedulerTextarea)}
          placeholder="Choose Schedule this post in Make Post to load your draft."
        />

        <div className={styles.schedulerActions}>
          <ScheduleActionButton
            label={editingId ? 'Update scheduled post' : 'Save scheduled post'}
            variant="primary"
            buttonStyle={buttonStyle}
            darkMode={darkMode}
            onClick={handleSaveSchedule}
            disabled={!scheduleHasDraft}
          />

          <ScheduleActionButton
            label="Copy scheduled draft"
            variant="ghost"
            buttonStyle={buttonStyle}
            darkMode={darkMode}
            onClick={() => copyText(scheduledDraft, 'Scheduled draft')}
            disabled={!scheduleHasDraft}
          />

          <ScheduleActionButton
            label="Back to Make Post"
            variant="outline"
            buttonStyle={buttonStyle}
            darkMode={darkMode}
            onClick={handleBack}
          />
        </div>
      </section>

      <section className={classNames(styles.card, styles.savedCard)}>
        <h3>Saved scheduled posts</h3>

        <p className={styles.hint}>
          Edit a saved draft, copy it, or open Medium to submit it manually.
        </p>

        <SavedScheduleList
          styles={styles}
          buttonStyle={buttonStyle}
          savedSchedules={savedSchedules}
          editingId={editingId}
          darkMode={darkMode}
          editMediumSchedule={editMediumSchedule}
          openMediumEditor={openMediumEditor}
          handleDeleteSchedule={handleDeleteSchedule}
        />
      </section>
    </div>
  );
};

export default MediumPostScheduler;
