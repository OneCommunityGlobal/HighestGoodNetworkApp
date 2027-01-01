import { useId } from 'react';
import { Check, ClipboardList } from 'lucide-react';
import styles from './ProfileNotesTrigger.module.css';

const classifications = new Set(['positive', 'neutral', 'negative']);

export default function ProfileNotesTrigger({ hasNotes, unreadClassification, darkMode, onOpen }) {
  const unreadLabel = classifications.has(unreadClassification) ? unreadClassification : null;
  const readStatusId = useId();
  const allRead = hasNotes && !unreadLabel;
  const label = unreadLabel
    ? `Work-history notes, unread ${unreadLabel} note`
    : 'Work-history notes';

  return (
    <button
      type="button"
      className={styles.trigger}
      data-all-read={allRead ? 'true' : 'false'}
      title="Work History Notes, click for details"
      data-theme={darkMode ? 'dark' : 'light'}
      aria-label={label}
      aria-describedby={allRead ? readStatusId : undefined}
      aria-haspopup="dialog"
      onClick={onOpen}
    >
      <ClipboardList size={20} aria-hidden="true" />
      {allRead && (
        <span className={styles.badge} data-status="read">
          <Check size={12} strokeWidth={3} aria-hidden="true" />
          <span id={readStatusId} className="sr-only">All notes read</span>
        </span>
      )}
      {unreadLabel && (
        <span className={styles.badge} data-classification={unreadLabel} aria-hidden="true">
          !
        </span>
      )}
    </button>
  );
}
