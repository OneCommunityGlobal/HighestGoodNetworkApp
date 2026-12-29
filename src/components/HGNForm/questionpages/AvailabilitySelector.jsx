import React from 'react';
import { AVAILABILITY_DAYS, AVAILABILITY_TIMES, formatTimeLabel } from '~/utils/hgnAvailability';
import styles from '../styles/AvailabilitySelector.module.css';

function AvailabilitySelector({ isSelected, onSelectionChange }) {
  return (
    <div className={styles.availabilitySelector}>
      {AVAILABILITY_DAYS.map(day => (
        <fieldset key={day} className={styles.dayGroup}>
          <legend className={styles.dayLabel}>{day}</legend>

          <div className={styles.timeGrid}>
            {AVAILABILITY_TIMES.map(time => (
              <label key={time} className={styles.timeOption}>
                <input
                  type="checkbox"
                  aria-label={`${day} ${time.trim()} Pacific Time`}
                  checked={isSelected(day, time)}
                  onChange={event => onSelectionChange(day, time, event.target.checked)}
                />
                <span>{formatTimeLabel(time)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

export default AvailabilitySelector;
